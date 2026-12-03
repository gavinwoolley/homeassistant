import json, sys
d = json.load(open(sys.argv[1], encoding='utf-8')); o = d['panels'][0]['options']; o2 = d['panels'][1]['options']
fake = sys.argv[3] if len(sys.argv) > 3 else ''
html = f"""<!doctype html><meta charset=utf-8><style>body{{margin:0;background:#111217}}#p{{height:1040px;padding:8px}}#q{{height:1080px;padding:8px}}</style>
<div id=p>{o['content']}</div><div id=q>{o2['content']}</div><script>
{('const _RN=Date.now; const _OFF=' + fake + '-_RN(); Date.now=()=>_RN()+_OFF;') if fake else ''}
const context={{element:document.getElementById('p'),grafana:{{replaceVariables:s=>'Home:51.5074,-0.1278; Mona Simpson:40.7128,-74.006'}}}};
try{{ new Function('context', {json.dumps(o['afterRender'])})(context); new Function('context', {json.dumps(o2['afterRender'])})({{element:document.getElementById('q'),grafana:context.grafana}}); }}catch(e){{document.body.insertAdjacentHTML('afterbegin','<pre style=color:red>'+e.stack+'</pre>')}}
window.onerror=(m,s,l,c,e)=>document.body.insertAdjacentHTML('afterbegin','<pre style=color:red>'+m+' '+l+':'+c+'</pre>');
</script>"""
open(sys.argv[2], 'w', encoding='utf-8').write(html)
