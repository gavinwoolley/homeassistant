#!/usr/bin/env bash
# Weekly disk housekeeping for ubuntu01. Runs as the pipeline agent user and
# only uses the NOPASSWD sudo commands (cp, rm, docker, systemctl).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(dirname "$HERE")"

df -h /

sudo cp "$HERE/journald.conf" /etc/systemd/journald.conf
sudo systemctl restart systemd-journald

sudo cp "$HERE/logrotate-ha" /etc/logrotate.d/ha-containers

# Remove images no container uses, except the pinned Renovate image (its
# pipeline runs `docker run --rm`, so it never has a container between runs).
KEEP=$(grep -oE 'renovate/renovate:[^[:space:]"]+' "$REPO/azure-pipelines-renovate.yml" | head -1 || true)
IN_USE=$(sudo docker ps -aq | xargs -r sudo docker inspect --format '{{.Image}}' | sort -u)
sudo docker image prune -f
for ref in $(sudo docker images --filter dangling=false --format '{{.Repository}}:{{.Tag}}'); do
  [ "$ref" = "$KEEP" ] && continue
  id=$(sudo docker image inspect --format '{{.Id}}' "$ref")
  grep -qxF "$id" <<<"$IN_USE" || sudo docker rmi "$ref" || true
done
sudo docker builder prune -af --filter until=168h

sudo rm -rf /home/homeassistant/.cache/pip /home/homer_simpson/.cache/pip

df -h /
