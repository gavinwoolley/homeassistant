#!/usr/bin/env python3
"""Mirror this repo's Grafana datasources and dashboards into Grafana Cloud.

Usage: GRAFANA_CLOUD_URL=... GRAFANA_CLOUD_SA_TOKEN=... cloud_sync.py <grafanaDashboards dir>

Everything is placed under the "Home Lab" folder tree. Dashboards elsewhere in
the stack (Grafana Cloud's own, or hand-made) are never modified or deleted; a
repo dashboard whose uid already exists outside the tree is skipped.
"""
import json
import os
import pathlib
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

import yaml

ROOT_UID = "homelab"
ROOT_TITLE = "Home Lab"
FOLDER_PREFIX = ROOT_UID + "-"
PDC_NETWORK = "0da44d60-1b65-a5eb-937e-25dd4086ccfd"
PUBLIC_URL_PREFIXES = ("https://api.github.com",)
SKIP_DATASOURCE_TYPES = ("influxdb", "stackdriver")

URL = os.environ["GRAFANA_CLOUD_URL"].rstrip("/")
TOKEN = os.environ["GRAFANA_CLOUD_SA_TOKEN"].strip()
errors = []


def api(method, path, body=None, allow_404=False):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(URL + path, data=data, method=method, headers={
        "Authorization": "Bearer " + TOKEN,
        "Content-Type": "application/json",
        "Accept": "application/json",
    })
    for attempt in range(13):
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                raw = resp.read()
                return json.loads(raw.decode()) if raw else {}
        except urllib.error.HTTPError as e:
            if allow_404 and e.code == 404:
                return None
            if e.code in (502, 503, 504) and attempt < 12:
                print("{} {} -> HTTP {}, retrying in 15s".format(method, path, e.code))
                time.sleep(15)
                continue
            raise RuntimeError("{} {} -> HTTP {}: {}".format(method, path, e.code, e.read()[:300].decode(errors="replace")))


def sync_datasources(base):
    spec = yaml.safe_load((base / "provisioning/datasources/datasources.yml").read_text(encoding="utf-8-sig"))
    for ds in spec["datasources"]:
        if ds["type"] in SKIP_DATASOURCE_TYPES:
            continue
        body = {k: ds[k] for k in ("name", "uid", "type", "url", "basicAuth", "withCredentials", "database", "user") if k in ds}
        body["access"] = "proxy"
        body["isDefault"] = False
        body["jsonData"] = dict(ds.get("jsonData") or {})
        if ds.get("secureJsonData"):
            body["secureJsonData"] = ds["secureJsonData"]
        if not ds.get("url", "").startswith(PUBLIC_URL_PREFIXES):
            body["jsonData"]["enableSecureSocksProxy"] = True
            body["jsonData"]["secureSocksProxyUsername"] = PDC_NETWORK
        try:
            if api("GET", "/api/datasources/uid/" + ds["uid"], allow_404=True) is None:
                api("POST", "/api/datasources", body)
                print("datasource created: " + ds["name"])
            else:
                api("PUT", "/api/datasources/uid/" + ds["uid"], body)
                print("datasource updated: " + ds["name"])
        except RuntimeError as e:
            errors.append(str(e))


def folder_uid(name):
    return (FOLDER_PREFIX + re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-"))[:40]


def ensure_folder(uid, title, parent=None):
    if api("GET", "/api/folders/" + uid, allow_404=True) is None:
        body = {"uid": uid, "title": title}
        if parent:
            body["parentUid"] = parent
        api("POST", "/api/folders", body)
        print("folder created: " + title)


def sync_dashboards(base):
    dash_dir = base / "dashboards"
    ensure_folder(ROOT_UID, ROOT_TITLE)
    wanted_folders = {ROOT_UID}
    repo_uids = set()
    skipped = []

    for path in sorted(dash_dir.rglob("*.json")):
        dash = json.loads(path.read_text(encoding="utf-8-sig"))
        uid = dash.get("uid")
        if not uid:
            errors.append("{}: no uid".format(path))
            continue
        repo_uids.add(uid)
        target = ROOT_UID if path.parent == dash_dir else folder_uid(path.parent.name)
        try:
            existing = api("GET", "/api/dashboards/uid/" + urllib.parse.quote(uid), allow_404=True)
            if existing is not None:
                current = existing["meta"].get("folderUid") or ""
                if current != ROOT_UID and not current.startswith(FOLDER_PREFIX):
                    skipped.append("{} ({}): uid already used outside {}".format(dash.get("title"), uid, ROOT_TITLE))
                    continue
            if target not in wanted_folders:
                ensure_folder(target, path.parent.name, ROOT_UID)
                wanted_folders.add(target)
            dash.pop("id", None)
            api("POST", "/api/dashboards/db", {
                "dashboard": dash, "folderUid": target, "overwrite": True,
                "message": "Synced from repo",
            })
            print("dashboard synced: " + str(dash.get("title")))
        except RuntimeError as e:
            errors.append(str(e))

    folders = api("GET", "/api/search?type=dash-folder&limit=5000")
    folders += api("GET", "/api/folders?limit=1000&parentUid=" + ROOT_UID) or []
    managed = set(wanted_folders)
    managed |= {f["uid"] for f in folders if f["uid"] == ROOT_UID or f["uid"].startswith(FOLDER_PREFIX)}
    query = "&".join("folderUIDs=" + urllib.parse.quote(u) for u in sorted(managed))
    for d in api("GET", "/api/search?type=dash-db&limit=5000&" + query):
        if d.get("folderUid") not in managed:
            continue
        if d["uid"] not in repo_uids:
            api("DELETE", "/api/dashboards/uid/" + urllib.parse.quote(d["uid"]))
            print("dashboard deleted (no longer in repo): " + d["title"])
    for uid in sorted(managed - wanted_folders):
        api("DELETE", "/api/folders/" + uid)
        print("folder deleted (no longer in repo): " + uid)

    for s in skipped:
        print("SKIPPED " + s)


def main():
    base = pathlib.Path(sys.argv[1])
    sync_datasources(base)
    sync_dashboards(base)
    for e in errors:
        print("ERROR " + e, file=sys.stderr)
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
