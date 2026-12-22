import subprocess, sys
ent = sys.argv[1]; out = sys.argv[2]
r = subprocess.run(['npx','esbuild',ent,'--bundle','--minify','--format=iife','--outfile=/tmp/b_'+out+'.js'], capture_output=True, text=True); print(r.stderr[-400:])
if r.returncode: sys.exit(1)
b = open('/tmp/b_'+out+'.js').read().replace('</script>','<\\/script>')
open(out+'.html','w').write('<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>YEEHA RIDE</title><style>html,body{margin:0;overflow:hidden;background:#000}canvas{display:block}</style></head><body><script>'+b+'</script></body></html>')
print('built', out, len(b)//1024, 'KB')
