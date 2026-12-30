"""Build the independently hosted Shea's ATC site into docs/ for GitHub Pages."""
from pathlib import Path
import hashlib, json, shutil
root=Path(__file__).resolve().parent.parent
source=root/'professional'
files=['index.html','styles.css','app.js','environment.js','lounge.js','update.js','ewr_satellite.webp','plane_delta.png','plane_fedex.png','plane_united.png','plane_jetblue.png','lounge-background.webp','startup.mp3','lounge-radio.mp3','controller-cam.webp','three.min.js','three-LICENSE.txt','airport-layout.js','world3d.js']
digest=hashlib.sha256()
for name in files:
    digest.update(name.encode()+b'\0'+(source/name).read_bytes())
build=digest.hexdigest()[:16]
docs=root/'docs'
if docs.exists(): shutil.rmtree(docs)
assets=docs/'assets'/build
assets.mkdir(parents=True)
for name in files[1:]:
    shutil.copyfile(source/name, assets/name)
html=(source/'index.html').read_text().replace('name="ewr-build" content="development"',f'name="ewr-build" content="{build}"')
for name in ['styles.css','app.js','environment.js','lounge.js','update.js','controller-cam.webp','three.min.js','airport-layout.js','world3d.js']:
    html=html.replace(f'"{name}"',f'"assets/{build}/{name}"')
media={'background':'lounge-background.webp','startup':'startup.mp3','radio':'lounge-radio.mp3'}
html=html.replace(f'<script src="assets/{build}/lounge.js"',f'<script>globalThis.EWRLoungeMedia={json.dumps(media)}</script><script src="assets/{build}/lounge.js"')
(docs/'index.html').write_text(html)
(docs/'version.json').write_text(json.dumps({'build':build})+'\n')
(docs/'.nojekyll').touch()
print(f"Built Shea's ATC {build} into docs/")
