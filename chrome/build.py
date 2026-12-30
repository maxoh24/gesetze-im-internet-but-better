#!/usr/bin/env python3
"""Baut aus dem Userscript die Erweiterungen für Chrome und Firefox: python3 chrome/build.py
→ dist/chrome, dist/firefox, die Pakete dist/…-chrome-<Version>.zip und …-firefox-<Version>.zip
  sowie dist/…-firefox-<Version>-quellcode.zip für die Prüfung durch Mozilla"""
import json, pathlib, re, shutil, zipfile

HIER = pathlib.Path(__file__).resolve().parent
WURZEL = HIER.parent
ZIEL = WURZEL / 'dist' / 'chrome'

quelle = (WURZEL / 'gesetze-im-internet-but-better.user.js').read_text(encoding='utf-8')
version = re.search(r'// @version\s+(\S+)', quelle).group(1)
code = quelle.split('// ==/UserScript==', 1)[1].strip()

# Schrift liegt dem Paket als Datei bei, statt als Text im Skript zu stehen; ebenso ihr Lizenztext
code, n = re.subn(r"const INTER = 'data:font/woff2;base64,[^']+';", "const INTER = chrome.runtime.getURL('fonts/inter.woff2');", code)
assert n == 1
code = code.split('/* Lizenz der eingebauten Schriftart Inter', 1)[0].rstrip()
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


# ---------- Firefox ----------
FUCHS = WURZEL / 'dist' / 'firefox'
fcode = quelle.split('// ==/UserScript==', 1)[1].strip().split('/* Lizenz der eingebauten Schriftart Inter', 1)[0].rstrip()
# Die Schrift bleibt hier im Skript: Die Adresse einer beigelegten Datei enthielte in Firefox eine Kennung, an der Websites den Nutzer wiedererkennen könnten.
# Meldefunktion: Mozilla verlangt, dass der Dialog genau sagt, was wohin gesendet wird, und will für technische Angaben (Version) eine eigene Abwahl.
# Deshalb steht im Dialog, was gesendet wird, und die Version bleibt weg. Meldungen ohne Version stammen also aus Firefox.
for alt, neu in (("body.set(FORM.version, VERSION);", ""),
                 ("'Wird über Google Formulare gesendet.'", "(frei && where === 'Allgemein' ? 'Dein Text geht' : frei ? 'Die Stelle und dein Text gehen' : 'Die Stelle, deine Auswahl und dein Text gehen') + ' über Google Formulare an den Entwickler.'")):
    assert fcode.count(alt) == 1
    fcode = fcode.replace(alt, neu)

fmanifest = {k: v for k, v in manifest.items() if k not in ('minimum_chrome_version', 'web_accessible_resources')}
fmanifest['browser_specific_settings'] = {'gecko': {
    'id': 'gesetze-im-internet-but-better@maxoh24',  # nie ändern, sonst gilt es als andere Erweiterung
    'strict_min_version': '140.0',
    'data_collection_permissions': {'required': ['none']},
}}
fvorspann = (HIER / 'vorspann.js').read_text(encoding='utf-8').replace('// Chrome-Erweiterung', '// Firefox-Erweiterung')
# In privaten Fenstern nichts dauerhaft speichern (Vorgabe von Mozilla)
for alt in ('try { chrome.storage.local.set(', 'try { chrome.storage.local.remove('):
    assert fvorspann.count(alt) == 1
    fvorspann = fvorspann.replace(alt, alt.replace('try {', 'if (!chrome.extension.inIncognitoContext) try {'))

shutil.rmtree(FUCHS, ignore_errors=True)
FUCHS.mkdir(parents=True)
(FUCHS / 'content.js').write_text(fvorspann + '\nfunction skript() {\n' + fcode + '\n}\n', encoding='utf-8')
(FUCHS / 'manifest.json').write_text(json.dumps(fmanifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
shutil.copytree(HIER / 'icons', FUCHS / 'icons', ignore=shutil.ignore_patterns('.*'))
(FUCHS / 'fonts').mkdir()
shutil.copy(HIER / 'fonts' / 'OFL.txt', FUCHS / 'fonts' / 'OFL.txt')
shutil.copy(WURZEL / 'LICENSE', FUCHS / 'LICENSE')

def packen(ziel, dateien, basis):
    with zipfile.ZipFile(ziel, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted(dateien):
            if f.is_file() and not f.name.startswith('.'): z.write(f, f.relative_to(basis).as_posix())
    print(ziel, ziel.stat().st_size)

name = f'gesetze-im-internet-but-better-firefox-{version}'
packen(WURZEL / 'dist' / f'{name}.zip', FUCHS.rglob('*'), FUCHS)
packen(WURZEL / 'dist' / f'{name}-quellcode.zip', [*(p for p in HIER.rglob('*') if '__pycache__' not in p.parts), WURZEL / 'LICENSE', WURZEL / 'gesetze-im-internet-but-better.user.js'], WURZEL)
