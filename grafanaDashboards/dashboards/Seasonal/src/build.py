import json, sys, copy, os

HERE = os.path.dirname(os.path.abspath(__file__))
read = lambda *p: open(os.path.join(HERE, *p), encoding='utf-8').read()

out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'santa-tracker.json')
uid = sys.argv[2] if len(sys.argv) > 2 else 'santa-tracker'
title = sys.argv[3] if len(sys.argv) > 3 else 'Santa Tracker'

js = read('santa.js').replace('__LAND__', read('land.b64').strip())
ops = read('ops.js')
d = json.loads(read('..', '..', 'Games', 'grafana-snake-v2.json'))
p = copy.deepcopy(d['panels'][0])
desc = ("A live Santa Tracker for Grafana: follow Santa's Christmas Eve flight on a spinning 3D globe or a dot-matrix world map, "
        "with day/night shading, presents delivered, distance, speed and a delivery log. Add your own locations for a personal ETA, "
        "write a letter to Santa, play Christmas radio, and replay the whole journey any time of year. Includes a Sleigh Reliability "
        "Engineering (SRE) humour panel. Self-contained Business Text panels - no datasource needed.")
p.update({'id': 1, 'title': '', 'description': desc, 'transparent': True, 'gridPos': {'h': 35, 'w': 24, 'x': 0, 'y': 0}})
o = p['options']
o['content'] = o['defaultContent'] = '<div class="santa-root"></div>'
o['afterRender'] = js
q = copy.deepcopy(p)
q.update({'id': 2, 'description': 'Sleigh Reliability Engineering (SRE): reindeer fleet health, sleigh telemetry, alert rules, delivery throughput, live logs and a delivery trace, all driven by the Santa Tracker simulation above.', 'gridPos': {'h': 32, 'w': 24, 'x': 0, 'y': 35}})
q['options'] = copy.deepcopy(o)
q['options']['content'] = q['options']['defaultContent'] = '<div class="santa-ops-root"></div>'
q['options']['afterRender'] = ops
dash = {k: v for k, v in d.items() if k != 'panels'}
dash.update({
  'description': desc, 'title': title, 'uid': uid, 'version': 1, 'id': None,
  'tags': ['christmas', 'santa', 'seasonal', 'fun', 'business-text'],
  'time': {'from': 'now-24h', 'to': 'now'}, 'timepicker': {'hidden': True}, 'refresh': '',
  'links': [], 'panels': [p, q],
  'templating': {'list': [{
    'type': 'textbox', 'name': 'locations', 'label': '📍 My locations',
    'description': 'Your own pins for Santa, e.g.  Home:51.5074,-0.1278; Mona Simpson:40.7128,-74.0060  (optional @+10 sets the UTC offset in December). Leave empty to use pins saved in your browser.',
    'query': '', 'current': {'text': '', 'value': ''}, 'options': [{'selected': True, 'text': '', 'value': ''}], 'hide': 2
  }]}
})
with open(out, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(dash, f, indent=2, ensure_ascii=False)
print('wrote', out)
