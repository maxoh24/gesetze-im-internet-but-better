# Build instructions (for reviewers)

Requirements: Python 3.8 or later on any OS. No other dependencies, no network access.

    python3 chrome/build.py

The Firefox add-on is written to `dist/firefox` and `dist/gesetze-im-internet-but-better-firefox-<version>.zip`.

The source is one hand-written, unminified userscript (`gesetze-im-internet-but-better.user.js`). The build script

1. puts `chrome/vorspann.js` in front of it, which maps the userscript storage functions (`GM_*`) to `storage.local`,
2. adapts the feedback dialog: it states exactly what is sent, and the version number is not sent,
3. writes `manifest.json` and copies icons and licenses.

The long `data:font/woff2` string is the font Inter (SIL Open Font License), identical to `chrome/fonts/inter.woff2`.
