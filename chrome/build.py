#!/usr/bin/env python3
"""Baut aus dem Userscript die Chrome-Erweiterung: python3 chrome/build.py → dist/chrome und dist/…-chrome-<Version>.zip"""
import json, pathlib, re, shutil, zipfile

HIER = pathlib.Path(__file__).resolve().parent
WURZEL = HIER.parent
ZIEL = WURZEL / 'dist' / 'chrome'

quelle = (WURZEL / 'gesetze-im-internet-but-better.user.js').read_text(encoding='utf-8')
version = re.search(r'// @version\s+(\S+)', quelle).group(1)
code = quelle.split('// ==/UserScript==', 1)[1].strip()

# Schrift aus dem Paket statt von Google Fonts; das CSS steht in einem Template-String
alt = re.findall(r"@import url\('https://fonts\.googleapis\.com/[^']+'\);", code)
assert len(alt) == 1, alt
code = code.replace(alt[0], "@font-face{font-family:Inter;font-weight:100 900;font-display:swap;src:url(\"${chrome.runtime.getURL('fonts/inter.woff2')}\") format('woff2')}")
assert 'googleapis' not in code

manifest = json.loads((HIER / 'manifest.json').read_text(encoding='utf-8'))
manifest['version'] = version
assert len(manifest['description']) <= 132 and len(manifest['name']) <= 75

shutil.rmtree(ZIEL, ignore_errors=True)
ZIEL.mkdir(parents=True)
(ZIEL / 'content.js').write_text((HIER / 'vorspann.js').read_text(encoding='utf-8') + '\nfunction skript() {\n' + code + '\n}\n', encoding='utf-8')
(ZIEL / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
shutil.copytree(HIER / 'icons', ZIEL / 'icons')
shutil.copytree(HIER / 'fonts', ZIEL / 'fonts')
shutil.copy(WURZEL / 'LICENSE', ZIEL / 'LICENSE')

paket = WURZEL / 'dist' / f'gesetze-im-internet-but-better-chrome-{version}.zip'
with zipfile.ZipFile(paket, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(ZIEL.rglob('*')):
        if f.is_file(): z.write(f, f.relative_to(ZIEL).as_posix())
print(paket, paket.stat().st_size)
