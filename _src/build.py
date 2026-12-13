import os, shutil, sys
HERE=os.path.dirname(os.path.abspath(__file__)); src=os.path.join(HERE,'src'); out=sys.argv[1] if len(sys.argv)>1 else os.path.dirname(HERE)  # _src/ → repozitorija sakne
shell=open(f'{src}/shell.html').read()
css=open(f'{src}/style.css').read()
js='\n'.join(open(f'{src}/{f}').read() for f in ['academic.js','refcheck.js','defense.js','core.js','sources.js','guide.js','formats.js','work.js','colors.js','tools.js','profiles.js','ai.js','cloud.js','projects.js','notes.js','prompts.js','nav.js','word.js','install.js','search.js','app.js'])
import json
privacy=open(f'{src}/privacy-body.html').read()
js=js.replace('PRIVACY_HTML', json.dumps(privacy, ensure_ascii=False)) if False else 'const PRIVACY_HTML = '+json.dumps(privacy, ensure_ascii=False)+';\n'+js
html=shell.replace('/*__CSS__*/',css).replace('/*__JS__*/',js)
pp=open(f'{src}/privacy-page.html').read().replace('<!--__BODY__-->',privacy)
os.makedirs(out,exist_ok=True)
open(f'{out}/index.html','w').write(html)
open(f'{out}/privacy.html','w').write(pp)
shutil.copy(f'{src}/logo.svg',f'{out}/logo.svg')
import os
os.makedirs(f'{out}/icons',exist_ok=True)
for fn in os.listdir(f'{src}/../icons'): shutil.copy(f'{src}/../icons/{fn}',f'{out}/icons/{fn}')
import re
ver=re.search(r"const APP_VERSION = '([^']+)'", open(f'{src}/core.js').read()).group(1)
import time
json.dump({'version':ver,'built':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())},open(f'{out}/version.json','w'))
sw=f'{out}/sw.js'
if os.path.exists(sw):
    s=open(sw).read(); s=re.sub(r"const CACHE = '[^']+';",f"const CACHE = 'writevibe-v{ver}';",s); open(sw,'w').write(s)
# Word sānu panelis: tā pati lietotne + Office.js
wh=html.replace('<head>','<head>\n<script>window.WV_HOST=\'word\'</script>\n<script src="https://appsforoffice.microsoft.com/lib/1/hosted/office.js"></script>',1)
open(f'{out}/word.html','w').write(wh)
shutil.copy(f'{src}/word-auth.html',f'{out}/word-auth.html'); shutil.copy(f'{src}/word-commands.html',f'{out}/word-commands.html')
open(f'{out}/writevibe-word.xml','w').write(open(f'{src}/word-manifest.xml').read().replace('__VER__',(ver+'.0.0.0').split('.')[0]+'.'+(ver.split('.')+['0','0'])[1]+'.'+(ver.split('.')+['0','0','0'])[2]+'.0'))
print(len(html)//1024,'KB', 'v'+ver)
