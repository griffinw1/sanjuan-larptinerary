#!/bin/sh
# builds index.html, then _loop/t_3d.html and review.html with the KV write blocker injected after <head>
cd "$(dirname "$0")/.." && python3 _dev/build.py >/dev/null || exit 1
python3 -I - <<'PY'
s=open('index.html',encoding='utf-8').read()
inj="<script>(function(){var f=window.fetch;window.fetch=function(u,o){if(String(u).indexOf('keyvalue.immanuel.co')>-1&&o&&o.method&&o.method!=='GET'){return Promise.resolve(new Response('ok'))}return f.apply(this,arguments)}})()</script>"
assert s.count('<head>')==1
o=s.replace('<head>','<head>'+inj,1)
open('_loop/t_3d.html','w',encoding='utf-8').write(o)
open('review.html','w',encoding='utf-8').write(o)
print('ok')
PY
