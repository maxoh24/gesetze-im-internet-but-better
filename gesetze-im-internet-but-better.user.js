// ==UserScript==
// @name         Gesetze im Internet (but better)
// @namespace    max.gii
// @version      1.7.4
// @description  Lesbare Normansicht für gesetze-im-internet.de: Satznummern, verlinkte Verweise mit Vorschau, Abschnitts- und Parallelansicht, Volltextsuche, Legaldefinitionen, Nachtmodus.
// @author       u/Maxoh24
// @license      MIT
// @homepageURL  https://github.com/maxoh24/gesetze-im-internet-but-better
// @supportURL   https://github.com/maxoh24/gesetze-im-internet-but-better/issues
// @updateURL    https://raw.githubusercontent.com/maxoh24/gesetze-im-internet-but-better/main/gesetze-im-internet-but-better.user.js
// @downloadURL  https://raw.githubusercontent.com/maxoh24/gesetze-im-internet-but-better/main/gesetze-im-internet-but-better.user.js
// @match        https://www.gesetze-im-internet.de/*
// @match        https://gesetze-im-internet.de/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// ==/UserScript==

(function () {
  'use strict';

  // Hinweis nach einem Update: bei jeder Version oben einen Eintrag ergänzen.
  // neu: Funktionen, die der Hinweis einzeln nennt; fix: true, wenn (auch) Fehler behoben wurden.
  // Beides leer: Kleinigkeiten, für die kein Hinweis erscheint (wer eine Version übersprungen hat, sieht deren Neuerungen trotzdem).
  const RELEASES = [
    { v: '1.7.4', neu: [], fix: true },
    { v: '1.7.3', neu: [], fix: true },
    { v: '1.7.2', neu: [], fix: true },
    { v: '1.7.1', neu: [] },
    { v: '1.7.0', neu: [
      'Neue Übersichtsseite: das Inhaltsverzeichnis eines Gesetzes zum Auf- und Zuklappen. Ein Klick auf den Namen eines Gesetzes führt dorthin.',
      'Problem melden: über das Fähnchen neben jeder Norm. Für Wünsche, Ideen und allgemeine Probleme gibt es oben den Knopf „Feedback“.'
    ] },
    { v: '1.6.0', neu: [
      'Anlagen und Anhänge erscheinen jetzt auch in der neuen Ansicht, zB das Vergütungsverzeichnis zum RVG.',
      'Verweise auf Anlagen sind verlinkt, mit Vorschau auf die einzelne Nummer. In der StVO zeigt die Vorschau das Verkehrszeichen.',
      'Suche: „3104 vv“, „1210 kv gkg“ oder „zeichen 325.1“ springt direkt zur Stelle.'
    ] },
    { v: '1.5.14', neu: [] },
    { v: '1.5.13', neu: [] },
    { v: '1.5.12', neu: [] },
    { v: '1.5.11', neu: [] },
    { v: '1.5.10', neu: [] },
    { v: '1.5.9', neu: [] },
    { v: '1.5.8', neu: [] },
    { v: '1.5.7', neu: [] },
    { v: '1.5.6', neu: [] },
    { v: '1.5.5', neu: [] },
    { v: '1.5.4', neu: [] },
    { v: '1.5.3', neu: [] },
    { v: '1.5.2', neu: [] },
    { v: '1.5.1', neu: [] },
    { v: '1.5.0', neu: [
      'Startseite mit Suche und den wichtigsten Gesetzen.',
      'Favoriten: auf der Startseite anlegen und in der obersten Zeile schnell wechseln.',
      'Verlauf: Die zuletzt geöffneten Gesetze stehen direkt daneben.',
      'Parallelansicht: eigene Suche und eigene Ansicht (Norm, Abschnitt, Gesamt) auf jeder Seite.',
      'Aufgeräumte Leiste und eine kurze Einführung über das „?“ oben rechts.'
    ], fix: true },
    { v: '1.4.1', neu: [], fix: true },
    { v: '1.4.0', neu: ['Nach Updates erscheint dieser Hinweis, was neu ist.'] },
    { v: '1.3.0', neu: ['↑/↓ springen in der Abschnitts- und Gesamtansicht genau eine Norm weiter, ←/→ zum nächsten Abschnitt.'] },
  ];
  const VERSION = RELEASES[0].v;
  const CHANGELOG_URL = 'https://github.com/maxoh24/gesetze-im-internet-but-better/blob/main/CHANGELOG.md';

  // Gesamtausgabe (alle Normen auf einer Seite): nur ein Knopf zurück in die Einzelansicht
  if (/\/[^/]+\/BJNR[^/]*\.html$/i.test(location.pathname)) {
    const add = () => {
      if (taken()) return;
      const b = document.createElement('a');
      b.href = '#';
      b.textContent = 'Zur Einzelansicht';
      b.title = 'Die Norm oben im Fenster in der Ansicht von „Gesetze im Internet (but better)“ öffnen';
      b.style.cssText = 'position:fixed;right:16px;top:10px;z-index:99;background:#1f3a68;color:#fff;padding:10px 16px;border-radius:8px;font:600 14px/1 -apple-system,"Segoe UI",sans-serif;text-decoration:none;box-shadow:0 4px 16px rgba(0,0,0,.25)';
      b.addEventListener('click', e => {
        e.preventDefault();
        // erste Norm, die oben im Fenster noch zu sehen ist
        let file = null;
        for (const { n, file: f } of gaNorms(document)) { file = f; if (n.getBoundingClientRect().bottom > 80) break; }
        store('gx-off', '0');
        location.href = file || 'index.html';
      });
      document.body.append(b);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
    return;
  }

  // Umgebaut werden Einzelnormen (__326.html, art_1.html usw.) und die Startseite
  const HOME = /^\/(?:index\.html)?$/i.test(location.pathname);
  // Übersichtsseite eines Gesetzes (/bgb/ oder /bgb/index.html)
  const OVER = !HOME && /^\/(?!englisch_)[^/.]+\/(?:index\.html)?$/i.test(location.pathname);
  const PLAIN = HOME || OVER; // Seiten ohne Normansicht
  if (!PLAIN && !/\/[^/]+\/(?:__|art_|anlage|anhang)[^/]*\.html$/i.test(location.pathname)) return;

  const offMode = store('gx-off') === '1';

  const hide = document.createElement('style');
  hide.textContent = offMode ? '' : 'body{visibility:hidden}';
  const addHide = () => (document.head || document.documentElement).appendChild(hide);
  if (document.documentElement) addHide();
  else new MutationObserver((m, o) => { if (document.documentElement) { o.disconnect(); addHide(); } }).observe(document, { childList: true });

  // Zwischenspeicher aufräumen: abgelaufene Inhaltsverzeichnisse/Definitionen und Schlüssel älterer Versionen
  function tidyStorage() {
    try {
      const now = Date.now();
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k === 'gx-laws' || k === 'gx-laws2') { localStorage.removeItem(k); continue; }
        if (/^gx-(defs[1-7]|toc2?):/.test(k)) { localStorage.removeItem(k); continue; }
        if (!/^gx-(toc3|defs8):/.test(k)) continue;
        const c = JSON.parse(localStorage.getItem(k) || 'null');
        if (!c || now - c.t > 7 * 864e5) localStorage.removeItem(k);
      }
    } catch (e) { /* ignorieren */ }
  }

  // Einführung nach einer Neuinstallation: 'offen' bis zum ersten Besuch der Startseite, danach für immer 'fertig'.
  // Nur mit dem Speicher des Skript-Managers; ohne ihn käme sie nach jedem Löschen der Cookies wieder.
  function introState() {
    if (!gmStore('gx-intro')) return 'fertig';
    let st = GM_getValue('gx-intro', null);
    if (!st) {
      let used = true;
      try { used = Object.keys(localStorage).some(k => k.startsWith('gx-')); } catch (e) { /* ignorieren */ }
      st = used ? 'fertig' : 'offen'; // wer das Skript schon benutzt, bekommt sie nicht
      GM_setValue('gx-intro', st);
    }
    return st;
  }
  // Erweiterung und Tampermonkey-Skript gleichzeitig installiert: Wer zuerst kommt, baut die Seite um
  function taken() {
    const h = document.documentElement;
    if (h.dataset.gxLaeuft) return true;
    h.dataset.gxLaeuft = '1';
    return false;
  }
  function run() {
    if (taken() || (OVER && !document.querySelector('a[href^="BJNR"], a[href^="DDNR"]'))) { hide.remove(); return; }
    introState();
    setTimeout(tidyStorage, 3000);
    const lone = !PLAIN && !document.querySelector('.jnheader') && LONE_RE.test(location.pathname);
    if (offMode && lone) { // Originalansicht: Stelle in der Gesamtausgabe
      fetchDoc('/' + lawSlug + '/index.html').then(idx => {
        const a = [...idx.querySelectorAll('a[href*="#"]')].find(x => normFile(x.textContent.replace(/\s+/g, ' ').trim()) === curFile);
        if (a) location.replace('/' + lawSlug + '/' + a.getAttribute('href'));
      }).catch(() => { /* 404 stehen lassen */ });
      return;
    }
    if (offMode) {
      // Original behalten, nur den Schalter zurück zur neuen Ansicht einblenden
      hide.textContent = SWITCH_CSS;
      document.body.append(viewSwitch(false));
      if (PLAIN && tourPending()) document.body.append(el('div', { class: 'gx-swhint', text: 'Das ist das alte Design. Hier schaltest du zurück, dann geht das Tutorial weiter.' }));
      return;
    }
    // Artikel ohne eigene Seite direkt aufgerufen oder neu geladen: Der Server meldet 404, der Text kommt aus der Gesamtausgabe
    if (lone) {
      loadToc(lawSlug).then(() => fetchDoc(location.pathname)).then(d => build(d)).catch(e => console.error('[GII neu]', e)).then(() => hide.remove());
      return;
    }
    try { if (HOME) buildHome(); else if (OVER) buildOver(); else build(); } catch (e) { console.error('[GII neu]', e); }
    hide.remove();
  }

  // ---------- Hilfen ----------
  const LAWS = {
    BGB: 'bgb', EGBGB: 'bgbeg', ZPO: 'zpo', StGB: 'stgb', StPO: 'stpo', GVG: 'gvg', HGB: 'hgb',
    GG: 'gg', VwGO: 'vwgo', VwVfG: 'vwvfg', InsO: 'inso', FamFG: 'famfg', GmbHG: 'gmbhg',
    AktG: 'aktg', ProdHaftG: 'prodhaftg_2026', StVG: 'stvg', StVO: 'stvo_2013', ZVG: 'zvg', WEG: 'woeigg', UWG: 'uwg_2004',
    RVG: 'rvg', GKG: 'gkg_2004', ArbGG: 'arbgg', KSchG: 'kschg', AGG: 'agg', JGG: 'jgg',
    BtMG: 'btmg_1981', OWiG: 'owig_1968', VVG: 'vvg_2008', BetrVG: 'betrvg', GBO: 'gbo'
  };
  const LONG = [
    [/^Einführungsgesetz(?:es)? zum Bürgerlichen Gesetzbuch/, 'bgbeg'],
    [/^Einführungsgesetz(?:es)? zur Zivilproze(?:ss|ß)ordnung/, 'zpoeg'],
    [/^B[üu]rgerlichen Gesetzbuch/, 'bgb'], [/^Handelsgesetzbuch/, 'hgb'], [/^Zivilproze(?:ss|ß)ordnung/, 'zpo'],
    [/^Strafgesetzbuch/, 'stgb'], [/^Strafproze(?:ss|ß)ordnung/, 'stpo'], [/^Grundgesetz/, 'gg'],
    [/^Gerichtsverfassungsgesetz/, 'gvg'], [/^Insolvenzordnung/, 'inso'],
    [/^Verwaltungsgerichtsordnung/, 'vwgo'], [/^Verwaltungsverfahrensgesetz/, 'vwvfg'],
    [/^Aktiengesetz/, 'aktg'], [/^Abgabenordnung/, 'ao_1977'], [/^Sozialgerichtsgesetz/, 'sgg'],
    [/^Finanzgerichtsordnung/, 'fgo'], [/^Lebenspartnerschaftsgesetz/, 'lpartg'], [/^Steuerberatungsgesetz/, 'stberg'],
    [/^Handelsregisterverordnung/, 'hdlregvfg'], [/^Grundbuchordnung/, 'gbo'], [/^Zwangsversteigerungsgesetz/, 'zvg'],
    [/^Gesetz(?:es)? über die Zwangsversteigerung und die Zwangsverwaltung/, 'zvg'],
    [/^Gesetz(?:es)? über das Verfahren in Familiensachen/, 'famfg'],
    [/^Rechtsanwaltsvergütungsgesetz/, 'rvg'], [/^Gerichtskostengesetz/, 'gkg_2004'], [/^Arbeitsgerichtsgesetz/, 'arbgg'],
    [/^Jugendgerichtsgesetz/, 'jgg'], [/^Betäubungsmittelgesetz/, 'btmg_1981'], [/^Straßenverkehrsgesetz/, 'stvg'],
    [/^Gesetz(?:es)? über Ordnungswidrigkeiten/, 'owig_1968'], [/^Bundesverfassungsgerichtsgesetz/, 'bverfgg'],
    [/^Gesetz(?:es)? betreffend die Gesellschaften mit beschränkter Haftung/, 'gmbhg'],
    [/^Wohnungseigentumsgesetz/, 'woeigg'], [/^Versicherungsvertragsgesetz/, 'vvg_2008']
  ];
  const MONTHS = /^(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)/;
  const ABBR = new Set(['abs', 'nr', 's', 'art', 'buchst', 'bzw', 'vgl', 'z', 'b', 'i', 'v', 'm', 'u', 'ggf', 'd', 'h', 'a', 'f', 'ff', 'gem', 'hs', 'lit', 'anh', 'ziff', 'satz', 'nrn', 'abschn', 'kap', 'ca', 'etc', 'evtl', 'sog', 'inkl',
    'abl', 'abi', 'bgbl', 'rgbl', 'gbl', 'co', 'bzgl', 'zzgl', 'einschl', 'ausschl', 'usw', 'bspw', 'vs', 'dr', 'prof', 'mio', 'mrd', 'tsd', 'rn', 'rdnr', 'tz', 'anm', 'aufl']);
  // Ordnungszahl nach Artikel/Präposition: "des 65. Lebensjahres", "zum 50. Arbeitstag"
  const ORD_NOUN = /^(?:Lebensjahr|Lebensmonat|Lebenswoche|Kalendermonat|Kalendertag|Kalenderwoche|Schwangerschaftswoche|Geburtstag|Arbeitstag|Werktag|Tage?s?\b|Monate?s?\b|Jahre?s?\b|Wochen?\b|Wahlperiode|Schuljahr)/;
  const ORD_BEFORE = /(?:^|\s)(?:des|dem|den|das|der|die|zum|zur|am|vom|im|beim)\s+$/i;

  const pathParts = location.pathname.split('/').filter(Boolean);
  const lawSlug = OVER ? pathParts[0] : pathParts[pathParts.length - 2];
  const curFile = pathParts[pathParts.length - 1];
  const CTX = { slug: lawSlug, file: curFile };

  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (attrs[k] === undefined || attrs[k] === null) continue;
      if (k === 'class') n.className = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    }
    for (const c of kids) if (c != null) n.append(c);
    return n;
  }

  // Geladene Seiten merken: Blättern, Abschnittsansicht und Vorschau greifen auf dieselben Dokumente zu
  const docCache = new Map();
  function fetchDoc(url) {
    if (!docCache.has(url)) {
      docCache.set(url, fetchDocRaw(url).catch(e => { docCache.delete(url); throw e; }));
      if (docCache.size > 400) docCache.delete(docCache.keys().next().value);
    }
    return docCache.get(url);
  }
  // Artikel ohne eigene Seite (EGBGB Art. 40 usw.): Ihr Text steht nur in der Gesamtausgabe unter der Überschrift "Art 40".
  // Das Skript behandelt sie als Normen mit der Adresse art_40.html, die es auf dem Server nicht gibt.
  const LONE_RE = /^\/([^/]+)\/(art_[^_/]+(?:_(?:bis|und)_[^_/]+)?\.html)$/;
  const loneUrls = new Set(); // laut Inhaltsverzeichnis bekannt: gar nicht erst abrufen
  async function loneDoc(url) {
    const [, slug, file] = url.match(LONE_RE);
    const ga = await loadGA(slug);
    const hit = ga && gaNorms(ga).find(x => x.file === file && x.n.dataset.gxLone);
    if (!hit) return null;
    const doc = document.implementation.createHTMLDocument('');
    const law = ga.querySelector('.jnnorm h1');
    const h1 = el('h1', {}, law ? law.textContent.replace(/\s+/g, ' ').trim() : slug.toUpperCase());
    h1.append(el('br'), ...[...hit.n.querySelectorAll('.jnenbez, .jnentitel')].map(x => x.cloneNode(true)));
    doc.body.append(el('div', { class: 'jnheader' }, h1), ...[...hit.n.querySelectorAll('.jnhtml')].slice(0, 1).map(x => x.cloneNode(true)));
    return doc;
  }
  async function fetchDocRaw(url) {
    if (loneUrls.has(url)) { const d = await loneDoc(url); if (d) return d; }
    const r = await fetch(url);
    if (!r.ok) {
      const d = r.status === 404 && LONE_RE.test(url) ? await loneDoc(url) : null;
      if (d) return d;
      throw new Error(r.status);
    }
    const buf = await r.arrayBuffer();
    let t = new TextDecoder('iso-8859-1').decode(buf);
    if (/charset=["']?utf-8/i.test(t.slice(0, 2000))) t = new TextDecoder('utf-8').decode(buf);
    return new DOMParser().parseFromString(t, 'text/html');
  }

  const ART_LAWS = new Set(['gg', 'bgbeg', 'stgbeg', 'hgbeg', 'aoeg_1977']); // in Artikel gegliedert
  function normUrl(slug, num, isArt, artNum) {
    if (artNum) return '/' + slug + '/art_' + artNum + '__' + num + '.html'; // z. B. Art. 248 § 13 EGBGB
    return '/' + slug + '/' + (isArt || ART_LAWS.has(slug) ? 'art_' : '__') + num + '.html';
  }
  // Manche Artikel (z. B. Art. 246a EGBGB) haben keine eigene Seite, nur ihre Paragraphen
  const resolved = new Map();
  const head = u => fetch(u, { method: 'HEAD' }).then(r => r.ok).catch(() => false);
  const heads = new Map();
  // true nur, wenn der Server die Seite ausdrücklich nicht kennt (Netzfehler zählen nicht)
  const known404 = u => { if (!heads.has(u)) heads.set(u, fetch(u, { method: 'HEAD' }).then(r => r.status === 404).catch(() => false)); return heads.get(u); };
  function resolveUrl(url) {
    const am = url.match(/^\/([^/]+)\/((?:anlage|anhang)[^/#]*\.html)(#.*)?$/i); // EGBGB: "anlage_2.html" heißt dort "art_253anlage_2.html"
    if (am) return loadToc(am[1]).catch(() => null).then(() => '/' + am[1] + '/' + anlReal(am[1], am[2]) + (am[3] || ''));
    const m = url.match(/^\/([^/]+)\/art_([^_/]+)\.html$/);
    if (!m) return Promise.resolve(url);
    if (!resolved.has(url)) resolved.set(url, (async () => {
      let toc = [];
      try { toc = await loadToc(m[1]); } catch (e) { /* ohne Verzeichnis */ }
      if (loneUrls.has(url) || await head(url)) return url;
      const first = url.replace(/\.html$/, '__1.html');
      if (await head(first)) return first;
      const n = parseInt(m[2], 10), g = toc.find(x => { const q = (x.f || '').match(/^art_(\d+)_(?:bis|und)_(\d+)\.html$/); return q && n >= +q[1] && n <= +q[2]; }); // "Artikel 279" → "Art 18 bis 287"
      if (g) return '/' + m[1] + '/' + g.f;
      // sonst: Stelle in der Gesamtausgabe laut Inhaltsverzeichnis
      try {
        const idx = await fetchDoc('/' + m[1] + '/index.html');
        const a = [...idx.querySelectorAll('a[href]')].find(x => x.textContent.trim() === 'Art ' + m[2]);
        if (a) return '/' + m[1] + '/' + a.getAttribute('href');
      } catch (e) { /* ignorieren */ }
      return url;
    })());
    return resolved.get(url);
  }

  // ---------- Gesamtverzeichnis aller Gesetze (gii-toc.xml) ----------
  // Liefert zu Abkürzung ("TKG") oder Titel ("des Telekommunikationsgesetzes") die Adresse; einmal laden, 30 Tage merken
  let LAWIDX = null;
  let lawIdxP = null; // erst bei der ersten Anzeige laden (alle Konstanten sind dann definiert)
  const lawIndex = () => lawIdxP || (lawIdxP = loadLawIndex().then(x => { LAWIDX = x; return x; }).catch(() => null));
  async function loadLawIndex() {
    const key = 'gx-laws3';
    let list = null;
    try {
      const c = JSON.parse(localStorage.getItem(key) || 'null');
      if (c && Date.now() - c.t < 30 * 864e5) list = c.d;
    } catch (e) { /* ignorieren */ }
    const ent = x => x.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n));
    // Kern des Titels: ohne Klammerzusatz, Untertitel und Fußnotenstern
    const coreOf = t => ent(t).replace(/\s*\*\)?\s*$/, '').split(/\s+\(|\s+-\s+/)[0].trim().slice(0, 160);
    if (!list) {
      // Alphabetische Teillisten: amtliche Abkürzung, Titel und Adresse jedes Gesetzes
      const pages = await Promise.all('ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789'.split('').map(c =>
        fetch('/Teilliste_' + c + '.html').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)));
      list = [];
      for (const b of pages) {
        if (!b) continue;
        const h = new TextDecoder('iso-8859-1').decode(b);
        for (const m of h.matchAll(/<a href="\.\/([^/"]+)\/index\.html">\s*<abbr title="([^"]*)">\s*([^<]*?)\s*<\/abbr>/g)) list.push([coreOf(m[2]), m[1], ent(m[3])]);
      }
      if (list.length < 3000) {
        // Ersatz: Gesamtverzeichnis ohne Abkürzungen
        const r = await fetch('/gii-toc.xml');
        if (!r.ok) throw new Error(r.status);
        const t = await r.text();
        list = [...t.matchAll(/<title>([^<]*)<\/title>\s*<link>[^<]*?\/([^/<]+)\/xml\.zip<\/link>/g)].map(m => [coreOf(m[1]), m[2], '']);
      }
      try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d: list })); } catch (e) { /* voll */ }
    }
    // Amtliche Abkürzungen: exakt (für Verweise im Text) und ohne Groß-/Kleinschreibung (für die Suche); mehrdeutige weglassen
    const abbrCS = new Map(), abbrCI = new Map(), abbrOf = new Map();
    const put = (m, k, sl) => m.set(k, m.has(k) && m.get(k) !== sl ? null : sl);
    for (const [, sl, ab] of list) if (ab) { put(abbrCS, ab, sl); put(abbrCI, ab.toLowerCase(), sl); if (!abbrOf.has(sl)) abbrOf.set(sl, ab); }
    // Abkürzung mit Jahreszahl ("ÄApprO 2002") auch ohne Jahr finden, sofern eindeutig
    const short = new Map();
    for (const [, sl, ab] of list) { const k = ab && ab.replace(/\s+\d{4}$/, '').toLowerCase(); if (k && k !== ab.toLowerCase() && !abbrCI.has(k)) put(short, k, sl); }
    short.forEach((sl, k) => abbrCI.set(k, sl));
    const slugs = new Set(list.map(x => x[1]));
    const count = new Map();
    // Das Verzeichnis führt nur Langtitel ("Gesetz über die Beaufsichtigung von Zahlungsdiensten"); gängige Kurztitel ergänzen
    const names = list.map(x => [x[0], x[1]]).concat(Object.entries(KURZ), KURZ2.split(';').map(x => { const i = x.lastIndexOf(' '); return [x.slice(0, i), x.slice(i + 1)]; }));
    names.forEach(([c, sl]) => { if (!count.has(c)) count.set(c, new Set()); count.get(c).add(sl); });
    const GENERIC = /^(?:Verordnung|Gesetz|Bekanntmachung|Anordnung|Erlass|Satzung|Vereinbarung|Abkommen|Vertrag|Richtlinie|Beschluss|Übereinkommen|Protokoll|Verwaltungsvorschrift|Allgemeine Verwaltungsvorschrift|Geschäftsordnung|Ordnung|Statut)$/i;
    const forms = new Map();
    const fix = new Map(names.slice(list.length)); // von Hand zugeordnete Kurztitel gehen vor (es gibt zwei Umwandlungssteuergesetze)
    for (const [c, sl] of names) {
      if ((count.get(c).size > 1 && fix.get(c) !== sl) || c.length < 6 || GENERIC.test(c)) continue; // mehrdeutige oder allgemeine Titel überspringen
      for (const f of inflect(c)) {
        const k = f.slice(0, 4);
        if (!forms.has(k)) forms.set(k, []);
        forms.get(k).push([f, sl]);
      }
    }
    forms.forEach(a => a.sort((x, y) => y[0].length - x[0].length));
    // für die Gesetzessuche im Suchfeld: Titel je Adresse und alle Namen (Langtitel und Kurztitel)
    const titleOf = new Map(list.map(([c, sl]) => [sl, c]));
    const names2 = names.filter(([c]) => count.get(c).size === 1).map(([c, sl]) => [c.toLowerCase(), sl]);
    return { slugs, forms, abbr: new Map(), abbrCS, abbrCI, abbrOf, titleOf, names: names2 };
  }
  // Gesetze zu einer Eingabe ohne Zahl: "bgb", "ProdHaftG", "Produkthaftungsgesetz", "Gerichtsverfassung"
  // exact = die Eingabe ist genau ein Gesetz (dann keine Volltextsuche)
  function lawMatches(q) {
    const ql = q.toLowerCase().trim();
    const out = [], seen = new Set();
    const add = (sl, label) => { if (sl && !seen.has(sl) && (!LAWIDX || LAWIDX.slugs.has(sl) || REV[sl])) { seen.add(sl); out.push({ slug: sl, label: label || (LAWIDX && LAWIDX.abbrOf.get(sl)) || REV[sl] || '', title: LAWIDX && LAWIDX.titleOf.get(sl) || '' }); } };
    if (/^[\wäöüß -]{2,24}$/i.test(ql)) { const a = slugForAbbr(q.trim()); if (a) add(a, (LAWIDX && LAWIDX.abbrOf.get(a)) || REV[a] || q.trim()); }
    const exact = out.length > 0;
    if (LAWIDX && ql.length >= 4) {
      const hits = LAWIDX.names.filter(([n]) => n.includes(ql))
        .sort((a, b) => (b[0].startsWith(ql) - a[0].startsWith(ql)) || a[0].length - b[0].length);
      for (const [, sl] of hits) { if (out.length >= 5) break; add(sl); }
    }
    return { laws: out, exact };
  }
  const KURZ = {
    Zahlungsdiensteaufsichtsgesetz: 'zag_2018', 'Bundes-Immissionsschutzgesetz': 'bimschg', Kreditwesengesetz: 'kredwg',
    Wertpapierhandelsgesetz: 'wphg', Kreislaufwirtschaftsgesetz: 'krwg', Produkthaftungsgesetz: 'prodhaftg_2026',
    Bundesdatenschutzgesetz: 'bdsg_2018', Telekommunikationsgesetz: 'tkg_2021', 
    Urheberrechtsgesetz: 'urhg', Markengesetz: 'markeng', Patentgesetz: 'patg', Asylgesetz: 'asylvfg_1992', Aufenthaltsgesetz: 'aufenthg_2004',
    Staatsangehörigkeitsgesetz: 'stag', Bundespolizeigesetz: 'bpolg', Beurkundungsgesetz: 'beurkg', 'Teilzeit- und Befristungsgesetz': 'tzbfg',
    Bundesurlaubsgesetz: 'burlg', Entgeltfortzahlungsgesetz: 'entgfg', Kündigungsschutzgesetz: 'kschg', Betriebsverfassungsgesetz: 'betrvg',
    Mutterschutzgesetz: 'muschg_2018', Arbeitszeitgesetz: 'arbzg', Baugesetzbuch: 'bbaug', Umsatzsteuergesetz: 'ustg_1980',
    Körperschaftsteuergesetz: 'kstg_1977', Gewerbesteuergesetz: 'gewstg', Erbbaurechtsgesetz: 'erbbauv', Heizkostenverordnung: 'heizkostenv'
  };
  // häufig zitierte Kurztitel, abgeglichen mit den Titelseiten der Website
  const KURZ2 = 'Umwandlungssteuergesetz umwstg_2006;Kraftfahrzeugsteuergesetz kraftstg;Bundesrechtsanwaltsordnung brao;Bundesnotarordnung bnoto;Waffengesetz waffg_2002;Tierschutzgesetz tierschg;Bewertungsgesetz bewg;Bundesbeamtengesetz bbg_2009;Grunderwerbsteuergesetz grestg_1983;Bundesbesoldungsgesetz bbesg;Investmentsteuergesetz invstg_2018;Grundsteuergesetz grstg_1973;Bundeskindergeldgesetz bkgg_1996;Wohngeldgesetz wogg;Luftverkehrsgesetz luftvg;Umwelthaftungsgesetz umwelthg;Gaststättengesetz gastg;Haftpflichtgesetz haftpflg;Personenbeförderungsgesetz pbefg;Güterkraftverkehrsgesetz g_kg_1998;Verwaltungszustellungsgesetz vwzg_2005;Raumordnungsgesetz rog_2008;Bundeswahlgesetz bwahlg;Bundesfernstraßengesetz fstrg;Umweltinformationsgesetz uig_2005;Völkerstrafgesetzbuch vstgb;Pfandbriefgesetz pfandbg;Kapitalanlagegesetzbuch kagb;Weingesetz weing_1994;Börsengesetz b_rsg_2007;Düngegesetz d_ngg;Aufenthaltsverordnung aufenthv;Asylbewerberleistungsgesetz asylblg;Störfall-Verordnung bimschv_12_2000;Wirtschaftsprüferordnung wipro;Passgesetz pa_g_1986;Wahlprüfungsgesetz wahlprg;Versicherungsaufsichtsgesetz vag_2016;Krankenhausfinanzierungsgesetz khg;Wertpapierinstitutsgesetz wpig;Geldwäschegesetz gwg_2017;Erneuerbare-Energien-Gesetz eeg_2014;Arzneimittelgesetz amg_1976;Krankenhausentgeltgesetz khentgg;Versorgungsausgleichsgesetz versausglg;Bundesnaturschutzgesetz bnatschg_2009;BSI-Gesetz bsig_2025;Infektionsschutzgesetz ifsg;Schwarzarbeitsbekämpfungsgesetz schwarzarbg_2004;Personalausweisgesetz pauswg;Betriebsrentengesetz betravg;Transplantationsgesetz tpg;GAP-Direktzahlungen-Verordnung gapdzv;GAP-Direktzahlungen-Gesetz gapdzg;Bundeszentralregistergesetz bzrg;Beamtenversorgungsgesetz beamtvg;Energiewirtschaftsgesetz enwg_2005;Strafvollzugsgesetz stvollzg;Genossenschaftsgesetz geng;Windenergie-auf-See-Gesetz windseeg;Bundesausbildungsförderungsgesetz baf_g;Außensteuergesetz astg;Messstellenbetriebsgesetz messbg;Arbeitnehmer-Entsendegesetz aentg_2009;Pflegeberufegesetz pflbg;Risikostruktur-Ausgleichsverordnung rsav;Parteiengesetz partg;Fahrzeug-Zulassungsverordnung fzv_2023;Bundespflegesatzverordnung bpflv_1994;KRITIS-Dachgesetz kritisdachg;Vermögensanlagengesetz vermanlg;Handwerksordnung hwo;Pflegezeitgesetz pflegezg;Wasserhaushaltsgesetz whg_2009;Transfusionsgesetz tfg;Unterlassungsklagengesetz uklag;Baunutzungsverordnung baunvo;Spruchverfahrensgesetz spruchg;Onlinezugangsgesetz ozg;Verbraucherstreitbeilegungsgesetz vsbg;Altersvorsorgeverträge-Zertifizierungsgesetz altzertg;Windenergieflächenbedarfsgesetz windbg;Bundesgebührengesetz bgebg;Finanzdienstleistungsaufsichtsgesetz findag;Gewaltschutzgesetz gewschg;Kapitalanleger-Musterverfahrensgesetz kapmug_2024;Partnerschaftsgesellschaftsgesetz partgg;Arbeitnehmerüberlassungsgesetz a_g;Soldatenentschädigungsgesetz seg;Bundesverfassungsschutzgesetz bverfschg;Depotgesetz wpapg;Adoptionsvermittlungsgesetz advermig_1976;EU-Amtshilfegesetz euahig;Bundesvertriebenengesetz bvfg;Psychotherapeutengesetz psychthg_2020;Kohleverstromungsbeendigungsgesetz kvbg;Patentkostengesetz patkostg;Bundeskriminalamtgesetz bkag_2018;Bundesstatistikgesetz bstatg_1987;Rechtsdienstleistungsgesetz rdg;Arbeitsschutzgesetz arbschg;Mindestlohngesetz milog;Binnenschifffahrtsgesetz binschprg;Schwangerschaftskonfliktgesetz beratungsg;Telekommunikation-Digitale-Dienste-Datenschutz-Gesetz ttdsg;Finanzkonglomerate-Aufsichtsgesetz fkag;Künstlersozialversicherungsgesetz ksvg;AZR-Gesetz azrg;Bundesbedarfsplangesetz bbplg;Sachenrechtsbereinigungsgesetz sachenrberg;BND-Gesetz bndg;Untersuchungsausschussgesetz puag;Verpflichtungsgesetz verpflg;Vereinsgesetz vereinsg;Umwelt-Rechtsbehelfsgesetz umwrg;Energiefinanzierungsgesetz enfg;Auslandsunterhaltsgesetz aug_2011;Fahrlehrergesetz fahrlg_2018;Energiesicherungsgesetz ensig_1975;Bundesministergesetz bming;Berlinförderungsgesetz berlinfg;SE-Ausführungsgesetz seag;Finanzverwaltungsgesetz fvg_1971;Identifikationsnummerngesetz idnrg;Familienpflegezeitgesetz fpfzg;Verwertungsgesellschaftengesetz vgg;Kraft-Wärme-Kopplungsgesetz kwkg_2016;Stromnetzentgeltverordnung stromnev;Energieleitungsausbaugesetz enlag;Anti-Doping-Gesetz antidopg;Konsumcannabisgesetz kcang;Medizinal-Cannabisgesetz medcang;Implantateregistergesetz iregg;Bundesfreiwilligendienstgesetz bfdg;Pflichtversicherungsgesetz pflvg;Integrationskursverordnung intv;Vermögensgesetz vermg;Sprengstoffgesetz sprengg_1976;Soldatengesetz sg;Sicherheitsüberprüfungsgesetz s_g;Atomgesetz atg;Treibhausgas-Emissionshandelsgesetz tehg_2025;Soldatenversorgungsgesetz svg_2025;Stabilisierungsfondsgesetz fmstfg;EU-Verbraucherschutzdurchführungsgesetz vschdg;Netzreserveverordnung reskv;Adoptionswirkungsgesetz adwirkg;Publizitätsgesetz publg;Jugendfreiwilligendienstegesetz jfdg;Umweltauditgesetz uag;Kryptomärkteaufsichtsgesetz kmag;Abgeordnetengesetz abgg;Anreizregulierungsverordnung aregv;Beratungshilfegesetz berathig;Designgesetz geschmmg_2004;Bundesentschädigungsgesetz beg;Behindertengleichstellungsgesetz bgg;Zollfahndungsdienstgesetz zfdg_2021;Apothekengesetz apog;Hinweisgeberschutzgesetz hinschg;Waffenregistergesetz waffrg;Bundesarchivgesetz barchg_2017;Vermögenszuordnungsgesetz vzog;Wertpapierprospektgesetz wppg;MAD-Gesetz madg_2026;Kulturgutschutzgesetz kgsg;Montan-Mitbestimmungsgesetz montanmitbestg;Kreditzweitmarktgesetz krzwmg;Mitbestimmungsgesetz mitbestg;Biostoffverordnung biostoffv_2013;Drittelbeteiligungsgesetz drittelbg;Beamtenrechtsrahmengesetz brrg;Erbschaftsteuergesetz erbstg_1974;Elektromobilitätsgesetz emog;Seeaufgabengesetz bseeschg;Strahlenschutzgesetz strlschg;Strahlenschutzverordnung strlschv_2018;Vergabeverordnung vgv_2016;Arzneimittelverschreibungsverordnung amvv;Jugendarbeitsschutzgesetz jarbschg;Beschussgesetz beschg;Gasnetzentgeltverordnung gasnev;Marktorganisationsgesetz mog;Verbraucherrechtedurchsetzungsgesetz vdug;Unterhaltsvorschussgesetz uhvorschg;Beamtenstatusgesetz beamtstg;Sprecherausschussgesetz spraug;Kreditinstituts-Rechnungslegungsverordnung rechkredv;Anfechtungsgesetz anfg_1999;Wettbewerbsregistergesetz wregg;Arbeitsplatzschutzgesetz arbplschg;Unterhaltssicherungsgesetz usg_2020;Bundeslaufbahnverordnung blv_2026;Apothekenbetriebsordnung apobetro_1987;Betriebssicherheitsverordnung betrsichv_2015;Justizvergütungs- und -entschädigungsgesetz jveg;Steuerberatervergütungsverordnung stbgebv;Sozialversicherungsentgeltverordnung svev;eID-Karte-Gesetz eidkg;Makler- und Bauträgerverordnung gewo_34cdv;Produktsicherheitsgesetz prodsg_2021;Nachweisverordnung nachwv_2007;Fluggastdatengesetz flugdag;Reisesicherungsfondsgesetz rsg;Verkehrssicherstellungsgesetz verksig;Bewachungsverordnung bewachv_2019;Bewacherregisterverordnung bewachrv;Bundesbeihilfeverordnung bbhv;Agrarstatistikgesetz agrstatg;Postpersonalrechtsgesetz postpersrg;Zensusgesetz 2022 zensg_2021;Digitale-Dienste-Gesetz ddg;Tarifvertragsgesetz tvg;Entgelttransparenzgesetz entgtranspg;Berufsbildungsgesetz bbig_2005;Chemikaliengesetz chemg;Gefahrstoffverordnung gefstoffv_2010;Lebensmittel- und Futtermittelgesetzbuch lfgb;Pflanzenschutzgesetz pflschg_2012;Tiergesundheitsgesetz tiergesg;Bundeswaldgesetz bwaldg;Bundesberggesetz bbergg;Außenwirtschaftsgesetz awg_2013;Außenwirtschaftsverordnung awv_2013;Stromsteuergesetz stromstg;Energiesteuergesetz energiestg;Zollverwaltungsgesetz zollvg;Bundeshaushaltsordnung bho;Wohnungsbau-Prämiengesetz wopg;Vormünder- und Betreuervergütungsgesetz vbvg_2023;Gerichts- und Notarkostengesetz gnotkg;Betreuungsorganisationsgesetz btog;Milch- und Margarinegesetz milchmargg;Nachweisgesetz nachwg;Bundeselterngeld- und Elternzeitgesetz beeg;Geschäftsgeheimnisgesetz geschgehg;Informationsfreiheitsgesetz ifg;Verwaltungsvollstreckungsgesetz vwvg;Verwaltungs-Vollstreckungsgesetz vwvg;Versammlungsgesetz versammlg;Artikel 10-Gesetz g10_2001;Wirtschaftsstrafgesetz wistrg_1954;Lieferkettensorgfaltspflichtengesetz lksg;Unternehmensstabilisierungs- und -restrukturierungsgesetz starug;Sanierungs- und Abwicklungsgesetz sag;Bundesbankgesetz bbankg;Freizügigkeitsgesetz/EU freiz_gg_eu_2004;Beschäftigungsverordnung beschv_2013';
  // Durchführungsverordnungen: "des Gesetzes" meint das Gesetz, zu dem sie gehören
  const DV = { estdv_1955: 'estg', lstdv: 'estg', ustdv_1980: 'ustg_1980', kstdv_1977: 'kstg_1977', gewstdv_1955: 'gewstg', erbstdv_1998: 'erbstg_1974' };
  // Genitiv/Dativ der ersten beiden Wörter: "Allgemeines Gleichbehandlungsgesetz" → "Allgemeinen Gleichbehandlungsgesetzes"
  function inflect(title) {
    const w = title.split(' ');
    const vars = x => !/^-?[A-ZÄÖÜ]|^-|^e[A-Z]/.test(x) ? [x] : [...new Set([x, x + 'es', x + 's', x.replace(/(?:es|er|e)$/, 'en')])];
    const out = new Set();
    if (/-$/.test(w[0]) && w[1] === 'und') { vars(w[w.length - 1]).forEach(x => out.add([...w.slice(0, -1), x].join(' '))); return out; } // "Teilzeit- und Befristungsgesetzes"
    for (const a of vars(w[0])) {
      if (w.length < 2) { out.add(a); continue; }
      for (const b of vars(w[1])) out.add([a, b, ...w.slice(2)].join(' '));
    }
    return out;
  }
  function titleSlug(rest) {
    if (!LAWIDX) return null;
    const list = LAWIDX.forms.get(rest.slice(0, 4));
    if (!list) return null;
    for (const [f, sl] of list) if (rest.startsWith(f) && !/^[A-Za-zÄÖÜäöüß-]|^\s*\((?:EU|EG|EWG|Euratom)\)/.test(rest.slice(f.length))) return sl;
    return null;
  }
  // Ausnahmen, bei denen Abkürzung und Adresse auseinanderfallen
  const ABBR_X = { BauGB: 'bbaug', UStG: 'ustg_1980', KStG: 'kstg_1977', BeurkG: 'beurkg', GewStG: 'gewstg', BRAO: 'brao', BNotO: 'bnoto', PartGG: 'partgg', UrhG: 'urhg', MarkenG: 'markeng', PatG: 'patg', AsylG: 'asylvfg_1992', AufenthG: 'aufenthg_2004', IRG: 'irg', BKAG: 'bkag_2018', BPolG: 'bpolg', VersAusglG: 'versausglg', BEEG: 'beeg', TzBfG: 'tzbfg', EntgFG: 'entgfg', BUrlG: 'burlg', MuSchG: 'muschg_2018', ArbZG: 'arbzg', KWG: 'kredwg', KrWG: 'krwg', NachwG: 'nachwg', ErbbauRG: 'erbbauv', WoFlV: 'woflv', BetrKV: 'betrkv', HeizkostenV: 'heizkostenv' };
  // Gesetz zu einem eingetippten Kürzel, ohne Groß-/Kleinschreibung: "kwg", "BGB", "sgb_5"
  function slugForAbbr(w) {
    const wl = w.toLowerCase();
    const lk = Object.keys(LAWS).find(k => k.toLowerCase() === wl);
    if (lk) return LAWS[lk];
    const xk = Object.keys(ABBR_X).find(k => k.toLowerCase() === wl);
    if (xk) return ABBR_X[xk];
    if (LAWIDX) {
      const a = LAWIDX.abbrCI.get(wl) || LAWIDX.abbrCI.get(wl.replace(/_/g, ' '));
      if (a) return a;
      if (LAWIDX.slugs.has(wl)) return wl;
    }
    return abbrSlug(w);
  }
  function abbrSlug(w) {
    if (ABBR_X[w]) return ABBR_X[w];
    if (!LAWIDX) return null;
    if (LAWIDX.abbrCS.get(w)) return LAWIDX.abbrCS.get(w);
    if (LAWIDX.abbr.has(w)) return LAWIDX.abbr.get(w);
    const b = w.toLowerCase().replace(/[äöüß]/g, '_');
    let best = LAWIDX.slugs.has(b) ? b : null;
    if (!best) for (const sl of LAWIDX.slugs) if (sl.startsWith(b + '_') && /^_\d{4}$/.test(sl.slice(b.length)) && (!best || sl > best)) best = sl;
    LAWIDX.abbr.set(w, best);
    return best;
  }
  // Sozialgesetzbücher: "SGB V", "SGB 5", "des Fünften Buches Sozialgesetzbuch", "Sozialgesetzbuch Fünftes Buch"
  // own = Verweis steht selbst in einem Sozialgesetzbuch: dort heißt es nur "des Fünften Buches"
  function sgbSlug(rest, own) {
    let m = rest.match(/^(?:des\s+)?SGB\s+([IVX]+|\d+)\b/);
    let n = m && (/^\d/.test(m[1]) ? m[1] : romNum(m[1]));
    if (!n && (m = rest.match(/^(?:des\s+)?(\S+)\s+Buch(?:es|s)?\s+(?:des\s+)?Sozialgesetzbuch/))) n = ordNum(m[1]);
    if (!n && (m = rest.match(/^(?:des\s+)?Sozialgesetzbuch(?:es|s)?\s+(?:\(SGB\)\s+)?(\S+)\s+Buch/))) n = ordNum(m[1]);
    if (!n && own && (m = rest.match(/^(?:des\s+)?(\S+)\s+Buch(?:es|s)?(?![A-Za-zäöüß-])/))) n = ordNum(m[1]);
    if (!n) return null;
    if (n === '10') return 'sgb_10';
    return abbrSlug('SGB_' + n) || ('sgb_' + n);
  }

  // ---------- Verweise erkennen ----------
  const LINKGAP = /^\s*(?:,\s*|(?:und|oder|sowie|auch|jeweils|nach|gemäß|in Verbindung mit|i\.\s?V\.\s?m\.|Maßgabe|in|den|dem|des|der|die|von)\s+)*$/;
  const TAIL = /^,?\s+(?:(?:jeweils|auch)\s+)*(?:in Verbindung mit|i\.\s?V\.\s?m\.|mit Ausnahme(?:\s+(?:von|des|der))?)\s+(?:(?:dem|den|des|der)\s+)?/;
  // Folgt auf "Absatz 1" ein fremder Bezug ("der Verordnung", "des § 5", "der Anlage 2")? "im Fall des Absatzes 1 der Vorstand" ist keiner
  const ALIEN = /(?:gesetz|ordnung|buch|richtlinie|vertrag|übereinkommen|abkommen|satzung|bekanntmachung|regelung|verzeichnis|protokoll|charta|anlage|anhang|tabelle|bemerkung|anmerkung|beschluss|konvention|plan|liste|artikel|abschnitt|kapitel|titel|teil|fassung|statut|verfassung|entscheidung|übersicht|absatz|absätze|satz|sätze|nummer|erlass|leitlinie|norm|standard|muster|delegierten|europäischen|präambel)(?:e?s|en?|er|n)?$/i;
  function foreignAfter(rest) {
    const m = rest.match(/^\s+(?:des|der|dieser Verordnung)\s+(§|Art|(?:[A-ZÄÖÜ][^\s,.;:()]*\s*)+)/);
    if (!m) return /^\s+dieser Verordnung\b/.test(rest);
    if (/^(?:§|Art)/.test(m[1])) return true;
    return m[1].trim().split(/\s+/).some(w => LAWS[w] || ALIEN.test(w) || /^[A-ZÄÖÜ][A-Za-zäöü]*[A-Z]/.test(w));
  }
  // Liefert ein Fragment, in dem Normzitate (§ 275 Abs. 1 bis 3, §§ 346 bis 348) verlinkt sind.
  function linkify(text, ctx) {
    ctx = ctx || CTX;
    const frag = document.createDocumentFragment();
    // 1. Alle Zitatketten finden ("§§ 222, 224 Abs. 2 und 3")
    const runs = [];
    const re = /(§§?|Art\.|Artikeln|Artikels|Artikel)\s*(?=\d)/g;
    let m;
    while ((m = re.exec(text))) {
      const start = m.index;
      let pos = re.lastIndex;
      const items = [];
      let state = 'norm', lastNorm = null, absJust = false, prev = null, lastDigit = 0;
      // Zusätze zur Norm: Absatz, Satz, Nummer, Buchstabe(n), „zweiter Halbsatz“, „erste Alternative“, „ff.“ …
      const tok = /^(\s*)(\d\.(?=\s+(?:Halbs|Teils))|\d+(?!ff\b)[a-z]{0,2}\b|ff?\.|Abs\.|Absatz(?:es)?\b|Absätzen?\b|Unterabsatz\b|Unterabs\.|Satz(?:es)?\b|Sätzen?\b|S\.|Nrn?\.|Nummern?\b|(?:Doppelb|B)uchst(?:aben?\b|\.)|(?:erste|zweite|dritte|vierte|letzte)[rnsm]?(?=\s+(?:(?:(?:und|oder)\s+\S+\s+)?(?:Halbs|Teils)|Alternative|Alt\.|Variante|Var\.|Unterabs|Fall\b))|(?:Halb|Teil)satz(?:es)?\b|Halbs\.|Hs\.|Alternativen?\b|Alt\.|Varianten?\b|Var\.|Fall\b|bis\b|und\b|oder\b|sowie\b|,)/;
      const letter = /^(\s*)([a-z]|([a-z])\3)\b(?!\.\s?[a-zA-Z]\.)/;
      const isConn = w => /^(bis|und|oder|sowie|,)$/.test(w);
      let t;
      while ((t = (state === 'let' && letter.exec(text.slice(pos))) || tok.exec(text.slice(pos)))) {
        const word = t[2];
        const wStart = pos + t[1].length;
        const conn = isConn(word), digit = /^\d+[a-z]{0,2}$/.test(word);
        if (/^ff?\.$/.test(word) && !(state === 'norm' && /^\d/.test(prev || ''))) break;
        // „§ 218 und Absatz 4 Satz 2“: Qualifier direkt nach Konjunktion, obwohl die Norm noch keinen hatte → neuer (interner) Verweis
        if (!digit && !conn && isConn(prev || '') && lastNorm && !lastNorm.q) break;
        if (!digit && !conn && lastNorm && !/^ff?\.$/.test(word)) lastNorm.q = true;
        // „§§ 281 Abs. 2 und 323 Abs. 2“: Die Zahl ist zu groß für einen Absatz und setzt die Reihe der Paragraphen fort
        if (digit && state !== 'norm' && m[1] === '§§' && lastNorm && /^(und|oder|sowie|,)$/.test(prev)) {
          const n = parseInt(word, 10), base = parseInt(lastNorm.num, 10);
          if (n > base && (base >= 40 || n - lastDigit >= 10)) { state = 'norm'; absJust = false; }
        }
        if (digit) lastDigit = parseInt(word, 10);
        if (digit) {
          if (state === 'norm') { lastNorm = { s: wStart, e: wStart + word.length, num: word, abs: null }; items.push(lastNorm); }
          else if (state === 'abs' && lastNorm && lastNorm.abs == null) { lastNorm.abs = word; absJust = true; }
          else if (absJust && prev === 'bis' && lastNorm) { lastNorm.absTo = word; absJust = false; }
          else absJust = false;
          if (state !== 'norm') state = 'qual';
        } else if (/^(Abs\.|Abs[aä]tz)/.test(word)) state = 'abs';
        else if (conn || /^ff?\.$/.test(word)) { /* Zustand bleibt */ }
        else { state = /uchst/.test(word) || (state === 'let' && /^[a-z]{1,2}$/.test(word)) ? 'let' : 'qual'; absJust = false; }
        prev = word;
        pos = wStart + word.length;
        if (!conn && lastNorm) lastNorm.e = pos; // der Link umfasst die Zusätze der Norm
      }
      let end = pos;
      const tail = text.slice(start, end).match(/(\s*(?:,|bis|und|oder|sowie))+\s*$/);
      if (tail) end -= tail[0].length;
      if (!items.length) { re.lastIndex = start + m[0].length; continue; }
      // "§ 226 Abs. 1 Nr. 1 in Verbindung mit Absatz 2": Absatz 2 gehört noch zu § 226, nicht zur Norm, in der das steht
      const tails = [];
      let lawEnd = end;
      for (let g; (g = text.slice(lawEnd).match(TAIL));) {
        const n0 = tails.length;
        for (let at = lawEnd + g[0].length; ;) {
          IREFY.lastIndex = at;
          const x = IREFY.exec(text);
          if (!x || /^\s+(?:des|der)\s+(?:§|Art|Abs|Satz|Sätz|Nummer|Nr\.|Anlage|Anhang)/.test(text.slice(at + x[0].length)) || /^\.\d/.test(text.slice(at + x[0].length))) break;
          lawEnd = at + x[0].length;
          tails.push({ s: at, e: lawEnd, abs: spec(x[1]).split(/[,-]/)[0] });
          const c = text.slice(lawEnd).match(/^\s*(?:,|und|oder|sowie)\s+/);
          if (!c) break;
          at = lawEnd + c[0].length;
        }
        if (tails.length === n0) break;
      }
      runs.push({ start, end, lawEnd, tails, items, isArt: /^Art/.test(m[1]) });
      re.lastIndex = lawEnd;
    }

    // 2. Ketten, die nur durch Komma/und/oder/sowie getrennt sind, gehören zusammen:
    //    Das Gesetz hinter der letzten Kette gilt für alle ("§§ 222, 224 …, §§ 225 und 226 der ZPO")
    // Wirkt das Wort hinter "des/der" wie ein Gesetz? ("der Schuldner" nicht, "der Verordnung" schon)
    const LAWISH = /(gesetz|gesetzes|ordnung|buch|buchs|buches|buche|verordnung|richtlinie|vertrag|vertrags|übereinkommens?|abkommens?|satzung|bekanntmachung|regelung)$/i;
    const dflt = ctx.dflt || ctx.slug; // in § 100a StPO steht das Gesetz in der Überschrift der Nummer ("aus dem Betäubungsmittelgesetz:")
    const lawAfterX = end => {
      const after = text.slice(end).match(/^\s+(?:(des|der|dieses|dieser)\s+)?([A-Za-zÄÖÜäöüß-]+)/);
      if (/^\s+(?:desselben|derselben|jenes|jener|(?:des|der)\s+(?:vor)?genannten)\s/.test(text.slice(end))) return { slug: null, explicit: true }; // "§ 9 des genannten Gesetzes"
      if (/^\s+(?:des|der)\s+in\s+§[^;]{1,60}?\s(?:genannten|bezeichneten)\s+(?:Gesetz|Verordnung|Richtlinie)/.test(text.slice(end))) return { slug: null, explicit: true }; // "§ 8 der in § 1 Abs. 1 Nr. 1 genannten Verordnung"
      if (!after) return { slug: dflt, explicit: false };
      const art = after[1], word = after[2];
      const sgb = sgbSlug(text.slice(end).replace(/^\s+/, ''), /^sgb_/.test(ctx.slug));
      if (sgb) return { slug: sgb, explicit: true };
      if (LAWS[word]) return { slug: LAWS[word], explicit: true };
      if (DV[ctx.slug] && art === 'des' && word === 'Gesetzes' && !/^\s+des\s+Gesetzes\s+(?:über|zur?|zum|vom|gegen|betreffend|für)\b/.test(text.slice(end))) return { slug: DV[ctx.slug], explicit: true };
      if (otherAct(text.slice(end), ctx.slug)) return { slug: null, explicit: true };
      if (art === 'dieses' || art === 'dieser') return { slug: ctx.slug, explicit: true };
      if (art && (/^[A-ZÄÖÜ]/.test(word) || (/^e[A-Z]/.test(word) && LAWISH.test(word)))) { // auch "des eID-Karte-Gesetzes"
        const rest = text.slice(end).replace(/^\s+(?:des|der)\s+/, '');
        const hit = LONG.find(([r]) => r.test(rest));
        if (hit) return { slug: hit[1], explicit: true };
        const ts = titleSlug(rest);
        if (ts) return { slug: ts, explicit: true };
        const phrase = (text.slice(end).match(/^\s+(?:des|der)\s+((?:-?[A-ZÄÖÜ][^\s,.;:()]*\s*|und\s+-?\S+\s*){1,6})/) || ['', ''])[1].trim().split(/\s+/); // "des Deutsche Bahn Gründungsgesetzes"
        if (phrase.some(w => LAWISH.test(w)) || /^(Verordnung|Richtlinie|Gesetz|Gesetzes|Anlage|Anhang)/.test(word)) return { slug: null, explicit: true }; // unbekanntes Gesetz: kein Link
        return { slug: dflt, explicit: false };
      }
      if (/^[A-ZÄÖÜ][A-Za-zäöü]*[A-Z]/.test(word)) return { slug: abbrSlug(word), explicit: true }; // Abkürzung laut Gesamtverzeichnis
      if (!art && LAWISH.test(word)) { // ohne Artikel: "§ 26 Abs. 2 Insolvenzordnung"
        const rest = text.slice(end).replace(/^\s+/, ''), hit = LONG.find(([r]) => r.test(rest)), sl = (hit && hit[1]) || titleSlug(rest);
        if (sl) return { slug: sl, explicit: true };
        if (/[a-zäöü](?:gesetz|gesetzbuch)$/.test(word) && !/^(?:Bundes|Landes|Reichs|Ausführungs|Einführungs)gesetz$/.test(word)) return { slug: null, explicit: true };
      }
      return { slug: dflt, explicit: false };
    };
    for (let i = runs.length - 1; i >= 0; i--) {
      const r = runs[i], next = runs[i + 1];
      const gap = next ? text.slice(r.lawEnd, next.start) : '';
      const joined = next && next.isArt === r.isArt && /^\s*(?:,|und|oder|sowie)?\s*$/.test(gap);
      const law = lawAfterX(r.lawEnd + (r.tails.length && /^,\s+de[rs]\s+(?!§)/.test(text.slice(r.lawEnd)) ? 1 : 0));
      // "des § 14 oder des § 17 des Körperschaftsteuergesetzes", "§ 69 Absatz 2 sowie die §§ 70 und 70a des Asylgesetzes"
      const chain = next && !law.explicit && next.explicit && next.isArt === r.isArt && /^\s*,?\s*(?:(?:und|oder|sowie)\s+)?(?:die|der|den|des|dem)\s+$/.test(gap);
      r.slug = joined || chain ? next.slug : law.slug;
      r.explicit = joined || chain ? next.explicit : law.explicit;
      r.own = (joined || chain) && !law.explicit && r.slug !== ctx.slug; // könnte auch das eigene Gesetz meinen
      if (/\b(?:dessen|deren)\s+$/.test(text.slice(0, r.start))) { r.slug = null; r.explicit = true; r.own = false; }
      // Gibt es die Norm im eigenen Gesetz nicht, ist das nächste genannte Gesetz gemeint ("§ 340 in Verbindung mit § 227 des Strafgesetzbuches")
      r.alt = r.explicit ? (r.slug !== ctx.slug ? r.slug : null) : (next && next.alt) || (ctx.slug === 'bgbeg' ? 'bgb' : null);
    }
    // Kette ohne eigene Gesetzesangabe vor einem fremden Gesetz ("nach § 48 Absatz 3 in Verbindung mit § 53 des GWB"): beide Gesetze kommen in Frage, settle() entscheidet
    for (let i = runs.length - 2; i >= 0; i--) {
      const r = runs[i], next = runs[i + 1], gap = text.slice(r.lawEnd, next.start);
      if (r.isArt || next.isArt || ART_LAWS.has(ctx.slug) || dflt !== ctx.slug) continue;
      if (r.own) { r.grp = next.own && next.slug === r.slug ? next.grp : { t: text }; continue; }
      if (r.explicit || r.slug !== ctx.slug || !LINKGAP.test(gap)) continue;
      if (next.explicit && next.slug && next.slug !== ctx.slug) { r.cand = next.slug; r.grp = { t: text, base: /Verbindung|V\./.test(gap) ? parseInt(next.items[0].num, 10) : 0 }; }
      else if (next.cand && !/Verbindung|V\./.test(gap)) { r.cand = next.cand; r.grp = next.grp; }
    }
    // "Artikel 248 §§ 1 bis 12, 13 … und §§ 14 bis 16" oder "Artikel 247 § 12 … in Verbindung mit § 6 … des EGBGB":
    // die Paragraphen gehören zum Artikel, das Gesetz steht am Ende der Kette
    const CONT = /^\s*(?:,|und|oder|sowie|in Verbindung mit|i\.\s?V\.\s?m\.)?\s*$/;
    for (let i = runs.length - 1; i >= 0; i--) {
      const r = runs[i];
      if (!(r.isArt && r.items.length === 1 && runs[i + 1] && !runs[i + 1].isArt && /^\s*$/.test(text.slice(r.end, runs[i + 1].start)))) continue;
      r.hasParas = true;
      const group = [];
      for (let j = i + 1; j < runs.length && !runs[j].isArt; j++) {
        if (j > i + 1 && !CONT.test(text.slice(runs[j - 1].lawEnd, runs[j].start))) break;
        group.push(runs[j]);
      }
      let slug = null, named = false;
      for (const g of group) { const x = lawAfterX(g.lawEnd); if (x.explicit) { slug = x.slug; named = true; break; } }
      // "Artikel 247 § 6 … sowie Artikel 246a § 1 des EGBGB": Das Gesetz steht erst hinter dem nächsten Artikel
      const nx = runs[i + 1 + group.length];
      if (!named && nx && nx.isArt && CONT.test(text.slice(group[group.length - 1].lawEnd, nx.start))) slug = nx.slug;
      if (!slug && !named) slug = r.slug; // "Artikel 1 § 2 des Gesetzes zur Änderung …": benannt, aber unbekannt
      r.slug = slug;
      group.forEach(g => { g.artNum = r.items[0].num; g.slug = slug; });
    }
    const ownArt = (ctx.file.match(/^art_([^_]+)__/) || [])[1];

    // 3. Ausgeben (Text zwischen den Zitaten auf normeninterne Verweise prüfen)
    const plain = (a, b) => frag.append(internalRefs(text.slice(a, b), ctx, text.slice(b)));
    // "gemäß Artikel 3 Nummer 3 oder … gemäß Artikel 3 Nummer 4 der Verordnung": beide meinen die Verordnung
    const alien = new Set(runs.filter(r => r.isArt && (r.slug !== ctx.slug || foreignArt(text.slice(r.lawEnd)))).flatMap(r => r.items.map(x => x.num)));
    const own = [];
    let last = 0;
    for (const r of runs) {
      let slug = r.slug;
      const sameArt = r.isArt && slug === ctx.slug && ctx.slug !== 'gg';
      if (sameArt && (!ART_LAWS.has(slug) || foreignArt(text.slice(r.lawEnd)) || alien.has(r.items[0].num))) slug = null;
      // Die Einführungsgesetze zählen nach Artikeln: ein bloßer "§ 1128" meint dort das Hauptgesetz
      if (slug === ctx.slug && ART_LAWS.has(slug) && !r.isArt && !r.artNum && !ownArt) slug = { bgbeg: 'bgb', stgbeg: 'stgb', hgbeg: 'hgb', aoeg_1977: 'ao_1977' }[slug] || null;
      plain(last, r.start);
      // Artikelnummer bleibt unverlinkt, wenn Paragraphen folgen (die Paragraphen tragen die Links)
      if (!slug || r.hasParas) { frag.append(text.slice(r.start, r.lawEnd)); last = r.lawEnd; continue; }
      const artNum = r.artNum || (!r.isArt && slug === ctx.slug && ownArt) || null;
      let p = r.start, lastA = null;
      for (const it of r.items) {
        if (slug === ctx.slug && normUrl(slug, it.num, r.isArt, artNum).endsWith('/' + ctx.file)) {
          // Verweis der Norm auf sich selbst: Absatz, Satz usw. werden zu internen Verweisen
          const ne = it.s + it.num.length, e = r.items.length === 1 ? r.end : it.e;
          frag.append(text.slice(p, ne)); frag.append(internalRefs(text.slice(ne, e), ctx, '')); p = e;
          continue;
        }
        // § bleibt unverlinkt; bei nur einer Norm samt Abs./Satz verlinken, sonst nur die Nummern
        const e = r.items.length === 1 ? r.end : it.e;
        frag.append(text.slice(p, it.s));
        const a = el('a', { href: normUrl(slug, it.num, r.isArt, artNum), class: 'gx-ref' + (e - it.s > 24 ? ' gx-long' : ''), 'data-abs': it.abs ? it.abs + (it.absTo ? '-' + it.absTo : '') : '', text: text.slice(it.s, e) });
        if (r.own && slug !== ctx.slug) { a._own = normUrl(ctx.slug, it.num, r.isArt); a._grp = r.grp; }
        if (r.cand && slug === ctx.slug) { a._cand = normUrl(r.cand, it.num, false); a._grp = r.grp; }
        if (slug === ctx.slug && r.alt) a._alt = normUrl(r.alt, it.num, r.isArt);
        frag.append(a);
        lastA = a;
        if (sameArt) own.push(a);
        p = e;
      }
      frag.append(text.slice(p, r.end));
      last = r.end;
      if (lastA) {
        let abs = lastA.dataset.abs.split('-')[0];
        for (const t of r.tails) {
          frag.append(text.slice(last, t.s));
          const a = el('a', { href: lastA.getAttribute('href'), class: 'gx-ref' + (t.e - t.s > 24 ? ' gx-long' : ''), 'data-abs': t.abs || abs, 'data-cabs': abs, text: text.slice(t.s, t.e) });
          if (lastA._alt) a._alt = lastA._alt;
          if (lastA._cand) { a._cand = lastA._cand; a._grp = lastA._grp; }
          if (lastA._own) { a._own = lastA._own; a._grp = lastA._grp; }
          frag.append(a);
          if (t.abs) abs = t.abs;
          last = t.e;
        }
      }
    }
    plain(last, text.length);
    if (own.length) checkArts(ctx.slug, own);
    return frag;
  }

  // Verweise innerhalb derselben Norm: "Absatz 1 Satz 2", "Sätze 3, 5 und 7", "Absatz 2 Satz 2 Nr. 3 bis 7"
  const NL = '(\\d+[a-z]?(?:\\s*(?:,\\s*(?:und|oder)\\b|,|und|oder|bis)\\s*\\d+[a-z]?)*)';
  // Buchstaben: "a", "a und b", "a bis c", auch "aa"
  const LT = '(?:[a-z]|aa|bb|cc|dd|ee|ff|gg|hh|ii|jj|kk|ll|mm|nn)\\b';
  const LL = '(' + LT + '(?:\\s*(?:,|und|oder|bis)\\s*' + LT + ')*)';
  const LIT = '(?:\\s+(?:Buchstabe|Buchstaben|Buchst\\.)\\s+' + LL + ')?';
  // "zweiter Halbsatz", "Halbsatz 2", "2. Halbsatz", "letzter Halbsatz", "erster oder zweiter Halbsatz"
  const HW = '(?:Halbsatz(?:es)?|Halbs\\.|Hs\\.|Teilsatz(?:es)?)', HO = '(?:(?:erst|zweit|dritt|viert|letzt)e[rnsm]?|\\d\\.)';
  const HX = '(?:' + HO + '(?:\\s+(?:und|oder)\\s+' + HO + ')?\\s+' + HW + '|' + HW + '\\s+\\d\\b)';
  const IREF = new RegExp('\\b(?:(?:(?:(?:Absatz|Absatzes|Absätze|Absätzen)\\s+|Abs\\.\\s*)' + NL +
    '(?:\\s+(?:Satz|Satzes|Sätze|Sätzen|S\\.)\\s+' + NL + ')?(?:\\s+(?:Nummer|Nummern|Nr\\.)\\s+' + NL + LIT + ')?' +
    '|(?:Satz|Satzes|Sätze|Sätzen)\\s+' + NL + '(?:\\s+(?:Nummer|Nummern|Nr\\.)\\s+' + NL + LIT + ')?' +
    '|(?:Nummer|Nummern)\\s+' + NL + LIT +
    '|(?:Buchstabe|Buchstaben|Buchst\\.)\\s+' + LL + ')' +
    '(?:\\s+(?:Satz|Satzes|Sätze|Sätzen|S\\.)\\s+(?<ns>\\d+(?:\\s*(?:,|und|oder|bis)\\s*\\d+\\b)*))?(?:\\s+(?<hs>' + HX + '))?' +
    '|(?<=\\b(?:im|des|dem|vom|der|den)\\s)(?<own>' + HX + '))', 'g');
  const HSTART = new RegExp('^' + HX); // "§ 53e Halbsatz 1"
  const hsNums = t => [...(t || '').matchAll(/erst|zweit|dritt|viert|letzt|\d/g)].map(x => ({ erst: '1', zweit: '2', dritt: '3', viert: '4', letzt: 'z' })[x[0]] || x[0]).join(',');
  const IREFY = new RegExp(IREF.source, 'y');
  // "3, 5 und 7" → "3,5,7"; "3 bis 7" → "3-7"
  const spec = list => !list ? '' : list.split(/\s*(?:,\s*(?:und|oder)\b|,|\bund\b|\boder\b)\s*/).filter(Boolean)
    .map(x => x.replace(/\s*\bbis\b\s*/, '-')).join(',');
  // Verweise auf Gliederungseinheiten: "des Abschnitts 3 Titel 2a Untertitel 1"
  // Zählung: "Abschnitt 3", "3. Abschnitt", "Dritter Abschnitt", "Teil II"
  const ORDS = ['erst', 'zweit', 'dritt', 'viert', 'fünft', 'sechst', 'sieb(?:en)?t', 'acht', 'neunt', 'zehnt', 'elft', 'zwölft',
    'dreizehnt', 'vierzehnt', 'fünfzehnt', 'sechzehnt', 'siebzehnt', 'achtzehnt', 'neunzehnt', 'zwanzigst',
    ...['ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'].map(u => u + 'undzwanzigst'), 'dreißigst'];
  const ORDRE = '(?:' + ORDS.map(o => '[' + o[0].toUpperCase() + o[0] + ']' + o.slice(1)).join('|') + ')(?:e[mnrs]?)';
  function ordNum(w) {
    w = w.toLowerCase().replace(/e[mnrs]?$/, '');
    const i = ORDS.findIndex(o => new RegExp('^' + o + '$').test(w));
    return i >= 0 ? String(i + 1) : null;
  }
  function romNum(r) {
    const v = { I: 1, V: 5, X: 10, L: 50, C: 100 };
    let n = 0;
    for (let i = 0; i < r.length; i++) n += v[r[i]] < (v[r[i + 1]] || 0) ? -v[r[i]] : v[r[i]];
    return String(n);
  }
  function numOf(h) {
    let m = h.match(/(?:^|\s)(\d+[a-z]?)\b/);
    if (m) return m[1].toLowerCase();
    if ((m = h.match(/\b([IVXLC]+)\b/))) return romNum(m[1]);
    if ((m = h.match(/^(\S+)/)) && ordNum(m[1])) return ordNum(m[1]);
    return '';
  }
  const SKIND = '(?:Unterabschnitt|Abschnitt|Untertitel|Titel|Unterkapitel|Kapitel|Unterabteilung|Abteilung|Buch|Teil)(?:es|s)?';
  const SUNIT = '(?:' + SKIND + '\\s+(?:\\d+[a-z]?|[IVXLC]+)\\b|\\d+\\.\\s+' + SKIND + '\\b|' + ORDRE + '\\s+' + SKIND + '\\b)';
  const SREF = new RegExp('\\b' + SUNIT + '(?:\\s+(?:(?:des|der)\\s+)?' + SUNIT + ')*', 'g');
  const SUNIT1 = new RegExp(SUNIT, 'g');
  const SPRE = new RegExp('(?<![A-Za-zÄÖÜäöüß])' + ORDRE + '(?:,\\s+' + ORDRE + ')*,?\\s+(?:und|oder|bis|sowie)\\s+(?:(?:des|der|dem|im|den)\\s+)?$');
  const levelsOf = str => [...str.matchAll(SUNIT1)].map(x => {
    const kw = x[0].match(/(Unterabschnitt|Abschnitt|Untertitel|Titel|Unterkapitel|Kapitel|Unterabteilung|Abteilung|Buch|Teil)/)[1];
    return { k: kindOf(kw), rom: /\b[IVXLC]+\b/.test(x[0]), num: numOf(x[0].replace(/(Unterabschnitt|Abschnitt|Untertitel|Titel|Unterkapitel|Kapitel|Unterabteilung|Abteilung|Buch|Teil)\w*/, '').trim() || '') };
  });
  function internalRefs(text, ctx, after) {
    const hits = text ? anlFind(text, ctx, after || '') : [];
    if (!hits.length) return internalRefs1(text, ctx, after);
    const f = document.createDocumentFragment();
    let last = 0;
    for (const h of hits) {
      f.append(internalRefs1(text.slice(last, h.s), ctx, text.slice(h.s) + (after || '')));
      f.append(anlLink(text.slice(h.s, h.e), h.T, ctx));
      last = h.e;
    }
    f.append(internalRefs1(text.slice(last), ctx, after));
    return f;
  }
  function internalRefs1(text, ctx, after) {
    const f = document.createDocumentFragment();
    if (!text) return f;
    let last = 0, m;
    SREF.lastIndex = 0;
    while ((m = SREF.exec(text))) {
      // "Anlage 1 Teil 2" o. Ä. gehört nicht zur Gliederung des Gesetzes
      if (/(?:Anlage|Anhang|Anhangs|Anlagen)\s+\S+\s*$/.test(text.slice(0, m.index))) continue;
      let slug = srefLaw(text.slice(m.index + m[0].length) + (after || ''), ctx);
      if (!slug || (ctx.anl && slug === ctx.slug)) continue; // "Abschnitt 1" in einer Anlage meint deren eigene Gliederung
      let levels = levelsOf(m[0]);
      const book = /^sgb_/.test(ctx.slug) && slug === ctx.slug && levels.find(l => l.k === 'Buch'); // "Drittes Kapitel des Fünften Buches"
      if (book) { slug = sgbSlug('SGB ' + book.num); levels = levels.filter(l => l !== book); }
      if (!slug || !levels.length || levels.some(l => !l.num)) continue;
      const link = (label, lv) => {
        const sp = el('span', { class: 'gx-sref-wait', text: label });
        f.append(sp);
        resolveSref(slug, lv, slug === ctx.slug ? ctx.file : null).then(r => {
          if (!r) return;
          const a = el('a', { href: r.url, class: 'gx-ref gx-sref', text: label });
          a._sref = { t: r.t, abs: r.items };
          sp.replaceWith(a);
        }).catch(() => {});
      };
      // "des zweiten und dritten Abschnitts": auch die vorangestellten Zahlwörter meinen einen Abschnitt
      const pre = new RegExp('^' + ORDRE + '\\s').test(m[0]) && text.slice(last, m.index).match(SPRE);
      const s0 = pre ? m.index - pre[0].length : m.index;
      f.append(internalRefs0(text.slice(last, s0), ctx, text.slice(s0) + (after || '')));
      if (pre) {
        let at = 0;
        for (const o of pre[0].matchAll(new RegExp('(?<![A-Za-zÄÖÜäöüß])' + ORDRE + '(?=[\\s,])', 'g'))) {
          f.append(pre[0].slice(at, o.index));
          link(o[0], levels.map((l, i) => i ? l : Object.assign({}, l, { num: ordNum(o[0]) })));
          at = o.index + o[0].length;
        }
        f.append(pre[0].slice(at));
      }
      link(m[0], levels);
      last = m.index + m[0].length;
    }
    f.append(internalRefs0(text.slice(last), ctx, after));
    return f;
  }
  // "dieser Verordnung" in einem Gesetz meint eine zuvor genannte (EU-)Verordnung, nicht das Gesetz selbst
  function otherAct(rest, slug) {
    const m = rest.match(/^\s+dieser\s+(\S*[Vv]erordnung|Richtlinie)\b/);
    if (!m) return false;
    return /^Richtlinie/.test(m[1]) || ART_LAWS.has(slug) || !!(LAWIDX && LAWIDX.titleOf.get(slug) && !/verordnung/i.test(LAWIDX.titleOf.get(slug)));
  }
  // Steht hinter dem Artikel (nach weiteren Artikeln, Absätzen usw.) eine Verordnung, Richtlinie oder ein anderes Gesetz?
  const ART_CHAIN = /^(?:\s|,|(?:und|oder|sowie|bis|in Verbindung mit|(?:des|den|die|der|nach|gemäß)\s+(?=Artikel)|Artikel[ns]?|Absatz|Satz|Nummer|Buchstabe|erste|zweite|Alternative|\d+[a-z]?|[a-z])\b|(?:Abs|Nr|Buchst)\.)*/;
  function foreignArt(rest) {
    if (/^\s+dieses\s+Gesetzes\b/.test(rest)) return false;
    const r = rest.replace(ART_CHAIN, '');
    if (/^(?:des|dieses)\s+(?:Gesetzes\b(?=\s*(?:$|[,.;]))|Einführungsgesetzes\s+zum\s+Bürgerlichen)/.test(r)) return false;
    if (/^(?:der|des|dieser|dieses|zum|zur)\s+(?:[A-ZÄÖÜ][^\s,.;]*\s+){0,2}[A-ZÄÖÜa-zäöüß-]*(?:gesetz(?:es)?|ordnung|richtlinie|vertrag(?:e?s)?|übereinkommens?|abkommens?|charta)\b/i.test(r) && /^\S+\s+[A-ZÄÖÜ]/.test(r)) return true;
    return /^in\s+(?:der|seiner|ihrer)\s+(?:am|bis|vor)\b[^;]{0,60}?\bgeltenden Fassung\b/.test(r); // frühere Fassung: der heutige Text wäre irreführend
  }
  // Nach dem Aufbau einer Norm: Verweise ohne Ziel wieder zu Text machen. Lieber kein Verweis als ein falscher.
  // Welches Gesetz ist bei einer mehrdeutigen Kette gemeint? Zwei Indizien (geprüft an 77 Ketten aus 172 Gesetzen):
  // 1. Den zitierten Absatz/Satz gibt es nur in einem der beiden Gesetze. 2. Der Satz passt inhaltlich deutlich besser zur fremden Norm.
  // Sonst bleibt es bei der Zuordnung nach dem Wortlaut.
  const COMMON = new Set('absatz acht anzuwend artikel bestimm buchstab dies dritt durch ein elft entgeg entsprech erst fäll fünft gelt gesetz hab halbsatz hatt ihr jeweil kein könn neunt nicht numm nummer paragraph sechst sein siebt sinn soweit sowi sätz unt verbind viert vorschrif war werd wurd zehnt zweit zwölft ablauf absatz abschlus abschnitt absätz abweichen all allgemein ander anforder angab angemesse anlag anordn anspruch ansprüch anteil antrag antragste anwend arbeit arbeitneh artikel aufenthal aufgab aufheb aufsichts ausgeschl ausnahm ausschlie ausüb beantragt beauftrag bedarf begin begründ begründet behörd bekannt berechtig bereit beruf berücksic beschlus beschränk beschwerd beschäfti besonder besteh besteht bestimm bestimmt beteilig beteiligt betrag betrieb betroffen beträgt bezeichne bezug bleib bleibt buch buchstab bundesans bundesmin bundesrat bürgerlic dabei dadurch darauf dat dau den der dess deutsch dezemb dies dritt durchführ durchgefü dürf eigen eingetrag einricht einschlie eintrag einzeln elektroni enthalt entscheid entsprech erbracht erbring erfolg erfolgt erforderl erfüll erfüllt ergibt erhalt erheb erheblich erklär erlass ermittl ermächtig erst erstatt erteil erteilt erwerb europäisc fall fass festgeste feststell find findet folgend forder frist führ geeignet geg gegenstan gegenüb geltend gemacht gemeinsam gemeinsch gemäs genannt genehmig gericht geschäfts gesellsch gesetzbuc gesetzlic gestellt gesundhei gewährlei gewährt geändert gleich grund grundlag grundstüc gründ hab handelt ihn ihr informati inhalt inland innerhalb insbesond insolvenz insoweit interess jahr januar jed jedoch jeweilig kein kost leist leistungs letzt liegt mach massgab massnahm mehrer mindesten mitglied mitglieds mitteil mittel mitzuteil monat möglich müss neu notwendig nutz näher perso person persönlic pflicht prozent prüf rahm recht rechtlich rechtsver regel richt richtlini sach satz schriftli sech sein selbst sicher sicherhei sofer solch soll sonstig sozial spätesten steh steht stell sätz tatsach tatsächli technisch teil teilweis tritt träg tätigkeit umfang umständ unberührt unio unmittelb unterlag unterlieg unternehm unterrich unverzügl verbrauch vereinbar verfahr verfahren verfüg vergleich verhandl verhältni verlang vermögens verordn verpflich versicher vertrag vertret verwaltun verwend veröffent vollstrec vollständ vorausset vorlieg vorschrif weg weggefall weis weiter welch wesentlic wirk wirksam wirtschaf woch word wurd während würd zahl zeitpunkt zeitraum zugrund zulässig zusammenh zustimm zuständig zusätzlic zweck zwisch änder öffentlic übermitte übermittl übersteig übertrag übrig'.split(' '));
  const stems = t => new Set((t.match(/[A-Za-zÄÖÜäöüß]{5,}/g) || []).filter(w => !/(?:gesetz|ordnung|buch)(?:e?s|e)?$/i.test(w)).map(w => w.toLowerCase().replace(/ß/g, 'ss').replace(/(ungen|ung|es|en|er|em|e|s|n)$/, '').slice(0, 9)).filter(w => !COMMON.has(w)));
  async function settle(as) {
    const toOwn = !!as[0]._own, cited = /Abs|Satz|Sätze|N[ru]/;
    if (toOwn && !as.some(a => cited.test(a.textContent))) return; // hier zählt nur das erste Indiz
    const ctx = stems(as[0]._grp.t);
    let own = 0, alien = 0, A = 0, B = 0;
    for (const a of as) {
      if (!toOwn && a.getAttribute('href') === a._cand) { alien++; continue; } // im eigenen Gesetz nicht vorhanden: spricht auch beim Rest der Kette für das fremde
      const o = await normData(toOwn ? a._own : a.getAttribute('href')), f = await normData(toOwn ? a.getAttribute('href') : a._cand);
      if (!f || !f.abs.length || (toOwn && !o)) return;
      if (!o || !o.abs.length || /^\(?(?:weggefallen|aufgehoben)/.test(o.abs[0])) { if (toOwn) return; alien++; continue; }
      if (cited.test(a.textContent)) {
        const x = refTargets(a, artOf(o)).length, y = refTargets(a, artOf(f)).length;
        if (x && !y) own++; else if (y && !x) alien++;
      }
      if (a.dataset.cabs != null) continue; // Zusatz zum Verweis davor
      const score = d => { const T = stems(d.N.tit), X = stems(d.abs.join(' ')); return [...ctx].reduce((n, w) => n + (T.has(w) ? 2.5 : X.has(w) ? 1 : 0), 0); };
      A += score(o); B += score(f);
    }
    if (toOwn) { if (own && !alien) as.forEach(a => a.setAttribute('href', a._own)); return; }
    if (as[0]._grp.base && parseInt(as[as.length - 1]._cand.split('__').pop(), 10) === as[0]._grp.base) B += 2; // "§ 93 Absatz 7 in Verbindung mit § 93b der Abgabenordnung"
    if (!own && (alien || (B >= 1 && B >= 2 * A))) as.forEach(a => a.setAttribute('href', a._cand));
  }
  function tidyRefs(root, slug) {
    root.querySelectorAll('.gx-iref').forEach(r => { if (!irefTargets(r).length) r.replaceWith(...r.childNodes); });
    tidyAnl(root);
    const all = [...root.querySelectorAll('a.gx-ref:not(.gx-sref):not(.gx-def):not(.gx-aref)')], shared = all.filter(a => a._own);
    const own = all.filter(a => new RegExp('^/' + slug + '/(?:__|art_[^_]+__)').test(a.getAttribute('href')));
    if (!own.length && !shared.length) return;
    loadToc(slug).then(async d => {
      const files = new Set(d.filter(x => x.f).map(x => x.f));
      if (!files.size) return;
      const ranges = [...files].map(f => f.match(/^___(\d+)([a-z]*)_(?:bis|und)_(\d+)([a-z]*)\.html$/)).filter(Boolean);
      const val = (n, l) => n * 1000 + [...l].reduce((x, c) => x * 27 + c.charCodeAt(0) - 96, 0);
      for (const a of own) {
        const f = a.getAttribute('href').split('/').pop();
        if (files.has(f)) continue;
        const m = f.match(/^__(\d+)([a-z]*)\.html$/);
        const v = m && val(+m[1], m[2]), g = m && ranges.find(x => v >= val(+x[1], x[2]) && v <= val(+x[3], x[4]));
        if (g) { a.setAttribute('href', '/' + slug + '/' + g[0]); continue; }
        const alt = a._alt && a._alt.split('/');
        if (alt && (await loadToc(alt[1]).catch(() => [])).some(x => x.f === alt[2])) a.setAttribute('href', a._alt);
        else a.replaceWith(...a.childNodes);
      }
      // "§ 397 Absatz 3 und der §§ 185 und 187 des Gerichtsverfassungsgesetzes": § 397 gibt es dort nicht, wohl aber im eigenen Gesetz
      for (const a of shared) {
        const f = a._own.split('/').pop();
        if (files.has(f) && (await known404(a.getAttribute('href')))) { a.setAttribute('href', a._own); a._own = null; }
      }
      const groups = new Map();
      for (const a of all) if (a._grp && a.parentNode && (a._own ? files.has(a._own.split('/').pop()) : a._cand)) { if (!groups.has(a._grp)) groups.set(a._grp, []); groups.get(a._grp).push(a); }
      for (const g of groups.values()) await settle(g);
    }).catch(() => { /* Links bleiben */ });
  }
  // Verweise auf Artikel desselben Gesetzes gegen das Verzeichnis prüfen: "Artikel 57" → "Art 57 und 58"; unbekannte Artikel bleiben Text
  function checkArts(slug, links) {
    loadToc(slug).then(d => {
      const files = d.filter(x => x.f).map(x => x.f);
      for (const a of links) {
        const num = a.getAttribute('href').match(/art_([^_.]+)\.html$/)[1];
        if (files.includes('art_' + num + '.html') || files.some(f => f.startsWith('art_' + num + '__'))) continue;
        const range = files.find(f => { const m = f.match(/^art_(\d+)_(?:bis|und)_(\d+)\.html$/); return m && parseInt(num, 10) >= +m[1] && parseInt(num, 10) <= +m[2]; });
        if (range) a.setAttribute('href', '/' + slug + '/' + range); else a.replaceWith(a.textContent);
      }
    }).catch(() => { /* Links bleiben */ });
  }
  // Welches Gesetz meint der Gliederungsverweis? null = keins, das wir kennen (Anlage, Richtlinie …)
  function srefLaw(rest, ctx) {
    const mm = rest.match(/^\s+(?:(des|der|dieses|dieser)\s+)?([A-Za-zÄÖÜäöüß-]+)/);
    if (!mm) return ctx.slug;
    if (otherAct(rest, ctx.slug)) return null;
    if (mm[1] && /^dies/.test(mm[1])) return ctx.slug;
    if (LAWS[mm[2]]) return LAWS[mm[2]];
    const r2 = rest.replace(/^\s+(?:des|der)\s+/, '');
    const hit = mm[1] && LONG.find(([r]) => r.test(r2));
    if (hit) return hit[1];
    const ts = mm[1] && titleSlug(r2);
    if (ts) return ts;
    if (/^[A-ZÄÖÜ]/.test(mm[2]) && /(gesetz|gesetzes|ordnung|buch|buchs|buches|buche|verordnung|richtlinie|vertrag|vertrags|übereinkommens?|abkommens?|satzung|anlage|anhang)$/i.test(mm[2])) return null;
    if (/^[A-ZÄÖÜ][A-Za-zäöü]*[A-Z]/.test(mm[2])) return abbrSlug(mm[2]); // TKG …
    return ctx.slug;
  }
  // Einheit im Inhaltsverzeichnis suchen; bei mehreren Treffern die, die der aktuellen Norm am nächsten liegt
  async function resolveSref(slug, levels, curFile) {
    const d = await loadToc(slug);
    const paths = [], stack = [];
    let cur = null;
    d.forEach((it, idx) => {
      if (it.h != null) {
        const k = kindOf(it.h);
        if (it.top) stack.length = 0;
        const i = stack.findIndex(s => s.k === k || s.k.toLowerCase() === 'unter' + k.toLowerCase());
        if (i >= 0) stack.length = i;
        const num = numOf(it.h);
        stack.push({ k, num, idx, rom: /\b[IVXLC]+\b/.test(it.h) });
        paths.push({ idx, p: stack.slice() });
      } else if (curFile && it.f === curFile) cur = stack.slice();
    });
    const n = levels.length;
    let best = null, bestSc = -1;
    for (const x of paths) {
      // gemeinte Einheit = letztes Glied des Pfads; alle genannten Ebenen müssen im Pfad vorkommen (Reihenfolge egal: "Zweiter Abschnitt des Ersten Buches")
      const eq = (s, l) => s.k === l.k && s.num === l.num && (!l.rom || s.rom);
      const last = x.p[x.p.length - 1];
      if (!levels.some(l => eq(last, l)) || !levels.every(l => x.p.some(s => eq(s, l)))) continue;
      let sc = 0;
      if (cur) while (sc < x.p.length - 1 && sc < cur.length && cur[sc].idx === x.p[sc].idx) sc++;
      if (sc > bestSc) { best = x; bestSc = sc; }
    }
    if (!best) return null;
    const pi = paths.indexOf(best);
    let endIdx = d.length;
    for (let j = pi + 1; j < paths.length; j++) if (paths[j].p.length <= best.p.length) { endIdx = paths[j].idx; break; }
    const items = d.slice(best.idx + 1, endIdx).filter(x => x.f);
    if (!items.length) return null;
    const h = d[best.idx];
    return { url: '/' + slug + '/' + items[0].f, t: best.p.map(s => d[s.idx].h).join(' · ') + (h.n ? ' – ' + h.n : ''), items: items.map(x => x.x) };
  }
  function internalRefs0(text, ctx, after) {
    const f = document.createDocumentFragment();
    if (!text) return f;
    let last = 0, m, carry = '';
    IREF.lastIndex = 0;
    while ((m = IREF.exec(text))) {
      // "Absatz 1 des § 5" oder "Satz 1 der Verordnung" zeigt woanders hin
      const rest = text.slice(m.index + m[0].length) + (after || '');
      if (foreignAfter(rest)) continue;
      // "Nummer 1.3.4" und "Anlage 2 Abschnitt 1 Nummer 3" zählen in einer Anlage
      if (/^\.\d/.test(rest) || /(?:Anlagen?|Anhangs?|Regelung|Tabelle)(?:\s+(?!und|oder|nach)[0-9A-Z]+[a-z]?)?(?:\s+(?:Abschnitt|Unterabschnitt|Teil|Kapitel|Buchstabe|Nummer|Nr\.)\s+[^\s,;]+)*\s+$/.test(text.slice(0, m.index))) continue;
      const abs = spec(m[1]), satz = spec(m[2] || m[5]), nr = spec(m[3] || m[6] || m[8]), lit = spec(m[4] || m[7] || m[9] || m[10]);
      // "Absatz 4a Satz 3 sowie Satz 5": der Absatz gilt in der Aufzählung weiter
      const gap = text.slice(last, m.index);
      if (abs) carry = /[,-]/.test(abs) ? '' : abs;
      else if (!(last && carry && /^\s*(?:,|,?\s*(?:und|oder|sowie)|zur)\s*$/.test(gap))) carry = '';
      f.append(gap);
      f.append(el('span', { class: 'gx-iref', 'data-iabs': abs || carry, 'data-isatz': satz, 'data-inr': nr, 'data-ilit': lit, 'data-cabs': ctx.abs || '', 'data-ins': spec(m.groups.ns), 'data-ihs': hsNums(m.groups.hs || m.groups.own), text: m[0] }));
      last = m.index + m[0].length;
    }
    f.append(text.slice(last));
    return f;
  }

  // Auswahl nach Liste/Bereich; ein Bereich umfasst alles dazwischen, auch "3a" bei "3 bis 7"
  function pick(els, key, sp) {
    const out = [];
    for (const item of sp.split(',')) {
      if (item.includes('-')) {
        const [a, b] = item.split('-');
        const ia = els.findIndex(e => e.dataset[key] === a), ib = els.findIndex(e => e.dataset[key] === b);
        if (ia >= 0 && ib >= ia) { out.push(...els.slice(ia, ib + 1)); continue; }
        const x = parseInt(a, 10), y = parseInt(b, 10);
        out.push(...els.filter(e => { const n = parseInt(e.dataset[key], 10); return n >= x && n <= y; }));
      } else out.push(...els.filter(e => e.dataset[key] === item));
    }
    return [...new Set(out)];
  }

  // Beim Darüberfahren die gemeinte Stelle derselben Norm einfärben
  // Ein Absatz kann mehrere Aufzählungen haben (§ 9 Abs. 4a EStG: nach Satz 3 und nach Satz 8). "Satz 3 Nummer 1" meint die von Satz 3;
  // ohne Satzangabe zählt die Aufzählung, in der der Verweis steht, sonst die nächste davor, sonst die erste passende.
  function nrTargets(absEl, ref, isLit) {
    // Unterpunkte können dieselben Zahlen tragen wie die Nummern des Absatzes (§ 6 Abs. 1 EStG): gemeint ist die oberste Ebene,
    // außer der Verweis steht ohne Absatz- und Satzangabe selbst in einer solchen Unterliste
    const find = root => {
      const dds = [...root.querySelectorAll('dd[data-nr]')].filter(x => !isLit(x));
      if (!ref.dataset.iabs && !ref.dataset.isatz && root.contains(ref)) {
        for (let d = ref.closest('dd'); d; d = d.parentElement.closest('dd')) {
          const own = pick(dds.filter(x => x.parentElement === d.parentElement), 'nr', ref.dataset.inr);
          if (own.length) return own;
        }
      }
      const top = pick(dds.filter(x => !x.parentElement.closest('dd')), 'nr', ref.dataset.inr);
      return top.length ? top : pick(dds, 'nr', ref.dataset.inr);
    };
    const lists = [...absEl.children].filter(x => x.tagName === 'DL').map(dl => {
      let p = dl.previousElementSibling;
      while (p && !p.classList.contains('gx-sen')) p = p.previousElementSibling;
      return { dl, satz: p ? p.dataset.satz : '1', hit: find(dl) };
    });
    if (lists.length < 2) return find(absEl);
    if (ref.dataset.isatz) {
      const own = pick(lists.map(l => ({ dataset: { satz: l.satz }, l })), 'satz', ref.dataset.isatz).flatMap(x => x.l.hit);
      if (own.length) return own;
    }
    const max = Math.max(...lists.map(l => l.hit.length));
    const good = lists.filter(l => l.hit.length && l.hit.length === max);
    if (!good.length) return [];
    if (absEl.contains(ref)) {
      const inside = good.find(l => l.dl.contains(ref));
      if (inside) return inside.hit;
      const before = good.filter(l => l.dl.compareDocumentPosition(ref) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (before.length) return before[before.length - 1].hit;
    }
    return good[0].hit;
  }

  // Halbsätze: Teile eines Satzes (oder einer Nummer) zwischen Strichpunkten außerhalb von Klammern. Sie werden erst markiert, wenn ein Verweis sie braucht.
  const HALVES = new WeakMap();
  function halves(unit) {
    if (HALVES.has(unit[0])) return HALVES.get(unit[0]);
    const parts = [[]];
    let depth = 0, span = null;
    const put = n => { if (!span) { span = el('span', { class: 'gx-hs' }); n.before(span); parts[parts.length - 1].push(span); } span.append(n); };
    const next = () => { span = null; parts.push([]); };
    const walk = node => {
      span = null;
      for (const n of [...node.childNodes]) {
        if (n.nodeType === 3) {
          let rest = n;
          for (let i = 0; i < rest.data.length; i++) {
            const c = rest.data[i];
            if (c === '(') depth++; else if (c === ')') depth = Math.max(0, depth - 1);
            else if (c === ';' && !depth) {
              const tail = rest.splitText(i + 1);
              put(rest); next();
              const ws = tail.data.match(/^\s*/)[0].length;
              rest = ws ? tail.splitText(ws) : tail;
              i = -1;
            }
          }
          if (rest.data.trim() || span) put(rest);
        } else if (n.nodeType !== 1) continue;
        else if (/^(DL|TABLE|PRE)$/.test(n.tagName)) { parts[parts.length - 1].push(n); span = null; if (/;\s*$/.test(n.textContent)) next(); }
        else if (/^(DIV|P)$/.test(n.tagName) || n.matches('.gx-isen')) { walk(n); span = null; }
        else put(n);
      }
      span = null;
    };
    unit.forEach(x => { if (x.tagName === 'DL') { parts[parts.length - 1].push(x); if (/;\s*$/.test(x.textContent)) next(); } else walk(x); });
    const res = parts.filter(p => !/^\s*(?:und|oder|sowie|,)?\s*$/.test(p.map(x => x.textContent).join('')));
    HALVES.set(unit[0], res);
    return res;
  }
  // Satz mit allen seinen Teilen: Text vor und nach einer Aufzählung und die Aufzählung selbst
  function satzUnit(sen) {
    const kids = [...sen.parentElement.children], same = kids.filter(x => x.classList.contains('gx-sen') && x.dataset.satz === sen.dataset.satz);
    const a = kids.indexOf(same[0]);
    let b = kids.indexOf(same[same.length - 1]);
    if (!/[.!?]\s*$/.test(kids[b].textContent)) while (kids[b + 1] && kids[b + 1].tagName === 'DL') b++;
    return kids.slice(a, b + 1).filter(x => x.tagName === 'DL' || x.classList.contains('gx-sen'));
  }
  // Ganze Stellen auf den genannten Halbsatz eingrenzen; er gehört zur letzten Angabe ("Absatz 4 und 5 zweiter Halbsatz").
  // Lässt er sich nicht eindeutig bestimmen, bleibt die ganze Stelle.
  function cutHalf(els, hs) {
    if (!hs || !els.length) return els;
    let x = els[els.length - 1], unit;
    if (x.tagName === 'DL') { while (x && !x.classList.contains('gx-sen')) x = x.previousElementSibling; if (!x) return els; }
    if (x.classList.contains('gx-abs')) {
      const sens = [...x.children].filter(k => k.classList.contains('gx-sen'));
      if (!sens.length || sens.some(k => k.dataset.satz !== sens[0].dataset.satz)) return els;
      unit = satzUnit(sens[0]);
    } else if (x.classList.contains('gx-sen')) unit = satzUnit(x);
    else {
      if (x.tagName === 'DD' && [...x.querySelectorAll('.gx-isen')].filter(k => k.closest('dd') === x).length > 1) return els;
      unit = [x];
    }
    const h = halves(unit);
    const ix = hs.split(',').map(n => n === 'z' ? h.length - 1 : n - 1);
    if (h.length < 2 || ix.some(i => !h[i])) return els;
    const drop = new Set([x, ...unit]);
    return [...els.filter(k => !drop.has(k)), ...ix.flatMap(i => h[i])];
  }

  function irefTargets(ref, art) {
    if (ref._aref) return anlTargets(ref._aref, art || ref.closest('.gx-art'), ref);
    if (!art && ref.closest('.gx-ent')) { // in Kostenverzeichnissen zählt "Absatz 2" oder "Nummer 1" im Eintrag
      const ent = ref.closest('.gx-ent'), l = irefTargets(ref, ent), n = ref.dataset.inr;
      if (l.length || !n || ref.dataset.iabs || ref.dataset.isatz) return l;
      const dds = [...ent.querySelectorAll('dd[data-nr]')].filter(x => !x.closest('.gx-an') && !x.parentElement.closest('dd'));
      if (dds.length) return pick(dds, 'nr', n);
      return [...ent.querySelectorAll('.gx-ft:not(.gx-an) .gx-abs')].filter(x => n.split(',').some(k => new RegExp('^\s*' + k + '\.\s').test(x.textContent)));
    }
    const hs = ref.dataset.ihs, many = ref.dataset.iabs || '';
    // "Absatz 2, 3 und 6 Satz 2": Satz 2 gehört nur zu Absatz 6, die übrigen sind ganz gemeint
    if (/[,-]/.test(many) && (hs || ref.dataset.isatz || ref.dataset.inr || ref.dataset.ilit)) {
      const box = art || ref.closest('.gx-art'), last = many.split(/[,-]/).pop();
      const els = box ? pick([...box.querySelectorAll('.gx-abs')], 'abs', many) : [];
      if (!els.some(e => e.dataset.abs === last)) return els;
      ref.dataset.iabs = last;
      try { return [...els.filter(e => e.dataset.abs !== last), ...irefTargets(ref, art)]; } finally { ref.dataset.iabs = many; }
    }
    if (hs && !ref.dataset.iabs && !ref.dataset.isatz && !ref.dataset.inr && !ref.dataset.ilit) { // "im ersten Halbsatz" desselben Satzes
      const own = ref.closest('.gx-isen') || ref.closest('dd') || ref.closest('.gx-sen');
      if (!own) return [];
      const t = cutHalf([own], hs);
      return t.length === 1 && t[0] === own ? [] : t;
    }
    let t = unitTargets(ref, art);
    // "Nummer 4 Satz 2": Satz innerhalb der Nummer, soweit dort gezählt wird
    if (ref.dataset.ins) t = t.flatMap(dd => { const x = dd.tagName === 'DD' ? pick([...dd.querySelectorAll('.gx-isen')].filter(k => k.closest('dd') === dd), 'satz', ref.dataset.ins) : []; return x.length ? x : [dd]; });
    return cutHalf(t, hs);
  }
  // Anlagen zählen Absätze und Nummern oft in jedem Unterabschnitt neu ("1.6", "1.7"): nur die Blöcke, in denen der Verweis steht
  const anlTitle = b => b.matches('.gx-ah') || (!b.dataset.abs && /^\s*\d+(?:\.\d+)+(?=[\sA-ZÄÖÜ])/.test(b.textContent));
  function anlScope(at, art) {
    const bl = [...art.querySelectorAll('.gx-abs, .gx-ah')];
    let i = bl.length - 1;
    while (i > 0 && bl[i] !== at && !bl[i].contains(at) && !(bl[i].compareDocumentPosition(at) & 4)) i--;
    // zurück bis zur Überschrift oder zu der Stelle, an der die Zählung neu beginnt; vorwärts ebenso
    const up = (x, y) => parseInt(x, 10) < parseInt(y, 10) || (parseInt(x, 10) === parseInt(y, 10) && x < y);
    let lo = bl[i] && bl[i].dataset.abs, hi = lo, a = i, z = i + 1;
    while (a > 0 && !anlTitle(bl[a])) {
      const n = bl[a - 1].dataset.abs;
      if (bl[a - 1].matches('.gx-ah') || (n && lo && !up(n, lo)) || (!n && lo === '1' && !anlTitle(bl[a - 1]))) break;
      if (n) lo = n;
      a--;
    }
    for (; z < bl.length && !anlTitle(bl[z]); z++) { const n = bl[z].dataset.abs; if (n && hi && !up(hi, n)) break; if (n) hi = n; }
    return bl.slice(a, z).filter(b => b.matches('.gx-abs'));
  }
  function unitTargets(ref, art) {
    art = art || ref.closest('.gx-art');
    if (!art) return [];
    if (!isAnl(art.dataset.file) || !art.contains(ref) || ref.closest('.gx-ent')) return unitsIn(ref, art, [...art.querySelectorAll('.gx-abs')]);
    // "Nummer 3" als Gliederung des Anhangs; steht davor im selben Absatz eine Aufzählung mit dieser Nummer, ist sie gemeint
    if (ref.dataset.inr && !ref.dataset.iabs && !ref.dataset.isatz) {
      const heads = pick([...art.querySelectorAll('.gx-ah[data-nr]')], 'nr', ref.dataset.inr), own = ref.closest('.gx-abs');
      const list = own && [...own.querySelectorAll('dd[data-nr]')].some(d => d.dataset.nr === ref.dataset.inr.split(/[,-]/)[0] && (d.compareDocumentPosition(ref) & 4) && !d.contains(ref));
      if (heads.length && !list) return heads;
    }
    // "Nummer 5.3 Absatz 7", "Absatz 7 der Nummer 5.3": der Absatz steht dort
    let at = ref;
    if (ref.dataset.iabs) {
      const p = ref.previousSibling, n = ref.nextSibling;
      const by = p && p.nodeType === 3 && /^\s+$/.test(p.data) ? p.previousSibling : n && n.nodeType === 3 && /^\s+der\s+$/.test(n.data) ? n.nextSibling : null;
      if (by && by.nodeType === 1 && by.matches('.gx-iref') && (by._aref || by.dataset.inr)) { const t = irefTargets(by)[0]; if (t) at = t.closest('.gx-abs, .gx-ah') || t; }
    }
    const D = ref.dataset, l = unitsIn(ref, art, anlScope(at, art));
    const one = !D.isatz && !/[,-]/.test(D.ilit || D.inr || D.iabs || ''); // eine einzelne Angabe mit mehreren Treffern ist nicht zuzuordnen
    if (l.length) return one && l.length > 1 ? [] : l;
    if (D.iabs) return [];
    const all = unitsIn(ref, art, [...art.querySelectorAll('.gx-abs')]);
    return all.length === 1 ? all : [];
  }
  function unitsIn(ref, art, all) {
    let absEls = ref.dataset.iabs ? pick(all, 'abs', ref.dataset.iabs) : all.filter(e => (e.dataset.abs || '') === (ref.dataset.cabs || ''));
    // Norm ohne Absatzzählung: "Satz 2" meint den einzigen Absatz
    if (!absEls.length && !ref.dataset.iabs) absEls = all.slice(0, 1);
    // Nummern gehören zur Aufzählung des Absatzes; die Satzangabe davor ("Satz 2 Nr. 1") dient nur der Orientierung
    // Buchstaben = Unterliste einer Nummer; ohne Nummer die Liste, in der der Verweis selbst steht
    const lits = (dds, sp) => dds.flatMap(e => pick([...e.querySelectorAll('dd[data-nr]')].filter(x => x.parentElement.closest('dd') === e), 'nr', sp));
    const isLit = e => /^[a-z]+$/.test(e.dataset.nr || '');
    if (ref.dataset.inr) {
      const nrs = absEls.flatMap(e => nrTargets(e, ref, isLit));
      return ref.dataset.ilit ? lits(nrs, ref.dataset.ilit) : nrs;
    }
    if (ref.dataset.ilit) {
      let host = ref.closest('dd');
      if (host && isLit(host)) host = host.parentElement.closest('dd');
      if (host) return lits([host], ref.dataset.ilit);
      return absEls.flatMap(e => pick([...e.querySelectorAll('dd[data-nr]')].filter(isLit), 'nr', ref.dataset.ilit));
    }
    // "Satz 2" in einer Nummer mit eigener Satzzählung (EStG)
    if (ref.dataset.isatz && !ref.dataset.iabs) {
      let dd = ref.closest('dd');
      while (dd && !dd.querySelector('.gx-isen')) dd = dd.parentElement.closest('dd');
      const own = dd ? pick([...dd.querySelectorAll('.gx-isen')].filter(x => x.closest('dd') === dd), 'satz', ref.dataset.isatz) : [];
      if (own.length && (own.length > 1 || !own[0].contains(ref))) return own;
    }
    if (ref.dataset.isatz) return absEls.flatMap(e => pick([...e.querySelectorAll('.gx-sen')], 'satz', ref.dataset.isatz)).flatMap(sen => {
      // Satz, der in eine Aufzählung mündet ("…, so ermäßigt sich 1. … 2. …"): die Aufzählung gehört dazu
      const out = [sen];
      if (/[.!?]\s*$/.test(sen.textContent)) return out;
      for (let nx = sen.nextElementSibling; nx && nx.tagName === 'DL'; nx = nx.nextElementSibling) out.push(nx);
      return out;
    });
    return absEls;
  }



  // Im amtlichen Text fehlt vereinzelt das Leerzeichen zwischen zwei Sätzen ("verlangen kann.Für Forderungen", § 1 Abs. 2 PfandBG).
  // Eng gefasst, damit "e.V.", "z.B." oder "NRW.Bank" unberührt bleiben.
  const SENT_GAP = /([a-zäöüß]{3}\)?[.!?])(?=[A-ZÄÖÜ][a-zäöüß]{2})/g;
  function sentGaps(t) { return t.replace(SENT_GAP, '$1 '); }

  // Stelle kurz hervorheben; ein neuer Sprung löst den alten ab
  let flashT = null, flashed = [];
  function flash(els) {
    clearTimeout(flashT); flashed.forEach(x => x.classList.remove('gx-flash'));
    flashed = els;
    els.forEach(x => { void x.offsetWidth; x.classList.add('gx-flash'); });
    flashT = setTimeout(() => els.forEach(x => x.classList.remove('gx-flash')), 3200);
  }

  // Rückpfeil neben die Norm setzen; ist der Rand schmal, rückt er näher heran
  function placeBack(back, art, top) {
    const main = art.closest('.gx-main');
    back.style.top = top + 'px';
    if (main) back.style.left = Math.max(-36, main.getBoundingClientRect().left + 6 - art.getBoundingClientRect().left) + 'px';
    art.append(back);
  }

  // Verweis auf eine Stelle einer anderen Norm ("326 Abs. 5 Satz 1"): die gemeinten Elemente in deren Text
  function refTargets(a, art) {
    if (a._aref) return anlTargets(a._aref, art);
    if (a._def) {
      const abs = [...art.querySelectorAll('.gx-abs')].find(e => !a._def.abs || e.dataset.abs === a._def.abs);
      if (!abs) return [];
      const inn = [...abs.querySelectorAll('.gx-sen, dd')].filter(x => x.textContent.includes(a._def.term)); // innerste Stelle mit der Definition
      const par = inn.filter(x => x.textContent.replace(/\s+/g, ' ').match(/\([^()]*\)/g) && x.textContent.replace(/\s+/g, ' ').match(/\([^()]*\)/g).some(k => k.includes(a._def.term)));
      return [par[par.length - 1] || abs];
    }
    if (a.classList.contains('gx-sref')) return [];
    const rest = a.textContent.replace(/\s+/g, ' ').replace(/^\s*\d+[a-z]{0,2}\s*/, '').replace(/\bNrn?\./g, 'Nummer').replace(/\bS\.\s?(?=\d)/g, 'Satz ').replace(HSTART, 'Satz 1 $&');
    if (!rest) return [];
    return [...new Set([...internalRefs0(rest, { abs: a.dataset.cabs || '' }).querySelectorAll('.gx-iref')].flatMap(r => irefTargets(r, art)))];
  }

  // § und Nummer nie trennen
  function nbsp(t) { return sentGaps(t).replace(/(§§?|Art\.|Artikeln|Artikels|Artikel)\s+(?=\d)/g, '$1\u00a0'); }

  // ---------- Sätze trennen ----------
  function splitSentences(text) {
    const out = [];
    let begin = 0;
    const re = /[.!?]\s+(?=[A-ZÄÖÜ„"§])/g;
    let m;
    while ((m = re.exec(text))) {
      const before = text.slice(begin, m.index);
      const w = (before.match(/(\S+)$/) || ['', ''])[1];
      const bare = w.replace(/^[(„"‚]+/, '').toLowerCase();
      const nextWord = (text.slice(m.index + m[0].length).match(/^\S+/) || [''])[0];
      if (/^\d+$/.test(bare) && MONTHS.test(nextWord)) continue; // 25. Mai, 1. Januar
      if (/^\d{1,3}$/.test(bare) && ORD_NOUN.test(nextWord) && !/(?:§§?|Abs\.|Absatz|Nr\.|Nummer|Satz|Artikel|Sätze|bis|und|oder|,)\s+$/.test(before.slice(0, before.length - w.length))) continue; // "ihr 48. Lebensjahr"
      if (/^\d{1,3}$/.test(bare) && ORD_BEFORE.test(before.slice(0, before.length - w.length))) continue;
      if (/^[a-zäöü]$/.test(bare)) continue;      // z. B., i. V. m.
      if (ABBR.has(bare)) continue;
      out.push(text.slice(begin, m.index + 1));
      begin = m.index + m[0].length;
    }
    out.push(text.slice(begin));
    return out.filter(s => s.trim());
  }

  // Amtliche Satzziffern (EStG, KStG: <sup class="Rec">1</sup>) gehen der eigenen Zählung vor.
  // recText ersetzt sie durch unsichtbare Marken, damit die Ziffer nicht am ersten Wort klebt ("1Knüpfen").
  const REC = /\uE000(\d+)\uE001/;
  function recText(node, mark) {
    if (!node.querySelector('sup.Rec')) return node.textContent;
    const c = node.cloneNode(true);
    c.querySelectorAll('sup.Rec').forEach(x => x.replaceWith(mark ? '\uE000' + x.textContent.trim() + '\uE001' : ' '));
    return c.textContent;
  }

  // "2. aus dem Betäubungsmittelgesetz: a) Straftaten nach § 29 …": Gesetz aus der Überschrift der Nummer
  function headLaw(node, stop) {
    for (let dl = node.parentElement && node.parentElement.closest('dl'); dl && stop.contains(dl); dl = dl.parentElement.closest('dl')) {
      const t = (dl.previousSibling ? dl.previousSibling.textContent : '').replace(/\s+/g, ' ').trim();
      const m = t.match(/^aus (?:dem|der) ([A-ZÄÖÜ].{3,80}?):$/);
      if (!m) continue;
      const hit = LONG.find(([r]) => r.test(m[1]));
      return (hit && hit[1]) || LAWS[m[1]] || titleSlug(m[1]);
    }
    return null;
  }
  function renderAbsatz(src, ctx) {
    ctx = ctx || CTX;
    const official = !!src.querySelector('sup.Rec');
    const p = el('div', { class: 'gx-abs' });
    const complex = src.querySelector('dl, table, img, pre');
    let text = nbsp(recText(src, true).replace(/\s+/g, ' ').trim());
    if (!complex) {
      // Textnachweise wie "(+++ § 575a Abs. 1: Zur Anwendung vgl. … +++)" dezent setzen
      if (/^\(\+\+\+/.test(text)) { p.classList.add('gx-tn'); p.append(linkify(text, ctx)); return p; }
      let num = null;
      const mm = text.match(/^\((\d+[a-z]?)\)\s*/);
      if (mm) { num = mm[0].trim(); text = text.slice(mm[0].length); }
      p.dataset.abs = num ? num.slice(1, -1) : '';
      const c2 = Object.assign({}, ctx, { abs: p.dataset.abs });
      if (num) p.append(el('span', { class: 'gx-num', text: num + ' ' }));
      const nums = [];
      let sents;
      if (official) {
        const bits = text.split(REC); // [davor, Ziffer, Satz, Ziffer, Satz …]
        sents = bits[0].trim() ? [bits[0].trim()] : [];
        if (sents.length) nums.push('');
        for (let i = 1; i < bits.length; i += 2) { nums.push(bits[i]); sents.push(bits[i + 1].trim()); }
      } else sents = splitSentences(text);
      sents.forEach((s, i) => {
        const no = official ? nums[i] : String(i + 1);
        const sp = el('span', { class: 'gx-sen', 'data-satz': no || '1' });
        if (no && sents.length > 1) sp.append(el('sup', { class: 'gx-s', text: no }));
        sp.append(linkify(s, c2));
        p.append(sp);
        if (i < sents.length - 1) p.append(' ');
      });
      return p;
    }
    // Komplexe Absätze (Aufzählungen, Tabellen): Struktur behalten, verlinken,
    // Satzzahlen im Einleitungs- und Schlusstext setzen
    const clone = src.cloneNode(true);
    clone.querySelectorAll('sup a.FnR').forEach(n => n.closest('sup').remove());
    const am = text.match(/^\((\d+[a-z]?)\)/);
    clone.dataset.abs = am ? am[1] : '';
    const c2 = Object.assign({}, ctx, { abs: clone.dataset.abs });
    // Nummern der Aufzählung als Anker ("Nummer 2")
    clone.querySelectorAll('dt').forEach(dt => {
      const dd = dt.nextElementSibling;
      if (dd && dd.tagName === 'DD') dd.dataset.nr = dt.textContent.trim().replace(/[.)]$/, '');
    });
    const recOf = new Map(); // Textknoten → amtliche Satzziffer
    if (official) {
      clone.querySelectorAll('sup.Rec').forEach(x => {
        const no = x.textContent.trim();
        if (x.parentNode === clone) {
          const nx = x.nextSibling;
          if (nx && nx.nodeType === 3) recOf.set(nx, no);
          else { const t = document.createTextNode('\u200b'); x.after(t); recOf.set(t, no); }
          x.remove();
          return;
        }
        // Satzziffern innerhalb einer Nummer: eigene Zählung, "Satz 2" meint dort den Satz der Nummer
        // Satz 1 trägt dort oft keine Ziffer: alles vor der Ziffer 2
        if (no === '2' && !(x.previousElementSibling && x.previousElementSibling.matches('.gx-isen'))) {
          const pre = [];
          for (let q = x.previousSibling; q; q = q.previousSibling) pre.unshift(q);
          if (pre.some(q => q.textContent.trim())) { const one = el('span', { class: 'gx-isen', 'data-satz': '1' }); pre[0].before(one); one.append(...pre); }
        }
        const sp = el('span', { class: 'gx-isen', 'data-satz': no }, el('sup', { class: 'gx-rec', text: no }));
        for (let nx = x.nextSibling; nx && !(nx.nodeType === 1 && nx.matches('sup.Rec'));) { const k = nx.nextSibling; sp.append(nx); nx = k; }
        x.replaceWith(sp);
      });
    }
    const runs = [...clone.childNodes].filter(n => n.nodeType === 3 && n.data.trim());
    const parts = runs.map(n => { const t = nbsp(n.data.replace(/\s+/g, ' ').trim()); return official ? [t] : splitSentences(t); });
    let total = 1;
    parts.forEach((ps, i) => { total += ps.length - 1; if (i > 0 && /^[A-ZÄÖÜ§]/.test(ps[0] || '')) total++; });
    let counter = 0;
    runs.forEach((n, i) => {
      const f = document.createDocumentFragment();
      if (/^\s/.test(n.data) && i > 0) f.append(' ');
      parts[i].forEach((part, j) => {
        let t = part;
        if (i === 0 && j === 0) {
          const mm = t.match(/^\((\d+[a-z]?)\)\s*/);
          if (mm) { f.append(el('span', { class: 'gx-num', text: mm[0].trim() + ' ' })); t = t.slice(mm[0].length); }
        }
        if (official && !t) return; // nur die Absatzzahl, der Satz folgt mit eigener Ziffer
        const sp = el('span', { class: 'gx-sen' });
        if (official) {
          const no = recOf.get(n);
          if (no) { counter = parseInt(no, 10); sp.append(el('sup', { class: 'gx-s', text: no })); }
        }
        const starts = !official && ((i === 0 && j === 0) || j > 0 || /^[A-ZÄÖÜ§]/.test(t));
        if (starts && total > 1) sp.append(el('sup', { class: 'gx-s', text: String(++counter) }));
        else if (starts) counter++;
        sp.dataset.satz = String(Math.max(1, counter));
        sp.append(linkify(t, c2));
        f.append(sp);
        if (j < parts[i].length - 1) f.append(' ');
      });
      if (/\s$/.test(n.data)) f.append(' ');
      n.replaceWith(f);
    });
    const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      if (n.parentElement.closest('a, .gx-s, .gx-num, .gx-sen')) continue;
      if (n.parentElement === clone) continue; // schon verarbeitet
      // Mehrere Sätze in einer Nummer: eigene Zählung (ohne Ziffern, die stehen im Original auch nicht), "Satz 2" meint dort den Satz der Nummer
      const box = n.parentElement, dd0 = box.closest('dd');
      if (!official && dd0 && (box === dd0 || (box.tagName === 'DIV' && box.parentElement === dd0)) && [...box.childNodes].every(k => k === n || (k.nodeType === 3 ? !k.data.trim() : k.tagName === 'DL' && (n.compareDocumentPosition(k) & Node.DOCUMENT_POSITION_FOLLOWING)))) {
        const ss = splitSentences(nbsp(sentGaps(n.data).replace(/\s+/g, ' ').trim()));
        if (ss.length > 1) {
          const hl = headLaw(n, clone), cx = hl ? Object.assign({}, c2, { dflt: hl }) : c2;
          const f = document.createDocumentFragment();
          ss.forEach((t, i) => { if (i) f.append(' '); const sp = el('span', { class: 'gx-isen', 'data-satz': String(i + 1) }); sp.append(linkify(t, cx)); f.append(sp); });
          n.replaceWith(f);
          continue;
        }
      }
      if (/§|Art|Abs|Satz|Sätz|Numm|Nr\.|Buchst|Abschnitt|Titel|Buch|Teil|Kapitel/.test(n.data)) { const hl = headLaw(n, clone); n.replaceWith(linkify(nbsp(n.data), hl ? Object.assign({}, c2, { dflt: hl }) : c2)); }
      else { const g = sentGaps(n.data); if (g !== n.data) n.data = g; }
    }
    clone.className = 'gx-abs gx-complex';
    return clone;
  }


  // ---------- Volltextsuche im Gesetz ----------
  // Alle Wörter müssen in der Norm vorkommen (Wortteile genügen: "nacherfüll"); "…" sucht eine Wortgruppe. Treffer im Normtitel zuerst, dann Gesetzesreihenfolge.
  const ftMem = new Map();
  function loadFullText(slug) {
    if (!ftMem.has(slug)) ftMem.set(slug, loadGA(slug).then(doc => !doc ? [] : gaNorms(doc).map(({ n, bez, file }) => {
      const tit = ((n.querySelector('.jnentitel') || {}).textContent || '').replace(/\s+/g, ' ').trim();
      const text = isAnl(file) ? flatText(n.querySelector('.jnhtml') || el('div')) : sentGaps([...n.querySelectorAll('.jurAbsatz')].map(a => recText(a)).join(' ').replace(/\s+/g, ' ').trim());
      if (!text || /^\(?(weggefallen|aufgehoben)\)?$/i.test(text)) return null;
      return { bez, file: anlReal(slug, file), tit, text, lc: (tit + ' ' + text).toLowerCase(), tl: tit.toLowerCase() };
    }).filter(Boolean)).catch(e => { ftMem.delete(slug); throw e; }));
    return ftMem.get(slug);
  }
  // "nacherfüllung bgb" sucht im BGB; sonst im Gesetz der Ansicht
  function parseQuery(q, defSlug) {
    const terms = [];
    q.replace(/"([^"]+)"|(\S+)/g, (m, a, b) => { const t = (a || b).toLowerCase().trim(); if (t.length >= 2) terms.push(t); return m; });
    let slug = defSlug;
    const ls = terms.length > 1 && slugForAbbr(terms[terms.length - 1]);
    if (ls && (!LAWIDX || LAWIDX.slugs.has(ls) || REV[ls])) { slug = ls; terms.pop(); }
    return { terms, slug };
  }
  async function searchLaw(slug, terms) {
    const list = await loadFullText(slug);
    const hits = [];
    for (const n of list) {
      if (!terms.every(t => n.lc.includes(t))) continue;
      hits.push({ n, score: terms.some(t => n.tl.includes(t)) ? 1 : 0 });
    }
    return hits.sort((a, b) => b.score - a.score); // Titeltreffer zuerst, sonst Reihenfolge im Gesetz (sort ist stabil)
  }
  const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function hlText(str, terms) {
    const f = document.createDocumentFragment();
    const re = new RegExp(terms.map(escRe).join('|'), 'gi');
    let last = 0, m;
    while ((m = re.exec(str))) { f.append(str.slice(last, m.index), el('mark', { text: m[0] })); last = m.index + m[0].length; }
    f.append(str.slice(last));
    return f;
  }
  function snippet(text, terms) {
    const lc = text.toLowerCase();
    let i = -1;
    for (const t of terms) { const j = lc.indexOf(t); if (j >= 0 && (i < 0 || j < i)) i = j; }
    if (i < 0) i = 0;
    const a = Math.max(0, text.lastIndexOf(' ', Math.max(0, i - 70)) + 1), b = Math.min(text.length, i + 150);
    return hlText((a > 0 ? '… ' : '') + text.slice(a, b) + (b < text.length ? ' …' : ''), terms);
  }
  // Suchwörter in der geöffneten Norm einfärben; liefert die erste Fundstelle
  function markQuery(root, terms) {
    if (!terms || !terms.length) return null;
    const re = new RegExp(terms.map(escRe).join('|'), 'gi');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let first = null;
    for (const n of nodes) {
      if (n.parentElement.closest('sup, .gx-num, mark')) continue;
      re.lastIndex = 0;
      if (!re.test(n.data)) continue;
      re.lastIndex = 0;
      const f = document.createDocumentFragment();
      let last = 0, m;
      while ((m = re.exec(n.data))) {
        f.append(n.data.slice(last, m.index));
        const mk = el('mark', { class: 'gx-qh', text: m[0] });
        if (!first) first = mk;
        f.append(mk);
        last = m.index + m[0].length;
      }
      f.append(n.data.slice(last));
      n.replaceWith(f);
    }
    return first;
  }

  // ---------- Zitat kopieren ----------
  // Klick auf Absatz-, Satz- oder Listennummer: "§ 433 Abs. 1 S. 2 BGB" in die Zwischenablage, Adresse zeigt auf die Stelle
  function citeOf(mark) {
    const art = mark.closest('.gx-art');
    const absEl = mark.closest('.gx-abs');
    if (art && isAnl(art.dataset.file)) {
      const ent = mark.closest('.gx-ent'), kv = Object.values(KV).find(x => x[0].endsWith(' ' + art.dataset.law)), law = art.dataset.law || '';
      const nr = ent && (ent.dataset.vb != null ? 'Vorbem. ' + ent.dataset.vb : ent.dataset.z ? 'Zeichen ' + ent.dataset.z.split(' ')[0] : 'Nr. ' + ent.dataset.nr);
      const t = [kv && ent ? '' : art.dataset.bez, nr, absEl && absEl.dataset.abs ? 'Abs. ' + absEl.dataset.abs : '', mark.tagName === 'DT' ? 'Nr. ' + (mark.nextElementSibling || mark).dataset.nr : '', kv && ent ? kv[0] : law];
      return { text: t.filter(Boolean).join(' '), file: art.dataset.file, hash: ent ? 'nr-' + ent.dataset.key : '' };
    }
    if (!art || (!absEl && !mark.classList.contains('gx-nb'))) return null;
    const parts = [(art.dataset.bez || '').replace(/^Art\s+/, 'Art. ')];
    if (!absEl) return { text: parts[0] + ' ' + (art.dataset.law || ''), file: art.dataset.file, hash: '' };
    const id = [];
    const abs = absEl.dataset.abs;
    if (abs) { parts.push('Abs. ' + abs); id.push('a' + abs); }
    if (mark.classList.contains('gx-s')) {
      const s = mark.closest('.gx-sen').dataset.satz;
      parts.push('S. ' + s); id.push('s' + s);
    } else if (mark.tagName === 'DT') {
      const chain = [];
      for (let dd = mark.nextElementSibling; dd && dd.tagName === 'DD'; dd = dd.parentElement.closest('dd')) chain.unshift(dd.dataset.nr);
      chain.forEach((n, i) => { parts.push((/^[a-z]+$/.test(n) ? 'lit. ' : 'Nr. ') + n); id.push((i ? 'l' : 'n') + n); });
    }
    parts.push(art.dataset.law || '');
    return { text: parts.filter(Boolean).join(' '), file: art.dataset.file, hash: id.join('-') };
  }
  function flashTarget(art, hash) {
    const m = (hash || '').match(/^#(?:a([0-9a-z]+))?-?(?:s(\d+))?((?:-?[nl][0-9a-z]+)*)$/);
    if (!m || !hash || hash.length < 2) return null;
    const absEls = [...art.querySelectorAll('.gx-abs')];
    let t = m[1] ? absEls.find(e => e.dataset.abs === m[1]) : absEls[0];
    if (!t) return null;
    if (m[2]) t = t.querySelector('.gx-sen[data-satz="' + m[2] + '"]') || t;
    for (const x of (m[3] || '').split('-').filter(Boolean)) {
      const dd = [...t.querySelectorAll('dd[data-nr]')].find(d => d.dataset.nr === x.slice(1) && (t.tagName !== 'DD' || d.parentElement.closest('dd') === t));
      if (dd) t = dd;
    }
    t.classList.add('gx-flash');
    setTimeout(() => t.classList.remove('gx-flash'), 2600);
    return t;
  }
  let toastEl = null, toastT = null;
  function toast(msg) {
    if (!toastEl) { toastEl = el('div', { class: 'gx-toast', role: 'status' }); document.body.append(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('gx-on');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('gx-on'), 1800);
  }
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {
      const ta = el('textarea', { style: 'position:fixed;opacity:0' }); ta.value = t; document.body.append(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    }
  }

  // ---------- Legaldefinitionen (Begriffe in Klammern) ----------
  // Quelle: Gesamtausgabe des Gesetzes (einmal laden, Ergebnis 7 Tage merken). Grundbegriffe = in mehr als 60 Normen verwendet.
  const DEF_LC_OK = { unverzüglich: ['unverzüglich', 'unverzügliche', 'unverzüglichen', 'unverzüglicher', 'unverzügliches'], 'kennen musste': ['kennen musste', 'kennen muss', 'kennen müssen', 'kennen mussten'] };
  const DEF_NEVER_BASIC = new Set(['unverzüglich']);
  const DEF_FORCE_BASIC = new Set(['Abtretung']); // bekannt genug, auch wenn seltener als 60 Normen
  const DEF_BASIC_MIN = 60;
  // Klammerausdrücke, die keine (sinnvoll markierbaren) Definitionen sind
  const DEF_X = {
    '*': ['Gebühren und Auslagen', 'Ersten', 'Schlägen', 'Merkmale und Klasse', 'Bundesamt', 'Behörden', 'Bezeichnung', 'Monat', 'Jahr'],
    ao_1977: ['Eigentümer', 'Besitzer', 'Antragsteller'],
    bgb: ['Vergleich', 'Betrieb', 'Bestätigung', 'Auflage', 'Tag', 'Monat und Jahr', 'Arbeitnehmers', 'Mehrwert', 'Ausstattung'],
    stgb: ['Täter', 'Teilnehmer', 'Anstifter', 'Gehilfe', 'Mord'],
    zpo: ['Urteile', 'Beschlüsse und Verfügungen', 'Post', 'Beruf', 'Vermögen', 'Familienverhältnisse', 'Einkommen und Lasten', 'Kammern', 'Widerspruch', 'Bezeichnung der Partei'],
    gvg: ['Urkunden', 'Protokolle', 'Präsidenten des Amtsgerichts', 'Präsident des Amtsgerichts'],
    gg: ['Gemeindeverbände', 'Gemeindeverbänden'],
    vwvfg: ['Ausschüsse'],
    betrvg: ['Arbeitnehmerinnen und Arbeitnehmer', 'Beamtinnen und Beamte', 'Soldatinnen und Soldaten'],
    hgb: ['Unternehmer'],
    stvg: ['Wirtschaftszweig']
  };
  // "Verpflichteter", "Behandelnder", "Antragsteller": Allerweltswörter, die nur im Umfeld ihrer Norm die Definition meinen
  const DEF_LOCAL = /^(?:Antragsteller|Antragsgegner|\S*(?:[iau]gter|teter|elnder|ernder|(?<!Abs)ender))$/;
  const defMem = new Map();
  // Gesamtausgabe eines Gesetzes (eine Seite mit allen Normen); für Definitionen und Volltextsuche, je Sitzung einmal
  const gaMem = new Map();
  const gaFile = idx => [...idx.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).find(h => /^BJNR[^#/]*\.html$/.test(h));
  function loadGA(slug) {
    if (!gaMem.has(slug)) gaMem.set(slug, (async () => {
      const idx = await fetchDoc('/' + slug + '/index.html');
      const ga = gaFile(idx);
      if (!ga) return null;
      const doc = await fetchDocRaw('/' + slug + '/' + ga);
      doc.querySelectorAll('.jnfussnote').forEach(x => x.remove()); // redaktionelle Fußnoten zeigt auch die Einzelansicht nicht
      loneArts([...doc.querySelectorAll('.jnnorm')]).forEach(({ n, bez, tit }) => {
        n.dataset.gxLone = '1';
        n.querySelector('.jnheader').replaceChildren(el('h3', {}, el('span', { class: 'jnenbez', text: bez }), el('span', { class: 'jnentitel', text: tit })));
      });
      return doc;
    })().catch(e => { gaMem.delete(slug); throw e; }));
    return gaMem.get(slug);
  }
  function loadDefs(slug) {
    if (!defMem.has(slug)) defMem.set(slug, loadDefsRaw(slug).catch(() => null));
    return defMem.get(slug);
  }
  async function loadDefsRaw(slug) {
    const key = 'gx-defs8:' + slug;
    try {
      const c = JSON.parse(localStorage.getItem(key) || 'null');
      if (c && Date.now() - c.t < 7 * 864e5) return c.d;
    } catch (e) { /* ignorieren */ }
    const doc = await loadGA(slug);
    const d = doc ? extractDefs(doc, slug) : [];
    try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch (e) { /* voll */ }
    return d;
  }
  // Normen der Gesamtausgabe mit Adresse der Einzelseite. Artikel mit Paragraphen (EGBGB Art 246a § 1) stehen dort
  // als Überschrift "Art 246a" mit nachfolgenden "§ 1", "§ 2" …
  // Überschriften "Art 40", auf die keine Paragraphen folgen: Dort steht der Normtext direkt unter der Überschrift
  function loneArts(norms) {
    const info = norms.map(n => {
      const be = n.querySelector('.jnenbez');
      if (be) return { bez: be.textContent.trim() };
      const t = [...n.querySelectorAll('h2 span, h3 span')].map(x => x.textContent.replace(/\s+/g, ' ').trim());
      return { head: /^Art\.?\s*\S+(?:\s+(?:bis|und)\s+\S+)?$/.test(t[0] || '') ? t : null };
    });
    return norms.map((n, i) => {
      if (!info[i].head) return null;
      let k = i + 1;
      while (k < info.length && !info[k].bez && !info[k].head) k++;
      if (k < info.length && /^§/.test(info[k].bez || '')) return null;
      return { n, bez: info[i].head[0], tit: info[i].head.slice(1).join(' ').trim() };
    }).filter(Boolean);
  }
  function gaNorms(root) {
    const out = [];
    let art = null, unit = 0; // unit: Gliederungseinheit, in der die Norm steht
    const norms = [...root.querySelectorAll('.jnnorm')];
    const lone = new Map(loneArts(norms).map(x => [x.n, x]));
    for (const n of norms) {
      const be = n.querySelector('.jnenbez');
      if (lone.has(n)) { const { bez } = lone.get(n); art = null; out.push({ n, bez, file: normFile(bez), unit }); continue; }
      if (!be) {
        unit++;
        const h = n.querySelector('h2 span, h3 span');
        const m = (h ? h.textContent.replace(/\s+/g, ' ').trim() : '').match(/^Art\.?\s*(\S+)$/);
        if (m) art = m[1]; // Unterüberschriften innerhalb eines Artikels lassen ihn bestehen
        continue;
      }
      let bez = be.textContent.replace(/\s+/g, ' ').trim();
      let file = normFile(bez);
      if (/^Art/.test(bez)) art = null;
      else if (art && /^§\s*\S+$/.test(bez)) { file = 'art_' + art + '__' + bez.replace(/^§\s*/, '') + '.html'; bez = 'Art ' + art + ' ' + bez; }
      if (file) out.push({ n, bez, file, unit });
    }
    return out;
  }
  // Absatz ohne eigentlichen Text (weggefallene Normen haben oft nur "-")
  const emptyAbs = n => /^[-–—]?$/.test(n.textContent.replace(/\s+/g, '').replace('*)', ''));
  // Eintrag des Verzeichnisses in Bezeichnung und Titel teilen: "§§ 3 bis 6 (weggefallen)" → ["§§ 3 bis 6", "(weggefallen)"]
  function splitEntry(x) {
    const an = x.match(/^((?:Anlagen?|Anhang)(?:\s+(?:\d+[a-z]?|[IVXLC]+(?:\s[A-Z]\b)?|[A-Z]{1,2})\b(?:\s+bis\s+\S+)?)?)\s*(.*)$/);
    if (an) { const t = anlTit(an[2]); return [an[1], t.tit || t.zu]; }
    const m = x.match(/^((?:§§|Art\.?)\s*\d+[a-z]*\s+(?:bis|und)\s+\d+[a-z]*|(?:§|Art\.?)\s*\S+(?:\s+§\s*\S+)?)\s*(.*)$/);
    return m ? [m[1], m[2]] : [x, ''];
  }
  function normFile(bez) {
    let m;
    if (ANL_BEZ.test(bez)) return bez.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/_$/, '') + '.html';
    if ((m = bez.match(/^Art\.?\s*(\S+)\s+§\s*(\S+)$/))) return 'art_' + m[1] + '__' + m[2] + '.html';
    if ((m = bez.match(/^Art\.?\s*(\S+)\s+(bis|und)\s+(\S+)$/))) return 'art_' + m[1] + '_' + m[2] + '_' + m[3] + '.html';
    if ((m = bez.match(/^Art\.?\s*(\S+)$/))) return 'art_' + m[1] + '.html';
    if ((m = bez.match(/^§\s*(\S+)$/))) return '__' + m[1] + '.html';
    if ((m = bez.match(/^§§\s*(\S+)\s+(bis|und)\s+(\S+)$/))) return '___' + m[1] + '_' + m[2] + '_' + m[3] + '.html';
    return null;
  }
  function defOk(x, slug) {
    if (x.length < 3 || x.split(' ').length > 4) return false;
    if (!/^[A-Za-zÄÖÜäöü]/.test(x) || /[:;'’]/.test(x) || /-$|\s-|-\s/.test(x)) return false;
    if (/[A-ZÄÖÜ][a-zäöüß]*[A-ZÄÖÜ]/.test(x) || /\b[IVX]+\b/.test(x)) return false; // Abkürzungen: EUStA, WFArbRG, Rom I
    if (/(gesetz|gesetzes|verordnung|richtlinie|übereinkommen|abkommen)$/i.test(x)) return false;
    if (/^(ohne|insbesondere|beim|bei|mindestens|des|der|die|das|dem|den|und|oder|nach|zu|im|in|für|vom|von)\s/.test(x)) return false;
    const w = x.split(' ');
    if (!/^[A-ZÄÖÜ]/.test(w[w.length - 1]) && !DEF_LC_OK[x] && !/^[A-ZÄÖÜ]/.test(w[0])) return false; // "verladen", "gegenstandslos"
    if (w.length === 1 && /^[a-zäöü]/.test(x) && !DEF_LC_OK[x]) return false;
    if ((DEF_X['*'] || []).includes(x) || (DEF_X[slug] || []).includes(x)) return false;
    return true;
  }
  function extractDefs(doc, slug) {
    const out = [], seen = new Set(), texts = [];
    const all = gaNorms(doc);
    for (const { n, bez, file, unit } of all) {
      if (isAnl(file)) continue;
      texts.push(n.textContent.replace(/\s+/g, ' '));
      for (const ja of n.querySelectorAll('.jurAbsatz')) {
        const absM = ja.textContent.trim().match(/^\((\d+[a-z]?)\)/);
        for (const b of [ja, ...ja.querySelectorAll('dd')]) {
          const c = b.cloneNode(true);
          // Aufzählung durch eine Marke ersetzen; im Wortlaut der Definition steht sie wieder an ihrer Stelle
          const lists = [];
          [...c.querySelectorAll('dl')].filter(x => !x.parentElement.closest('dl')).forEach(x => { lists.push(flatText(x)); x.replaceWith(' \uE002 '); });
          const mark = new RegExp('\\s*\uE002\\s*', 'g');
          // amtliche Satzziffern sind sichere Satzgrenzen: Marke → Leerzeichen, Stelle merken
          const cuts = [];
          const t = sentGaps(recText(c, true).replace(/\s+/g, ' ').trim()).split(/\s*\uE000\d+\uE001/).reduce((a, x) => { const l = a + (a ? ' ' : ''); if (a) cuts.push(l.length); return l + x.trim(); }, '');
          // Satzgrenzen wie in der Normansicht, damit "§ 4 Abs. 3" nicht als Satzende gilt
          const bounds = [];
          if (cuts.length) [0, ...cuts].forEach((a, i, all) => bounds.push([a, i + 1 < all.length ? all[i + 1] - 1 : t.length]));
          else for (let at = 0, ss = splitSentences(t), i = 0; i < ss.length; i++) { const a = t.indexOf(ss[i], at); at = a + ss[i].length; bounds.push([a, at]); }
          // "…, hat 1. … 2. … Für Verfügungsberechtigte …": nach der Aufzählung beginnt ein neuer Satz
          for (const m of t.matchAll(/\uE002 (?=[A-ZÄÖÜ§])/g)) {
            const i = bounds.findIndex(b => b[0] <= m.index && m.index + 2 < b[1]);
            if (i >= 0) bounds.splice(i, 1, [bounds[i][0], m.index + 1], [m.index + 2, bounds[i][1]]);
          }
          let no = 0; // Aufzählungen vor dem Satz zählen mit
          for (const mm of t.matchAll(/\(([^()]{2,80})\)/g)) {
            if (!t.slice(0, mm.index).replace(/^\(\d+[a-z]?\)\s*/, '').trim()) continue; // Zwischenüberschrift einer Nummer
            const inner = mm[1].trim();
            if (/\d|§|Art\.|Abs\.|BGBl|z\.\s?B\.|vgl\.|siehe|usw|weggefallen|aufgehoben|\/|Satz|Nummer|Absatz/.test(inner)) continue;
            // Kurztitel einer zitierten Vorschrift, keine Definition: "Verordnung (EU) … (Beweisaufnahme) (ABl. L 405 …"
            if (/^\s*\((?:ABl|BGBl)/.test(t.slice(mm.index + mm[0].length)) && !/kodex$/i.test(inner)) continue;
            const parts = inner.split(/,\s*|\s+oder\s+/);
            // "Besteuerungsgrundlagen (Einkünfte, Umsätze, Vermögen)" zählt auf und definiert nichts
            if (/,/.test(inner) && inner.split(/,\s*|\s+(?:oder|und|sowie)\s+/).length > 2) continue;
            if (parts.some(p => /-$/.test(p.trim()))) continue; // "Finanz-, Investitions- und Personalplanung"
            const [b0, s1] = bounds.find(b => mm.index < b[1]) || [0, t.length];
            const ps = t.lastIndexOf('; ', mm.index);
            const s0 = Math.max(b0, ps < 0 ? 0 : ps + 2);
            no = (t.slice(0, s0).match(/\uE002/g) || []).length;
            let sent = t.slice(s0, s1).replace(/^\(\d+[a-z]?\)\s*/, '').replace(mark, () => ' ' + (lists[no++] || '') + ' ').replace(/\s+([,;.])/g, '$1').trim();
            if (sent.length > 420) { // langer Satz: der Ausschnitt muss den Begriff enthalten
              const at = Math.max(0, sent.indexOf(mm[0])), end = at + mm[0].length;
              const a = end <= 420 ? 0 : sent.indexOf(' ', end - 380) + 1;
              const rest = sent.slice(a, a + 420);
              sent = (a ? '… ' : '') + (a + 420 < sent.length ? rest.replace(/\s+\S*$/, '') + ' …' : rest);
            }
            for (const p of parts) {
              const x = p.trim();
              if (seen.has(x) || !defOk(x, slug)) continue;
              seen.add(x);
              out.push({ term: x, file, bez, abs: absM ? absM[1] : '', sent, n: 0, ...(DEF_LOCAL.test(x) ? { lok: all.filter(y => y.unit === unit).map(y => y.file) } : {}) });
            }
          }
        }
      }
    }
    // Häufigkeit: in wie vielen Normen kommt der Begriff vor?
    const M = defMatcher(out, true);
    if (M) for (const t of texts) {
      const hit = new Set();
      M.each(t, (i, x, d) => hit.add(d));
      hit.forEach(d => d.n++);
    }
    return out;
  }
  // Wortformen: Hauptwort (Anspruch → Anspruchs, Ansprüche …), davorstehende Adjektive (mittelbarer → mittelbaren …)
  const UML = { a: 'ä', o: 'ö', u: 'ü', A: 'Ä', O: 'Ö', U: 'Ü' };
  function nounForms(w) {
    // keine -er-Endung am Grundwort: "Nießbraucher" ist ein eigener Begriff
    const stems = new Set([w]);
    const m = w.match(/^(.*?)(ern|en|er|es|e|n|s)$/);
    if (m && m[1].length >= 3) stems.add(m[1]);
    const out = new Set();
    for (const s of stems) {
      ['s', 'es', 'e', 'en', 'n', 'ses', 'se', 'sen'].forEach(e => out.add(s + e));
      if (s === w || s.length >= 5) out.add(s); // "Kommanditisten" → "Kommanditist", aber nicht "Waren" → "War"
      const u = s.replace(/(au|[aouAOU])([^aeiouäöüAEIOUÄÖÜ]*)$/, (x, v, rest) => (v === 'au' ? 'äu' : UML[v]) + rest);
      if (u !== s) ['e', 'en', 'er', 'ern'].forEach(e => out.add(u + e));
    }
    return [...out].filter(f => f.length >= 3);
  }
  function adjForms(w) {
    const st = w.replace(/(em|en|er|es|e)$/, '');
    return ['', 'e', 'em', 'en', 'er', 'es'].map(e => st + e);
  }
  function termForms(term) {
    if (DEF_LC_OK[term]) return DEF_LC_OK[term];
    const w = term.split(' ');
    const h = w.findIndex(x => /^[A-ZÄÖÜ]/.test(x));
    if (h < 0) return [term];
    let forms = [''];
    w.forEach((x, i) => {
      const v = i < h ? adjForms(x) : i === h ? nounForms(x) : [x];
      forms = forms.flatMap(f => v.map(y => (f ? f + ' ' : '') + y));
    });
    return forms;
  }
  const defMatchers = new Map();
  function defMatcher(defs, withBasic) {
    const map = new Map();
    for (const d of defs) {
      if (!withBasic && ((d.n > DEF_BASIC_MIN && !DEF_NEVER_BASIC.has(d.term)) || DEF_FORCE_BASIC.has(d.term))) continue;
      for (const f of termForms(d.term)) if (!map.has(f)) map.set(f, d);
    }
    if (!map.size) return null;
    // Wort für Wort nachschlagen statt einer riesigen Oder-Liste (EStG: 0,05 statt 2,8 Sekunden)
    const WORD = /[A-Za-zÄÖÜäöüß0-9-]+/g;
    const byFirst = new Map();
    let plain = true;
    for (const f of map.keys()) {
      const w = f.split(' ');
      if (!w.every(x => /^[A-Za-zÄÖÜäöüß0-9-]+$/.test(x))) { plain = false; break; }
      if (!byFirst.has(w[0])) byFirst.set(w[0], []);
      byFirst.get(w[0]).push({ f, w });
    }
    if (plain) {
      byFirst.forEach(l => l.sort((a, b) => b.f.length - a.f.length));
      const each = (t, cb) => {
        const tk = [...t.matchAll(WORD)];
        for (let i = 0; i < tk.length; i++) {
          const l = byFirst.get(tk[i][0]);
          if (!l) continue;
          const hit = l.find(({ w }) => w.every((x, k) => tk[i + k] && tk[i + k][0] === x && (!k || /^\s+$/.test(t.slice(tk[i + k - 1].index + tk[i + k - 1][0].length, tk[i + k].index)))));
          if (!hit) continue;
          const z = tk[i + hit.w.length - 1];
          cb(tk[i].index, t.slice(tk[i].index, z.index + z[0].length), map.get(hit.f));
          i += hit.w.length - 1;
        }
      };
      return { each, map };
    }
    const alts = [...map.keys()].sort((a, b) => b.length - a.length).map(f => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'));
    const re = new RegExp('(?<![A-Za-zÄÖÜäöüß0-9-])(?:' + alts.join('|') + ')(?![A-Za-zÄÖÜäöüß0-9-])', 'g');
    return { map, each: (t, cb) => { re.lastIndex = 0; let m; while ((m = re.exec(t))) { const d = map.get(m[0].replace(/\s+/g, ' ')); if (d) cb(m.index, m[0], d); } } };
  }

  // Ausgeschriebene Titel anderer Vorschriften bis zur Fundstelle: "Verordnung (EU) 2020/1783 … über … Beweisaufnahme … (ABl."
  const TITLE_RE = /(?<![A-Za-zÄÖÜäöüß])(?:Verordnung|(?:Rahmen|Durchführungs)?[Bb]eschluss|Richtlinie|Übereinkommen|Abkommen|Protokoll|Vertrag|Gesetz)(?:e?s|en)?\s+(?:\((?:EU|EG|EWG)|Nr\.|\d|des Rates|des Europ|vom|über|zu[rm]?\s)(?:(?!;|[a-zß)]{2}\. [A-ZÄÖÜ])[\s\S]){0,500}?\((?:ABl|BGBl)/g;
  // Erstes Vorkommen je Absatz markieren; in der definierenden Norm selbst nicht
  async function markDefs(root, slug, abbr) {
    if (isAnl(root.dataset.file)) return;
    if (store('gx-defs') !== '1') return; // standardmäßig aus
    const defs = await loadDefs(slug);
    if (!defs || !defs.length || !root.isConnected) return;
    const basic = store('gx-defs-basic') === '1';
    const k = slug + (basic ? '+' : '');
    if (!defMatchers.has(k)) defMatchers.set(k, defMatcher(defs, basic));
    const M = defMatchers.get(k);
    if (!M) return;
    const arts = root.matches('.gx-art') ? [root] : [...root.querySelectorAll('.gx-art')];
    for (const art of arts) {
      if (art.dataset.defs) continue;
      art.dataset.defs = '1';
      const usedBy = new Map(); // je Absatz neu
      const walker = document.createTreeWalker(art, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      for (const n of nodes) {
        if (!n.data.trim() || n.parentElement.closest('a, .gx-iref, .gx-nh, sup, .gx-num, dt, .gx-note, .gx-tn')) continue;
        const hits = [];
        const scope = n.parentElement.closest('.gx-abs') || art;
        if (!usedBy.has(scope)) usedBy.set(scope, new Set());
        const used = usedBy.get(scope);
        const titles = [...n.data.matchAll(TITLE_RE)].map(m => [m.index, m.index + m[0].length]);
        M.each(n.data, (i, x, d) => {
          if (titles.some(([a, b]) => i >= a && i < b)) return;
          if (used.has(d) || d.file === art.dataset.file || (d.lok && !d.lok.includes(art.dataset.file))) return;
          used.add(d);
          hits.push([i, x, d]);
        });
        if (!hits.length) continue;
        const f = document.createDocumentFragment();
        let last = 0;
        for (const [i, t, d] of hits) {
          f.append(n.data.slice(last, i));
          const a = el('a', { href: '/' + slug + '/' + d.file, class: 'gx-ref gx-def', text: t });
          a._def = d;
          a._sref = { t: d.term + ' – ' + d.bez.replace(/^Art\s+/, 'Art. ') + (d.abs ? ' Abs. ' + d.abs : '') + ' ' + abbr, abs: [d.sent] };
          f.append(a);
          last = i + t.length;
        }
        f.append(n.data.slice(last));
        n.replaceWith(f);
      }
    }
  }

  // ---------- Inhaltsverzeichnis ----------
  const tocMem = new Map();
  function loadToc(slug) {
    if (!tocMem.has(slug)) tocMem.set(slug, loadTocRaw(slug).catch(e => { tocMem.delete(slug); throw e; }));
    return tocMem.get(slug);
  }
  async function loadTocRaw(slug) {
    const key = 'gx-toc3:' + slug;
    const known = d => { d.forEach(x => { if (x.f && isAnl(x.f) && anlBare(x.f) !== x.f) anlPre.set(slug, x.f.slice(0, -anlBare(x.f).length)); if (x.g) loneUrls.add('/' + slug + '/' + x.f); }); return d; };
    try {
      const c = JSON.parse(localStorage.getItem(key) || 'null');
      if (c && Date.now() - c.t < 7 * 864e5) return known(c.d);
    } catch (e) { /* ignorieren */ }
    const doc = await fetchDoc('/' + slug + '/index.html');
    const d = [];
    for (const tr of doc.querySelectorAll('tr')) {
      const h = tr.querySelector('td[colspan="3"]');
      const nm = tr.querySelector('td[colspan="2"]');
      if (h) { d.push({ h: h.textContent.trim(), n: '' }); continue; }
      if (nm) { if (d.length && d[d.length - 1].h != null) d[d.length - 1].n = nm.textContent.trim(); continue; }
      const a = tr.querySelector('a[href]');
      const href = a && a.getAttribute('href');
      if (href && /^(__|art_)/i.test(href) && !isAnl(href)) d.push({ f: href, x: a.textContent.replace(/\s+/g, ' ').trim() });
      else if (href && isAnl(href)) {
        if (!d.some(x => x.top)) d.push({ h: /^anh/i.test(anlBare(href)) ? 'Anhänge' : 'Anlagen', n: '', top: 1 });
        d.push({ f: href, x: brText(a) });
      }
    }
    // "Art 40" ohne nachfolgende Paragraphen ist selbst die Norm
    d.forEach((x, i) => {
      if (x.h == null || !/^Art\.?\s*\S+(?:\s+(?:bis|und)\s+\S+)?$/.test(x.h)) return;
      let k = i + 1;
      while (k < d.length && d[k].h != null && !/^Art/.test(d[k].h)) k++;
      if (k < d.length && /^§/.test(d[k].x || '')) return;
      d[i] = { f: normFile(x.h), x: (x.h + ' ' + x.n).trim(), g: 1 };
    });
    try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch (e) { /* voll */ }
    return known(d);
  }

  function kindOf(label) {
    if (/^[CL]\.$/.test(label)) return '#alpha';
    if (/^[a-z]{1,2}\)$/.test(label)) return '#low'; // "a)", "b)" (EStG)
    if (/^Art\.?\s/.test(label)) return '#art';
    if (/^[IVXLC]+(?:\s?[a-z])?\.?$/.test(label)) return '#roman'; // auch "IV a." (GG)
    if (/^\d+(?:\s?[a-z])?\.?$/.test(label)) return '#arab';
    if (/^[A-Z]\.$/.test(label)) return '#alpha';
    const m = label.match(/(Unterabschnitt|Abschnitt|Untertitel|Titel|Unterkapitel|Kapitel|Unterabteilung|Abteilung|Buch|Teil)/);
    return m ? m[1] : '#frei'; // bloße Zwischenüberschrift ("Geldstrafe", § 40 StGB)
  }

  // ---------- Anlagen und Anhänge ----------
  // Eigene Darstellung: Ihr Text steht meist in Tabellen (Kostenverzeichnisse, Anlagenlisten, Verkehrszeichen).
  const ANL_FILE = /^(?:art_[^_/]+?)?(?:anlage|anhang)[^/]*\.html$/i; // auch "art_253anlage_1.html" (EGBGB)
  const anlPre = new Map(); // Gesetz → Vorsatz seiner Dateinamen ("art_253")
  const anlBare = f => f.replace(/^art_[^_/]+?(?=anlage|anhang)/i, '');
  const anlReal = (slug, f) => (isAnl(f) && anlBare(f) === f ? anlPre.get(slug) || '' : '') + f;
  const ANL_BEZ = /^(?:Anlagen?|Anhang)\b/;
  const isAnl = f => ANL_FILE.test(f || '');
  // Verzeichnisse mit eigenen Zitiernamen ("Nr. 3104 VV RVG")
  const KV = { rvg: ['VV RVG', 'anlage_1.html'], gkg_2004: ['KV GKG', 'anlage_1.html'], famgkg: ['KV FamGKG', 'anlage_1.html'], gnotkg: ['KV GNotKG', 'anlage_1.html'], gvkostg: ['KV GvKostG', 'anlage.html'] };
  const isKV = (slug, file) => !!KV[slug] && KV[slug][1] === file;
  const VZ = 'stvo_2013', VZ_LAWS = new Set([VZ, 'bkatv_2013', 'ekfv', 'stvg', 'fev_2010', 'stvzo_2012', 'fzv_2023', 'bimschv_35', 'fpersv']);
  const vzFile = z => 'anlage_' + ({ 1: 1, 2: 2, 6: 4 }[z[0]] || 3) + '.html';
  // "(zu § 2 Absatz 2) Vergütungsverzeichnis" → Bezug und Titel
  function anlTit(t) {
    const m = (t || '').replace(/\s+/g, ' ').trim().match(/^(\((?:zu|Zu)\b(?:[^()]|\([^()]*\))*\))\s*(.*)$/);
    return m ? { zu: m[1], tit: m[2] } : { zu: '', tit: (t || '').replace(/\s+/g, ' ').trim() };
  }
  // Text mit Zeilenumbrüchen als Leerzeichen
  const brText = n => { const c = n.cloneNode(true); c.querySelectorAll('br').forEach(b => b.replaceWith(' ')); return c.textContent.replace(/\s+/g, ' ').trim(); };
  const HK = /^(Teil|Hauptabschnitt|Abschnitt|Unterabschnitt)\s+(\d+[a-z]?|[IVX]+)\b\.?\s*/;
  const HLEV = ['Teil', 'Hauptabschnitt', 'Abschnitt', 'Unterabschnitt'];
  const keyOf = p => p.map(x => x.replace(/\s+/g, '')).join('.');

  // Elemente ohne die alten Stilangaben übernehmen
  function anlClean(n, st) {
    if (n.nodeType === 3) { const t = n.data.replace(/\s+/g, ' ').replace(/\s*(?:\.{5,}|…{2,})\s*/g, ' '); return t ? [document.createTextNode(t)] : []; }
    if (n.nodeType !== 1) return [];
    const tag = n.tagName;
    if (tag === 'BR') return [el('br')];
    if (tag === 'IMG') return [el('img', { class: 'gx-img', src: n.getAttribute('src'), alt: n.getAttribute('alt') || '' })];
    if (tag === 'SUP' && n.querySelector('a.FnR')) return [];
    if (tag === 'TABLE') return anlTable(n, st, true);
    const kids = [...n.childNodes].flatMap(k => anlClean(k, st));
    // Dokumente wie das Musterprotokoll (GmbHG) oder Führerscheinmuster (FeV) liegen nur als PDF vor
    const href = tag === 'A' && n.getAttribute('href');
    if (href && href[0] !== '#' && n.textContent.trim()) {
      let u = null;
      try { u = new URL(href, location.origin + '/' + st.slug + '/'); } catch (e) { /* kein Link */ }
      if (u && /^https?:$/.test(u.protocol)) return [el('a', { class: 'gx-ext', href: u.href, target: '_blank', rel: 'noopener', title: /\.pdf$/i.test(u.pathname) ? 'PDF in neuem Tab öffnen' : 'In neuem Tab öffnen' }, ...kids)];
    }
    const s = n.getAttribute('style') || '';
    if (tag === 'SPAN' || tag === 'A' || tag === 'NOTINDEXED' || tag === 'FONT') {
      const w = /font-weight:\s*bold/.test(s) || n.classList.contains('SP') ? 'b' : /font-style:\s*italic/.test(s) ? 'i' : null;
      return w && kids.some(k => k.textContent.trim()) ? [el(w, {}, ...kids)] : kids;
    }
    const keep = /^(SUP|SUB|B|I|EM|STRONG|U|DL|DT|DD|UL|OL|LI|PRE|DIV|P)$/.test(tag) ? tag.toLowerCase() : 'div';
    const e = el(keep, {}, ...kids);
    if (tag === 'DL') [...e.children].forEach(dt => { const dd = dt.nextElementSibling; if (dt.tagName === 'DT' && dd && dd.tagName === 'DD') dd.dataset.nr = dt.textContent.trim().replace(/[.)]$/, ''); });
    return [e];
  }
  // Folge von Elementen in Absätze teilen: "(1) …<br>(2) …"
  function anlBlocks(nodes) {
    const out = [];
    let cur = [];
    const blank = k => k.nodeType === 3 ? !k.data.trim() : k.tagName === 'BR';
    const flush = () => {
      while (cur.length && blank(cur[0])) cur.shift();
      while (cur.length && blank(cur[cur.length - 1])) cur.pop();
      if (!cur.length) return;
      const p = el('div', { class: 'gx-abs gx-complex' }, ...cur), t = cur[0].nodeType === 3 ? cur[0] : null, m = t && t.data.match(/^\s*(\((\d+[a-z]?)\))\s*/);
      p.dataset.abs = m ? m[2] : '';
      if (m) { t.data = t.data.slice(m[0].length); p.prepend(el('span', { class: 'gx-num', text: m[1] + ' ' })); }
      out.push(p);
      cur = [];
    };
    nodes.forEach((n, i) => {
      if (n.nodeType === 1 && /^(DIV|P)$/.test(n.tagName) && !n.className) { flush(); out.push(...anlBlocks([...n.childNodes])); return; }
      if (n.nodeType === 1 && n.classList.contains('gx-tabw')) { flush(); out.push(n); return; }
      if (n.nodeType === 1 && n.tagName === 'BR') {
        const nx = nodes.slice(i + 1).find(k => !blank(k));
        if (nx && nx.nodeType === 3 && /^\s*\(\d+[a-z]?\)\s/.test(nx.data)) { flush(); return; }
      }
      // "2.1 Titel" als Aufzählung, unmittelbar danach "(1) …": eigener Absatz
      const pv = n.nodeType === 3 && /^\s*\(\d+[a-z]?\)\s/.test(n.data) && cur.filter(k => !blank(k)).pop();
      if (pv && pv.tagName === 'DL') flush();
      cur.push(n);
    });
    flush();
    return out;
  }
  // Zellen einer Tabelle auf ihre Plätze verteilen (rowspan/colspan)
  function anlGrid(table) {
    const g = [], rows = [...table.rows];
    rows.forEach((tr, r) => {
      g[r] = g[r] || [];
      let c = 0;
      for (const td of tr.cells) {
        while (g[r][c]) c++;
        const w = Math.max(1, td.colSpan), h = Math.max(1, td.rowSpan);
        for (let y = 0; y < h && r + y < rows.length; y++) for (let x = 0; x < w; x++) (g[r + y] = g[r + y] || [])[c + x] = { td, r, c };
        c += w;
      }
    });
    return g;
  }
  function anlHead(txt, st) {
    const m = txt.match(HK);
    if (!m) return null;
    const lev = HLEV.indexOf(m[1]);
    st.path = [...st.path.filter(p => !/^Nummer /.test(p) && HLEV.indexOf(p.split(' ')[0]) < lev), m[1] + ' ' + m[2]];
    const rest = txt.slice(m[0].length).trim();
    return el('div', { class: 'gx-ah gx-ah' + lev, 'data-key': keyOf(st.path), 'data-lev': String(lev), 'data-path': st.path.join('|'), 'data-t': m[1] + ' ' + m[2] + (rest ? ' · ' + rest : '') },
      el('span', { class: 'gx-ahk', text: m[1] + ' ' + m[2] }), rest ? el('span', { text: rest }) : null);
  }
  // Anhang, der in "Nummer 1", "Nummer 2" … gegliedert ist (GefStoffV): Überschrift, der Titel folgt in der nächsten Zeile
  function anlNrHead(txt, st) {
    const m = txt.match(/^Nummer (\d+[a-z]?)$/);
    if (!m) return null;
    st.path = [...st.path.filter(p => !/^Nummer /.test(p)), txt];
    return el('div', { class: 'gx-ah gx-ah0', 'data-key': st.path.length > 1 ? keyOf(st.path) : m[1], 'data-nr': m[1], 'data-lev': st.path.length > 1 ? '4' : '0', 'data-path': st.path.join('|'), 'data-t': txt }, el('span', { class: 'gx-ahk', text: txt }));
  }
  const NRROW = /^\d{3,5}[a-z]?$/;
  function anlTable(t, st, nested) {
    const g = anlGrid(t), rows = [...t.rows], cols = Math.max(0, ...g.map(r => r.length));
    const first = r => g[r] && g[r][0] ? g[r][0].td.textContent.replace(/\s+/g, ' ').trim() : '';
    const headRows = t.tHead ? t.tHead.rows.length : /^(?:Nr|lfd)\b/i.test(first(0)) ? 1 : 0;
    const headTxt = rows.slice(0, headRows).map(r => brText(r)).join(' ');
    const nums = rows.filter((r, i) => i >= headRows && NRROW.test(first(i))).length;
    const cap = t.caption && brText(t.caption);
    if (!nested && st.kv && /^Gliederung/.test(brText(rows[0] || t))) return [el('details', { class: 'gx-note gx-gl' }, el('summary', { text: 'Gliederung' }), ...anlTable(t, Object.assign({}, st, { kv: false, path: [] })))];
    if (!nested && nums && cols >= 3 && /^Nr/.test(first(0)) && /Gebühr|Auslage|Höhe|Honorar|Betrag/.test(headTxt)) return anlFees(t, st, g, rows, cols, headRows, cap);
    // Übrige Tabellen: Aufbau behalten, ruhiger gesetzt
    const bare = !headRows && /border:\s*none/.test(t.getAttribute('style') || '');
    const signs = st.slug === VZ && /Zeichen/.test(headTxt);
    const listed = signs || /^(?:Nr|Nummer|lfd|Lfd)/.test(first(0)) || rows.filter((r, i) => /^\d+\.\d/.test(first(i))).length > 2;
    const tab = el('table', { class: 'gx-tab' + (bare ? ' gx-bare' : '') + (signs ? ' gx-signs' : '') });
    const cw = [...t.querySelectorAll(':scope > colgroup > col')].map(c => c.getAttribute('width'));
    if (cw.length === cols && cw.every(x => /%$/.test(x || ''))) tab.append(el('colgroup', {}, ...cw.map(x => { const c = el('col'); c.style.width = x; return c; })));
    const thead = el('thead'), tbody = el('tbody');
    rows.forEach((tr, r) => {
      const row = el('tr'), isHead = r < headRows, full = tr.cells.length === 1 && tr.cells[0].colSpan >= cols && cols > 1;
      if (isHead && signs && r === 0) return; // Zeile "1 2 3"
      for (const td of tr.cells) {
        const al = td.getAttribute('align'), c = el(isHead ? 'th' : 'td', { class: al === 'center' ? 'gx-tc' : al === 'right' || al === 'char' ? 'gx-tr' : null });
        if (td.colSpan > 1) c.colSpan = td.colSpan;
        if (td.rowSpan > 1) c.rowSpan = td.rowSpan;
        const kids = [...td.childNodes].flatMap(k => anlClean(k, st));
        while (kids.length && (kids[0].tagName === 'BR' || (kids[0].nodeType === 3 && !kids[0].data.trim()))) kids.shift();
        c.append(...kids);
        row.append(c);
      }
      if (full && !isHead) {
        const h = anlHead(brText(tr.cells[0]), st);
        if (h) { row.className = 'gx-trh'; row.firstChild.replaceChildren(h); } else if (tr.cells[0].querySelector('span[style*="bold"], span.SP')) row.className = 'gx-trh';
      } else if (!isHead && listed) {
        const nr = first(r).replace(/\.$/, ''), own = g[r][0] && g[r][0].r === r;
        if (own && /^\d+(?:\.\d+)*[a-z]?$/.test(nr)) { row.className = 'gx-ent'; row.dataset.nr = row.dataset.key = nr; row.dataset.path = st.path.join('|'); row.firstChild.classList.add('gx-nol', 'gx-tnr'); }
        if (signs && row.cells[1]) {
          const zs = [...row.cells[1].textContent.matchAll(/Zeichen\s+(\d+(?:\.\d+)?)/g)].map(m => m[1]);
          if (zs.length) row.dataset.z = zs.join(' ');
          row.cells[1].classList.add('gx-nol', 'gx-sign');
        }
      }
      (isHead ? thead : tbody).append(row);
    });
    if (thead.children.length) tab.append(thead);
    tab.append(tbody);
    return [cap ? anlHead(cap, st) || el('div', { class: 'gx-ahx', text: cap }) : null, el('div', { class: 'gx-tabw' }, tab)].filter(Boolean);
  }
  // Kosten- und Vergütungsverzeichnis: je Nummer ein Eintrag mit Tatbestand, Gebühr und Anmerkung
  function anlFees(t, st, g, rows, cols, headRows, cap) {
    const tw = g[0][1] ? Math.min(cols - 2, g[0][1].td.colSpan) : 1, f0 = 1 + tw, out = [], k = cols - f0; // Tatbestand kann mehrere Spalten haben
    if (cap) out.push(anlHead(cap, st) || el('div', { class: 'gx-ahx', text: cap }));
    const label = c => nbsp([...new Set(g.slice(0, headRows).map(r => r[c] && r[c].td).filter(Boolean))].map(brText).join(' '));
    const setCols = e => { if (k > 1) e.style.setProperty('--fees', String(k)); return e; };
    out.push(setCols(el('div', { class: 'gx-fh' }, el('span', { text: label(0) }), el('span', { text: label(1) }), ...Array.from({ length: k }, (x, i) => el('span', { class: 'gx-fg', text: label(i + f0) })))));
    let cur = null;
    rows.forEach((tr, r) => {
      if (r < headRows || !tr.cells.length) return;
      const a = g[r][0];
      const clean = td => [...td.childNodes].flatMap(n => anlClean(n, st));
      if (a.r === r && a.td.colSpan >= cols) {
        cur = null;
        const txt = brText(a.td);
        if (!txt) return;
        const h = anlHead(txt, st);
        if (h) { out.push(h); return; }
        const vb = txt.match(/^(?:Allgemeine\s+)?Vorbemerkung(?:\s+([\d.]+\d|\d))?\s*:?/);
        const kids = clean(a.td);
        if (vb) { // Überschrift und Text in eine Zeile, außer es folgen Absätze
          const i = kids.findIndex(n => n.tagName === 'BR'), nx = i > 0 && kids.slice(i + 1).find(n => n.textContent.trim());
          if (nx && !/^\s*\(\d/.test(nx.textContent)) kids.splice(i, 1);
        }
        const bl = anlBlocks(kids);
        if (vb) out.push(el('div', { class: 'gx-ent gx-vb', 'data-key': 'V' + (vb[1] || ''), 'data-vb': vb[1] || '', 'data-path': st.path.join('|') }, ...bl));
        else if (txt.length < 140 && a.td.getAttribute('align') === 'center') out.push(el('div', { class: 'gx-ah gx-ah4', text: txt }));
        else out.push(...bl);
        return;
      }
      if (a.r === r) {
        const nr = a.td.textContent.replace(/\s+/g, ' ').trim();
        if (nr || !cur) {
          cur = setCols(el('div', { class: 'gx-fe gx-ent', 'data-nr': nr, 'data-key': nr, 'data-path': st.path.join('|') }, el('b', { class: 'gx-fnr gx-nol', text: nr })));
          out.push(cur);
        }
      }
      const parts = [];
      for (let c = 1; c < f0; c++) { const x = g[r][c]; if (x && x.r === r && x.c === c) parts.push(x.td); }
      // "1." und Text in getrennten Spalten: als Aufzählung setzen
      const dots = parts.length === 2 && /^(?:\d+|[a-z])[.)]$/.test(brText(parts[0]));
      const text = dots ? anlBlocks([el('dl', {}, el('dt', { text: brText(parts[0]) }), el('dd', { 'data-nr': brText(parts[0]).replace(/[.)]$/, '') }, ...clean(parts[1])))]) : parts.flatMap(td => anlBlocks(clean(td)));
      const fees = [];
      for (let c = f0; c < cols; c++) {
        const f = g[r][c];
        if (!f || f.r !== r || f.c !== c) continue;
        const kids = clean(f.td);
        while (kids.length && (kids[0].tagName === 'BR' || (kids[0].nodeType === 3 && !kids[0].data.trim()))) kids.shift();
        if (kids.some(n => n.textContent.trim())) { const d = el('div', { class: 'gx-fg' }, ...kids); d.style.gridColumn = (c - f0 + 3) + ' / span ' + f.td.colSpan; fees.push(d); }
      }
      if (!text.length && !fees.length) return;
      const line = el('div', { class: 'gx-ft' + (fees.length || cur.children.length === 1 ? '' : ' gx-an') }, ...text);
      if (text.length) cur.append(line);
      cur.append(...fees);
    });
    return out;
  }
  // Ganze Anlage; ctx.anl: Verweise wie "Nummer 3104" zählen in dieser Anlage
  function renderAnl(body, ctx) {
    const c = body.cloneNode(true), fund = [], out = [];
    c.querySelectorAll('.kommentar_Fundstelle').forEach(x => { fund.push(brText(x)); x.remove(); });
    c.querySelectorAll('dl.footnotes').forEach(x => x.remove());
    const st = { path: [], slug: ctx.slug, kv: isKV(ctx.slug, ctx.file) };
    const flow = nodes => {
      let run = [];
      const flush = () => { out.push(...anlBlocks(run)); run = []; };
      for (const n of nodes) {
        if (n.nodeType === 1 && n.tagName === 'TABLE') { flush(); out.push(...anlTable(n, st)); continue; }
        if (n.nodeType === 1 && /^(DIV|P)$/.test(n.tagName)) {
          flush();
          const mid = /text-align:\s*center/.test(n.getAttribute('style') || ''), h = !n.querySelector('table, dl') && n.textContent.length < 400 && (mid || /^TS/.test(n.className)) && (anlHead(brText(n), st) || (mid && anlNrHead(brText(n), st)));
          if (h) { out.push(h); continue; }
          const nh = out[out.length - 1]; // Titel zu "Nummer 1"
          if (mid && nh && nh.dataset.nr && nh.matches('.gx-ah') && nh.children.length < 2 && !n.querySelector('table, dl') && brText(n) && brText(n).length < 200) { nh.append(el('span', { text: brText(n) })); nh.dataset.t += ' · ' + brText(n); continue; }
          const at = out.length;
          flow([...n.childNodes]);
          if (mid) out.slice(at).forEach(x => x.classList.add('gx-tc'));
          continue;
        }
        run.push(...anlClean(n, st));
      }
      flush();
    };
    flow([...c.childNodes]);
    const box = el('div', {}, ...out);
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      if (!/\d|[IVX]\b|Buchst|Satz/.test(n.data) || n.parentElement.closest('a, .gx-gl, .gx-num, .gx-nol, .gx-ahk, .gx-ah, dt, summary, .gx-fh')) continue;
      const ab = n.parentElement.closest('.gx-abs'), hl = headLaw(n, box);
      n.replaceWith(linkify(nbsp(n.data), Object.assign({}, ctx, { anl: true, abs: ab ? ab.dataset.abs || '' : '' }, hl ? { dflt: hl } : null)));
    }
    if (fund.length) box.append(el('div', { class: 'gx-fund', text: fund.join(' ').replace(/^\(|\)$/g, '') }));
    return [...box.childNodes];
  }
  const renderNorm = (N, ctx) => N.anl ? (N.abs.length ? renderAnl(N.anl, ctx) : []) : N.abs.map(n => renderAbsatz(n, ctx));

  // Verweise auf Anlagen: "Nummer 1.2.2 des Anhangs 1", "Anlage 2 lfd. Nr. 70", "Gebühr 3100", "Vorbemerkung 3 Abs. 4", "Zeichen 325.1"
  const AREF = (() => {
    const AN = '(?:\\d{1,2}[a-z]?|[IVX]{1,5})\\b(?!\\.\\d|\\s\\d{3}\\b)', NV = '\\d+(?:\\.\\d+)*[a-z]?\\b', SEP = '(?:\\s*,\\s*(?:und\\s+|oder\\s+)?|\\s+(?:und|oder|bis|sowie)\\s+)';
    const NLS = NV + '(?:' + SEP + '(?:(?:den\\s+)?Nummern?\\s+)?' + NV + ')*';
    const NUM = '(?:Nummern?|Nrn?\\.|(?:zu\\s+)?lfd\\.\\s?Nrn?\\.|laufenden?\\s+Nummern?)\\s+';
    const UNIT = '(?:Teil|Hauptabschnitt|Abschnitt|Unterabschnitt|Buchstaben?|Tabelle|Spalten?|Ziffer|Absatz|Satz)\\s+(?:\\d+(?:\\.\\d+)*|[IVX]+|[a-z]{1,2})\\b';
    const K = '\\d{3,5}\\b(?![./]\\d)', KL = K + '(?:' + SEP + K + ')*';
    const PATH = '(?:Teil|Hauptabschnitt|Abschnitt|Unterabschnitt)s?\\s+\\d+[a-z]?', PATHS = PATH + '(?:\\s+' + PATH + ')*(?:' + SEP + '\\d+\\b)*';
    const SUF = '\\s+(?:des\\s+|der\\s+)?(?:Kostenverzeichnis(?:ses)?|Vergütungsverzeichnis(?:ses)?|VV|KV)\\b';
    return new RegExp('(?<![A-Za-zÄÖÜäöüß\\d-])(?:' + [
      '(?<bu>(?:(?:' + UNIT + '|' + NUM + NLS + ')\\s+)+)(?:des|der)\\s+(?<bw>Anhangs?|Anlage)\\s+(?<bn>' + AN + ')',
      'Nummern?\\s+(?<b2>\\d+(?:\\.\\d+)+(?:' + SEP + '\\d+(?:\\.\\d+)+)*)\\s+(?:(?:nach|in|aus|im)\\s+)?(?<b2w>Anhang|Anlage)\\s+(?<b2n>' + AN + ')',
      '(?<aw>Anlagen?|Anhangs?|Anhänge[n]?)\\s+(?<an>' + AN + '(?:' + SEP + AN + ')*)(?<at>(?:\\s+(?:' + UNIT + '|' + NUM + NLS + '))*)',
      '(?:(?:Absatz|Abs\\.)\\s+(?<ca>\\d+)\\s+der\\s+)?(?:Anmerkung(?:en)?\\s+zu\\s+(?:der\\s+|den\\s+)?)?(?:Nummern?|Nrn?\\.|Gebühr(?:en)?|Auslagen)\\s+(?<cn>' + KL + ')(?<cs>\\s+(?:Nr\\.|Nummer)\\s+\\d+\\b(?!\\.\\d))?(?<cx>' + SUF + ')?',
      'Vorbemerkung\\s+(?<vn>\\d+(?:\\.\\d+)*)(?:\\s+(?:Abs\\.|Absatz)\\s+(?<va>\\d+))?(?:\\s+(?:Nr\\.|Nummer)\\s+\\d+\\b)?(?<vx>' + SUF + ')?',
      '(?<pn>' + PATHS + ')(?<px>' + SUF + ')?',
      '(?:Zusatz|Verkehrs|Vorschrift|Richt|Gefahr)?[Zz]eichens?\\s+(?<zn>\\d{3}(?:\\.\\d+)?(?:-\\d+)?\\b(?:\\s?„[^“]{2,70}“)?(?:' + SEP + '\\d{3}(?:\\.\\d+)?(?:-\\d+)?\\b(?:\\s?„[^“]{2,70}“)?)*)',
      'Nummern?\\s+(?<en>\\d+(?:\\.\\d+)+[a-z]?\\b(?:' + SEP + '(?:Nummern?\\s+)?\\d+(?:\\.\\d+)+[a-z]?\\b)*)'
    ].join('|') + ')', 'g');
  })();
  // Welches Gesetz? null = eines, das wir nicht kennen, oder eine frühere Fassung
  function anlLaw(rest, ctx) {
    rest = rest.replace(/^(?:\s*\([^()]*\)|\))(?=\s+(?:des|der|zu[rm])\s)/, ''); // "Anhang 2 (Stoffliste …) der Verordnung …"
    if (/^(?:\s+(?:des|der|zu[rm]?)\s+[^,.;]{0,110}?)?\s+in\s+der\s+(?:am|bis|vor)\b/.test(rest)) return { slug: null, len: 0 };
    let m = rest.match(/^\s+(?:der|zur)\s+Verordnung\s+über\s+genehmigungsbedürftige\s+Anlagen/);
    if (m) return { slug: abbrSlug('4. BImSchV'), len: m[0].length };
    m = rest.match(/^\s+(?:der|zur)\s+(\S+)\s+Verordnung\s+zur\s+Durchführung\s+des\s+Bundes-Immissionsschutzgesetzes/);
    if (m) return { slug: ordNum(m[1]) ? abbrSlug(ordNum(m[1]) + '. BImSchV') : null, len: m[0].length };
    m = rest.match(/^\s+(?:der\s+|zur\s+)?(\d+\. BImSchV)\b/);
    if (m) return { slug: abbrSlug(m[1]), len: m[0].length };
    m = rest.match(/^\s+zu\s+(?:§§?|Art(?:ikel|\.))[^.;,]{1,70}?(\s(?:des|der)\s+[A-ZÄÖÜ].*|\s[A-ZÄÖÜ][A-Za-zÄÖÜ]*[A-Z]\b.*)$/); // "Anlage 2 zu Artikel 246a § 1 des Einführungsgesetzes …"
    const r = m ? m[1] : rest.replace(/^\s+zu[rm]?\s+/, ' des ');
    const slug = srefLaw(r, ctx);
    if (slug === ctx.slug && !/^\s+(?:des|der)?\s*dies/.test(r) && /^\s+(?:des|der)\s+(?:[^\s,.;]+\s+){0,3}(?:Verordnung|Richtlinie|Übereinkommens|Abkommens|Gesetzes|Landesgesetzes|Vertrages|Vertrags|Beschlusses|Leitlinien?)\b/.test(r)) return { slug: null, len: 0 };
    return { slug, len: 0 };
  }
  const anlFileOf = (w, n) => (/^Anh/.test(w) ? 'anhang_' : 'anlage_') + n.toLowerCase() + '.html';
  // Fundstellen im Text: { s, e, T } – T = Ziel, null = bewusst kein Verweis
  function anlFind(text, ctx, after) {
    const out = [];
    if (!/Anlage|Anhang|Anhäng|Zeichen|zeichen|Vorbemerkung|verzeichnis|\b[VK]V\b/.test(text) && !KV[ctx.slug] && !ctx.anl) return out;
    AREF.lastIndex = 0;
    let m;
    while ((m = AREF.exec(text))) {
      const G = m.groups, s = m.index, e = s + m[0].length, rest = text.slice(e) + after;
      if (G.cn && /\bI{1,3}\s+$/.test(text.slice(0, s))) continue; // BGBl. 2026 I Nr. 304
      const add = (a, b, T) => out.push({ s: a, e: b, T });
      // mehrere Nummern: jede einzeln verlinken, sonst die ganze Angabe
      const each = (list, from, one, mk) => {
        const xs = [...list.replace(/„[^“]*“/g, q => ' '.repeat(q.length)).matchAll(/\d+(?:\.\d+)*[a-z]?|\b[IVX]+\b/g)];
        if (xs.length < 2) { add(one[0], one[1], mk(xs[0][0])); return; }
        xs.forEach(x => add(from + x.index, from + x.index + x[0].length, mk(x[0])));
      };
      if (G.b2n) { G.bn = G.b2n; G.bw = G.b2w; G.bu = 'Nummer ' + G.b2 + ' '; }
      if (G.bn || G.an) {
        const w = G.bw || G.aw, spec0 = G.bu || G.at || '';
        const law = anlLaw(rest, ctx);
        const own = law.slug === 'bkatv_2013' && /^Anlage/.test(w) ? VZ : law.slug; // im Bußgeldkatalog sind die Anlagen der StVO gemeint
        const nx = spec0.match(/(?:Nummern?|Nrn?\.)\s+([\d][^A-Za-z]*(?:(?:und|oder|bis|sowie|Nummern?)\s+[\d][^A-Za-z]*)*[\da-z]*)/);
        const pt = [...spec0.matchAll(/(Teil|Hauptabschnitt|Abschnitt|Unterabschnitt)\s+(\d+[a-z]?|[IVX]+)/g)].map(x => x[1] + ' ' + x[2]);
        const ns = G.bn ? [G.bn] : [...G.an.matchAll(/\d+[a-z]?|\b[IVX]+\b/g)];
        if (!own) { add(s, e, null); AREF.lastIndex = e; continue; }
        const mk = n => nr => ({ slug: own, file: anlFileOf(w, n), nr, path: pt.length ? pt : null, w: w.replace(/s$/, ''), n });
        if (!G.bn && ns.length > 1) { const at = s + m[0].indexOf(G.an); ns.forEach(x => add(at + x.index, at + x.index + x[0].length, mk(x[0])(null))); }
        else {
          const n = G.bn || ns[0][0];
          if (nx) each(nx[1], s + m[0].indexOf(nx[1]), [s, e + law.len], mk(n)); else add(s, e + law.len, mk(n)(null));
        }
      } else if (G.vn && !s && /^\s*:/.test(rest)) { // Überschrift der Vorbemerkung selbst
      } else if (G.cn || G.vn || G.pn) {
        const suf = G.cx || G.vx || G.px, word = suf || '';
        let slug = KV[ctx.slug] ? ctx.slug : null;
        if (suf) {
          const r = rest.replace(/^\s+zu[rm]\s+/, ' des ').replace(/^\s+(?=(?:GKG|RVG|FamGKG|GNotKG|GvKostG)\b)/, ' des ');
          const l = srefLaw(r, Object.assign({}, ctx, { slug: slug || '-' }));
          slug = KV[l] ? l : l === '-' && /VV|Vergütung/.test(word) ? 'rvg' : null;
        } else {
          if (!slug || (ctx.anl && !isKV(ctx.slug, ctx.file))) slug = null;
          else if (foreignAfter(rest) && !/^\s+(?:RVG|GKG|FamGKG|GNotKG)/.test(rest)) slug = null;
          else if (G.pn && !ctx.anl) slug = null; // in den Paragraphen meint "Abschnitt 1" die Gliederung des Gesetzes
          else if (G.pn && srefLaw(rest, ctx) !== ctx.slug) slug = null;
        }
        if (!slug && ctx.anl && G.cn && !suf && !foreignAfter(rest) && !KV[ctx.slug]) { each(G.cn, s + m[0].indexOf(G.cn), [s, e], nr => ({ slug: ctx.slug, file: ctx.file, nr })); continue; }
        if (!slug) { if (suf) add(s, e, null); else AREF.lastIndex = s + m[0].search(/\s/) + 1; continue; }
        const file = KV[slug][1];
        if (G.cn) each(G.cn, s + m[0].indexOf(G.cn), [s, e], nr => ({ slug, file, nr, abs: G.ca || '', sub: G.cs ? G.cs.match(/\d+/)[0] : '' }));
        else if (G.vn) add(s, e, { slug, file, vb: G.vn, abs: G.va || '' });
        else add(s, e, { slug, file, path: [...G.pn.matchAll(/(Teil|Hauptabschnitt|Abschnitt|Unterabschnitt)s?\s+(\d+[a-z]?)/g)].map(x => x[1] + ' ' + x[2]) });
      } else if (G.zn) {
        if (!VZ_LAWS.has(ctx.slug)) continue;
        const from = s + m[0].indexOf(G.zn);
        each(G.zn.replace(/-\d+/g, q => ' '.repeat(q.length)), from, [s, e], z => ({ slug: VZ, file: vzFile(z), z }));
      } else if (G.en) {
        if (!ctx.anl) { AREF.lastIndex = s + 6; continue; }
        if (foreignAfter(rest) || /(?:TRGS|DIN|ISO|EN|VDI|TA\s\S+|Technischen\s\S+)\s+[\w-]*\s*$/.test(text.slice(0, s))) { add(s, e, null); continue; }
        const b4 = ctx.slug === 'bimschv_5_1993' && abbrSlug('4. BImSchV'); // laut Einleitung Nummern des Anhangs 1 der 4. BImSchV
        each(G.en, s + m[0].indexOf(G.en), [s, e], nr => b4 ? { slug: b4, file: 'anhang_1.html', nr } : { slug: ctx.slug, file: ctx.file, nr });
      }
    }
    return out;
  }
  const hashOf = T => { const k = T.z ? 'Z' + T.z : T.nr || (T.vb ? 'V' + T.vb : T.path ? keyOf(T.path) : ''); return k ? '#nr-' + encodeURIComponent(k) : ''; };
  function anlLink(text, T, ctx) {
    if (!T) return document.createTextNode(text);
    if (ctx.anl && T.slug === ctx.slug && T.file === ctx.file) { const r = el('span', { class: 'gx-iref gx-airef' + (text.length > 24 ? ' gx-long' : ''), text }); r._aref = T; return r; }
    const a = el('a', { href: '/' + T.slug + '/' + T.file + hashOf(T), class: 'gx-ref gx-aref' + (text.length > 24 ? ' gx-long' : ''), text });
    a._aref = T;
    return a;
  }
  // Gemeinte Stelle in der gerenderten Anlage; from: Verweis in derselben Anlage (für "Abschnitt 1" ohne Teil)
  function anlTargets(T, art, from) {
    const q = s => [...art.querySelectorAll(s)];
    let els = [];
    if (T.z) return q('[data-z]').filter(x => x.dataset.z.split(' ').includes(T.z)).slice(0, 1);
    // "Anhang VI Teil 1" ohne eigene Überschrift: Absatz, der so beginnt
    const part = T.path && !q('.gx-ah[data-path]').length ? q('.gx-abs').filter(x => new RegExp('^\\s*' + T.path[T.path.length - 1] + '\\b').test(x.textContent)) : [];
    if (part.length === 1 && T.nr) { const l = [...part[0].querySelectorAll('dd[data-nr]')].filter(x => x.dataset.nr === T.nr); if (l.length === 1) return l; }
    const nh = T.nr && !T.path ? q('.gx-ah[data-nr]').filter(x => x.dataset.nr === T.nr) : [];
    if (nh.length === 1) return nh;
    if (T.nr) {
      els = q('.gx-ent[data-nr]').filter(x => x.dataset.nr === T.nr);
      if (els.length > 1 && T.path) { const l = els.filter(x => T.path.every(p => (x.dataset.path || '').split('|').includes(p))); if (l.length) els = l; }
      if (!els.length) {
        const free = q('dd[data-nr]').filter(x => !x.closest('.gx-ent'));
        els = free.filter(x => x.dataset.nr === T.nr);
        if (!els.length && /\./.test(T.nr)) { // "2.1" als Nummer 1 innerhalb der Nummer 2
          let l = free.filter(x => !x.parentElement.closest('dd'));
          for (const p of T.nr.split('.')) { els = l.filter(x => x.dataset.nr === p); l = els.flatMap(x => [...x.querySelectorAll('dd[data-nr]')].filter(y => y.parentElement.closest('dd') === x)); }
        }
        if (!els.length) els = q('.gx-abs').filter(x => !x.closest('.gx-ent') && new RegExp('^\\s*(?:Nummer\\s+)?' + T.nr.replace(/\./g, '\\.') + '(?:\\.?\\s|\\))').test(x.textContent));
      }
      if (els.length !== 1) return [];
    } else if (T.vb) els = q('.gx-vb').filter(x => x.dataset.vb === T.vb);
    else if (T.path) {
      const cur = from && from.closest('[data-path]') ? from.closest('[data-path]').dataset.path.split('|') : [];
      const last = T.path[T.path.length - 1];
      const hit = q('.gx-ah[data-path]').map(x => ({ x, p: x.dataset.path.split('|') })).filter(({ p }) => p[p.length - 1] === last && T.path.every(k => p.includes(k)));
      const near = p => { let i = 0; while (i < p.length && p[i] === cur[i]) i++; return i; };
      hit.sort((a, b) => near(b.p) - near(a.p));
      if (hit.length > 1 && near(hit[0].p) === near(hit[1].p)) return [];
      els = hit.length ? [hit[0].x] : part.length === 1 ? part : [];
    }
    if (T.abs) els = els.flatMap(x => { const l = [...x.querySelectorAll('.gx-abs')].filter(y => y.dataset.abs === T.abs); return l.length ? l : [x]; });
    if (T.sub) els = els.flatMap(x => { const l = [...x.querySelectorAll('dd[data-nr]')].filter(y => y.dataset.nr === T.sub); return l.length === 1 ? l : [x]; });
    return els;
  }
  const keyTarget = (art, key) => key[0] === 'Z' && /^Z\d/.test(key) ? anlTargets({ z: key.slice(1) }, art) : (l => l.length ? l : /^[\d.]+[a-z]?$/.test(key) ? anlTargets({ nr: key }, art) : [])([...art.querySelectorAll('[data-key]')].filter(x => x.dataset.key === key).slice(0, 1));
  // Verweise ohne Ziel wieder zu Text machen: Anlage gibt es nicht, Verkehrszeichen aufgehoben
  function tidyAnl(root) {
    root.querySelectorAll('a.gx-aref').forEach(async a => {
      const T = a._aref;
      if (!T) return;
      const d = await loadToc(T.slug).catch(() => null);
      if (!d) return;
      let ok = d.some(x => x.f === T.file);
      if (!ok && anlPre.has(T.slug)) { T.file = anlReal(T.slug, T.file); ok = d.some(x => x.f === T.file); if (ok) a.setAttribute('href', '/' + T.slug + '/' + T.file + hashOf(T)); }
      if (ok && T.z) { const n = await normData('/' + T.slug + '/' + T.file); ok = !n || anlTargets(T, artOf(n)).length > 0; }
      if (!ok) a.replaceWith(...a.childNodes);
    });
  }
  const entName = e => { // "Geschäftsgebühr, soweit …" → "Geschäftsgebühr"
    const t = ((e.querySelector('.gx-ft') || e).textContent || '').replace(/\s+/g, ' ').trim(), s = t.split(/[,:;(]|\s(?:für|in|im|soweit|bei|über|nach|gegen|vor)\s/)[0].trim();
    return s.length > 3 && s.length < 46 && /gebühr|pauschale/i.test(s) ? s : '';
  };
  // Inhalt der Vorschau: { t: Titel, nodes }
  function anlPreview(T, d, from) {
    const art = from && from.closest('.gx-art') && T.file === from.closest('.gx-art').dataset.file && T.slug === d.N.slug ? from.closest('.gx-art') : artOf(d);
    const els = anlTargets(T, art, from), e0 = els[0], ent = e0 && e0.closest('.gx-ent');
    const kv = isKV(d.N.slug, d.N.file) && KV[d.N.slug][0], abbr = d.N.lawAbbr;
    const copy = n => { const c = n.cloneNode(true); c.querySelectorAll('a:not(.gx-ext), .gx-iref').forEach(x => x.replaceWith(...x.childNodes)); c.classList.remove('gx-flash', 'gx-hl'); return c; };
    if (!e0) return null;
    if (e0.classList.contains('gx-ah') && e0.dataset.nr) { // Überschriften der Unterabschnitte, sonst die ersten Absätze
      const l = [];
      for (let x = e0.nextElementSibling; x && !x.matches('.gx-ah, .gx-fund'); x = x.nextElementSibling) l.push(x);
      const sub = l.filter(x => x.matches('.gx-abs') && x.textContent.length < 250 && anlTitle(x)), show = sub.length > 1 ? sub : l;
      return { t: d.N.bez + ' Nr. ' + e0.dataset.nr + ' ' + abbr + (e0.children[1] ? ' – ' + e0.children[1].textContent : ''), nodes: sub.length > 1 ? show.slice(0, 10).map(x => el('p', { text: x.textContent.replace(/\s+/g, ' ').trim().replace(/^(\d+(?:\.\d+)+)(?=[^\d\s.])/, '$1 ') })) : show.slice(0, 2).map(copy), more: show.length > (sub.length > 1 ? 10 : 2) };
    }
    if (e0.classList.contains('gx-ah')) {
      const p = e0.dataset.path, rows = [...art.querySelectorAll('.gx-fe, .gx-ah[data-path]')].filter(x => x !== e0 && (x.dataset.path + '|').startsWith(p + '|'));
      return { t: [p.split('|').join(' '), kv || abbr].join(' ') + (e0.children[1] ? ' – ' + e0.children[1].textContent : ''), nodes: rows.slice(0, 10).map(x => el('p', { text: x.classList.contains('gx-fe') ? x.dataset.nr + ' ' + (x.querySelector('.gx-ft') || x).textContent.replace(/\s+/g, ' ').trim().slice(0, 110) : x.dataset.t })), more: rows.length > 10 };
    }
    if (ent && ent.classList.contains('gx-vb')) return { t: 'Vorbemerkung ' + (ent.dataset.vb ? ent.dataset.vb + ' ' : '') + (kv || abbr), nodes: (e0 === ent ? [...ent.children] : [e0]).map(copy) };
    if (ent && ent.classList.contains('gx-fe')) {
      const c = copy(ent), nm = entName(ent);
      c.querySelector('.gx-fnr').remove();
      if (e0 !== ent && T.abs) c.querySelectorAll('.gx-an .gx-abs').forEach(x => { if (x.dataset.abs !== T.abs) x.remove(); });
      return { t: 'Nr. ' + ent.dataset.nr + ' ' + (kv || d.N.bez + ' ' + abbr) + (nm ? ' – ' + nm : ''), nodes: [c] };
    }
    const at = d.N.bez + ' ';
    if (ent && ent.dataset.z) {
      const c = ent.cells[1], img = c.querySelector('img'), name = c.textContent.replace(/\s+/g, ' ').replace(/^.*?Zeichen\s+[\d.]+/, '').trim();
      return { t: 'Zeichen ' + (T.z || ent.dataset.z.split(' ')[0]) + ' StVO' + (name ? ' – ' + name : ''), nodes: [el('div', { class: 'gx-pz' }, img ? copy(img) : '', el('div', {}, ...(ent.cells[2] ? [...copy(ent.cells[2]).childNodes] : [])))] };
    }
    if (ent) {
      const nr = ent.dataset.nr, all = [...art.querySelectorAll('tr.gx-ent')], get = n => all.find(x => x.dataset.nr === n), parts = nr.split('.');
      const line = (x, cls) => { const cs = [...x.cells].slice(1).map(k => copy(k)).filter(k => k.textContent.trim() || k.querySelector('img')); const main = cs.shift(); return el('div', { class: cls || null }, el('b', { text: x.dataset.nr }), el('span', {}, ...(main ? main.childNodes : []), ...cs.flatMap(k => [' · ', el('b', {}, ...k.childNodes)]))); };
      const up = parts.slice(0, -1).map((p, i) => parts.slice(0, i + 1).join('.')).slice(1).map(get).filter(Boolean);
      const down = all.filter(x => x.dataset.nr.startsWith(nr + '.'));
      return { t: at + 'Nr. ' + nr + ' ' + abbr, nodes: [el('div', { class: 'gx-chain' }, ...up.map(x => line(x)), line(ent), ...down.slice(0, 8).map((x, i) => line(x, i ? '' : 'gx-sub')))], more: down.length > 8 };
    }
    return { t: at + (T.nr ? 'Nr. ' + T.nr + ' ' : '') + abbr, nodes: els.map(copy) };
  }

  // ---------- Vorschau ----------
  const cache = new Map();
  let pop = null, popTimer = null, hideTimer = null;

  // Text eines Absatzes für die Vorschau: Aufzählungen und Sätze durch Leerzeichen getrennt, ohne Satzziffern
  function flatText(node) {
    const c = node.cloneNode(true);
    c.querySelectorAll('sup.Rec, .gx-s, .gx-rec').forEach(x => x.replaceWith(' '));
    c.querySelectorAll('dt, dd, tr, td, th, pre, br').forEach(x => { x.before(' '); x.after(' '); });
    return sentGaps(c.textContent.replace(/\s+/g, ' ').trim());
  }
  const PMAX = 700;
  function normData(url) {
    if (!cache.has(url)) cache.set(url, fetchDoc(url).then(doc => {
      const N = parseNorm(doc, url);
      if (!N) return null;
      const nodes = N.abs.filter(n => { const x = flatText(n); return x && x !== '*)'; });
      return { t: (N.bez + ' ' + N.lawAbbr).trim() + (N.tit ? ' – ' + N.tit : ''), N, nodes, abs: nodes.map(flatText) };
    }).catch(() => null));
    return cache.get(url);
  }
  function artOf(d) {
    if (!d.art) { d.art = el('div', { class: 'gx-art', 'data-file': d.N.file }); d.art.append(...(d.N.anl ? renderNorm(d.N, { slug: d.N.slug, file: d.N.file }) : d.nodes.map(n => renderAbsatz(n, { slug: d.N.slug, file: d.N.file })))); }
    return d.art;
  }
  // Langer Absatz, und die zitierte Stelle läge hinter dem Ende der Vorschau: dort beginnen ("(1) … 5. Personen, die …")
  function excerpt(s, t, max) {
    if (s.length <= max) return s;
    const key = t ? flatText(t) : '';
    const i = key ? s.indexOf(key.slice(0, 60)) : -1;
    let at = i >= 0 && i + Math.min(key.length, 300) > max ? i : 0;
    if (at && t.tagName === 'DD' && t.previousElementSibling) { const nr = t.previousElementSibling.textContent.trim() + ' '; if (s.slice(at - nr.length, at) === nr) at -= nr.length; }
    const num = at ? (s.match(/^\(\d+[a-z]?\)\s*/) || [''])[0] + '… ' : '';
    return num + s.slice(at, at + max) + (at + max < s.length ? ' …' : '');
  }
  // Absätze, die die Vorschau zeigt: alle zitierten ("Absatz 2, 3 und 6 Satz 2"), höchstens drei; ohne Angabe die ersten beiden
  function previewParts(a, data) {
    let ts = [];
    try { ts = refTargets(a, artOf(data)); } catch (e) { /* dann nach der Absatzzahl */ }
    const kids = data.art ? [...data.art.children] : [], by = new Map();
    ts.forEach(t => { const k = kids.indexOf(t.classList.contains('gx-abs') ? t : t.closest('.gx-abs')); if (k >= 0 && !by.has(k)) by.set(k, kids[k] === t ? null : t); });
    if (by.size) { const l = [...by].slice(0, 3); return l.map(([k, t]) => excerpt(data.abs[k], t, l.length > 1 ? 400 : PMAX)); }
    const from = (a.dataset.abs || '').split('-')[0], i = from ? data.abs.findIndex(x => x.startsWith('(' + from + ')')) : -1;
    return (i >= 0 ? [data.abs[i]] : data.abs.slice(0, 2)).map(x => excerpt(x, null, PMAX));
  }
  async function preview(a) {
    if (a._aref) { previewAnl(a); return; }
    const url = a._sref ? a.getAttribute('href') : await resolveUrl(new URL(a.getAttribute('href'), location.href).pathname);
    if (url.includes('#')) return; // Stelle in der Gesamtausgabe: keine Vorschau, Klick führt hin
    const data = a._sref || await normData(url);
    if (!data || !a.matches(':hover')) return;
    const shown = a._sref ? data.abs.slice(0, 12) : previewParts(a, data);

    // "Hier öffnen" = in der Spalte, in der der Verweis steht; "daneben" = in der anderen Spalte
    const inRight = !!(viewB && viewB.root.contains(a));
    const here = () => { const v = inRight ? viewB : viewA; closePop(); if (v) v.jump = v.jumpFrom(a); if (inRight) viewB.load(url); else navMain(url); };
    const side = () => { closePop(); if (inRight) navMain(url); else openSplit(url); };
    showPop(a, data.t, shown.map(s => el('p', { text: s })), data.abs.length > shown.length, here, side, inRight);
  }
  async function previewAnl(a) {
    const T = a._aref, base = '/' + T.slug + '/' + T.file;
    const data = await normData(base);
    if (!data || !a.matches(':hover')) return;
    const p = anlPreview(T, data, a) || { t: data.t, nodes: [...artOf(data).children].filter(x => !x.matches('details, .gx-fund, .gx-fh')).slice(0, 3).map(x => { const t = flatText(x), l = t.length <= 260 && x.querySelector('.gx-ext'); return l && flatText(l) === t ? el('p', {}, l.cloneNode(true)) : el('p', { text: t.slice(0, 260) + (t.length > 260 ? ' …' : '') }); }), more: artOf(data).children.length > 3 };
    const url = base + hashOf(T), inRight = !!(viewB && viewB.root.contains(a));
    const here = () => { closePop(); if (a.matches('.gx-iref')) { a.click(); return; } const v = inRight ? viewB : viewA; if (v) v.jump = v.jumpFrom(a); if (inRight) viewB.load(url); else navMain(url); };
    showPop(a, p.t, p.nodes, p.more, here, () => { closePop(); if (inRight) navMain(url); else openSplit(url); }, inRight, true);
  }
  function showPop(a, title, nodes, more, here, side, inRight, wide) {
    const sideLabel = inRight ? 'Links daneben öffnen' : (viewB ? 'Rechts daneben öffnen' : 'Daneben öffnen');

    closePop();
    pop = el('div', { class: 'gx-pop' + (wide ? ' gx-pop-anl' : ''), role: 'dialog' },
      el('div', { class: 'gx-pop-t', text: title }),
      ...nodes,
      more ? el('p', { class: 'gx-pop-more', text: '…' }) : null,
      el('div', { class: 'gx-pop-acts' },
        el('button', { type: 'button', class: 'gx-pop-side', text: 'Hier öffnen', onclick: here }),
        el('button', { type: 'button', class: 'gx-pop-side', text: sideLabel, onclick: side })));
    pop.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    pop.addEventListener('mouseleave', () => { hideTimer = setTimeout(closePop, 200); });
    document.body.append(pop);
    const r = a.getBoundingClientRect();
    const w = pop.offsetWidth;
    let left = Math.min(Math.max(8, r.left), innerWidth - w - 8);
    let top = r.bottom + 8;
    if (top + pop.offsetHeight > innerHeight - 8) top = Math.max(8, r.top - pop.offsetHeight - 8);
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }

  function closePop() { if (pop) { pop.remove(); pop = null; } }

  // ---------- Normsprung ----------
  // Hauptansicht wechseln, ohne die Seite neu zu laden (Zurück/Vor des Browsers funktioniert weiter)
  const NORM_RE = /^\/[^/]+\/(?:__|art_|anlage|anhang)[^/]*\.html(?:#nr-[^#]*)?$/i; // #nr-…: Stelle in einer Anlage
  function navMain(url, fromHistory) {
    return resolveUrl(url).then(u => {
      if (PLAIN || (u.includes('#') && !u.includes('#nr-')) || !NORM_RE.test(u)) { location.href = u; return; }
      if (!fromHistory && u !== location.pathname + location.hash) history.pushState({ gx: 1 }, '', u);
      viewA.load(u);
    });
  }
  function jumpUrl(q, defSlug) {
    q = q.trim().replace(/§/g, ' ').replace(/\s+/g, ' ').trim();
    if (!q) return null;
    const lawOf = t => { t = t.replace(/^(sgb)\s+([ivx]+)$/i, (m, x, r) => x + ' ' + romNum(r.toUpperCase())); return slugForAbbr(t) || null; };
    // "3104 vv", "1210 kv gkg", "vorbemerkung 3 vv", "zeichen 325.1", "anlage 1 rvg"
    let am = q.match(/^(?:(?:verkehrs)?zeichen|vz)\s*(\d{3}(?:\.\d+)?)(?:\s+stvo)?$/i);
    if (am) return '/' + VZ + '/' + vzFile(am[1]) + '#nr-Z' + am[1];
    if ((am = q.match(/^(anlage|anhang)\s+(\d+[a-z]?|[ivx]+)(?:\s+(?:nr\.?|nummer)\s*([\d.]+[a-z]?))?(?:\s+(.+))?$/i))) {
      const sl = am[4] ? lawOf(am[4]) : defSlug;
      return sl ? '/' + sl + '/' + anlFileOf(/^anh/i.test(am[1]) ? 'Anhang' : 'Anlage', am[2]) + (am[3] ? '#nr-' + am[3] : '') : null;
    }
    if ((am = q.match(/^(?:nr\.?\s*|(vorbemerkung|vorbem\.?|vorb\.?)\s*)?(\d[\d.]*)\s*(vv|kv)?(?:\s+(\S+))?$/i)) && (am[1] || !/\./.test(am[2]))) {
      const sl = am[4] ? lawOf(am[4]) : am[3] ? (/vv/i.test(am[3]) ? 'rvg' : KV[defSlug] && defSlug !== 'rvg' ? defSlug : 'gkg_2004') : defSlug;
      if (KV[sl] && (am[1] || am[3] || +am[2] >= (sl === 'gvkostg' ? 100 : 200))) return '/' + sl + '/' + KV[sl][1] + '#nr-' + (am[1] ? 'V' : '') + am[2];
    }
    // ganzes Gesetz ("sgb 5", "kwg")
    const whole = lawOf(q);
    if (whole && (!LAWIDX || LAWIDX.slugs.has(whole))) return '/' + whole + '/index.html';
    let num = null, sub = null, isArt = false;
    const rest = [];
    for (const p of q.split(' ')) {
      if (/^(art\.?|artikel)$/i.test(p)) { isArt = true; continue; }
      if (/^\d+[a-z]?$/i.test(p) && !num) num = p.toLowerCase();
      else if (/^\d+[a-z]?$/i.test(p) && !sub && !rest.length) sub = p.toLowerCase();
      else rest.push(p);
    }
    let slug = defSlug;
    if (rest.length) slug = lawOf(rest.join(' ')) || rest[0].toLowerCase();
    if (!slug) return null;
    if (sub && (isArt || ART_LAWS.has(slug))) return normUrl(slug, sub, true, num);
    return num ? normUrl(slug, num, isArt) : '/' + slug + '/index.html';
  }

  // ---------- Aufbau ----------
  const REV = Object.fromEntries(Object.entries(LAWS).map(([k, v]) => [v, k]));
  function parseNorm(doc, url) {
    const h1 = doc.querySelector('.jnheader h1');
    const body = doc.querySelector('.jnhtml');
    if (!h1 || (!body && !h1.querySelector('.jnenbez'))) return null;
    const slug = url.split('/').filter(Boolean).slice(-2)[0];
    let lawName = h1.childNodes[0] ? h1.childNodes[0].textContent.trim() : slug.toUpperCase();
    let lawAbbr = (lawName.match(/\(([^)]+)\)\s*$/) || [])[1];
    const la = lawAbbr && lawAbbr.match(/^(.+?)\s+[-–—]\s+((?:\d+\.\s)?[A-ZÄÖÜ][A-Za-zÄÖÜäöü-]*[A-ZÄÖÜ][A-Za-z]*)$/); // "(Rechtsanwaltsvergütungsgesetz - RVG)"
    if (la) { lawAbbr = la[2]; lawName = la[1] + ' (' + la[2] + ')'; }
    if (!lawAbbr) { lawAbbr = REV[slug] || slug.toUpperCase(); lawName += ' (' + lawAbbr + ')'; }
    const pick = sel => { const a = doc.querySelector(sel); return a ? new URL(a.getAttribute('href'), location.origin + url).pathname : null; };
    const file = url.split('/').pop(), anl = isAnl(file) && body, te = h1.querySelector('.jnentitel');
    const at = isAnl(file) ? anlTit(te ? brText(te) : '') : null;
    return {
      url, slug, file, lawName, lawAbbr, anl, zu: at ? at.zu : '',
      bez: ((h1.querySelector('.jnenbez') || {}).textContent || '').trim(),
      tit: at ? at.tit : ((te || {}).textContent || '').trim(),
      abs: anl ? (emptyAbs(body) && !body.querySelector('img') ? [] : [body]) : body ? [...body.querySelectorAll(':scope > div > .jurAbsatz')].filter(n => !emptyAbs(n)) : [],
      notes: body ? [...body.querySelectorAll('dl.footnotes dd')].map(dd => dd.cloneNode(true)) : [],
      prev: pick('#blaettern_zurueck a'), next: pick('#blaettern_weiter a')
    };
  }

  // Grenzen der kleinsten Gliederungseinheit um Index i (aufeinanderfolgende Normen ohne Überschrift dazwischen)
  function groupBounds(d, i) {
    let a = i, b = i;
    while (a - 1 >= 0 && d[a - 1].h == null) a--;
    while (b + 1 < d.length && d[b + 1].h == null) b++;
    return [a, b];
  }
  function headingBefore(d, i) {
    for (let k = i - 1; k >= 0; k--) if (d[k].h != null) return d[k];
    return null;
  }

  // ---------- Ansichten ----------
  // Eine Ansicht = Inhaltsverzeichnis + Normenstrom + Pfeile. Links die Hauptansicht (Seite), rechts optional eine zweite.
  // Ohne Angabe gilt die linke (einzige) Ansicht; die rechte merkt sich ihre eigene Wahl und beginnt mit "Norm"
  const modeKey = v => (v && !v.isMain ? 'gx-mode2' : 'gx-mode');
  const MODE = v => { const m = store(modeKey(v)); if (!m && v && !v.isMain) return 'norm'; return m === 'norm' || m === 'gesetz' ? m : 'abschnitt'; };
  let viewA = null, viewB = null, activeView = null;
  // zuletzt benutzte Ansicht: dorthin gehen Tasten und die Gesetze der oberen Leiste
  const setActive = v => { activeView = v; };
  const MAC = /Mac/.test(navigator.platform || '');
  const ALT = MAC ? '⌥' : 'Alt';
  if (MAC) {
    document.documentElement.classList.add('gx-mac');
    // Klick auf die gezeichneten Pfeile (oberste und unterste 16 px des Scrollbalkens)
    document.addEventListener('mousedown', e => {
      const b = e.target;
      if (e.button || !b.matches || !b.matches('.gx-main, .gx-toc, .gx-home') || b.offsetWidth - b.clientWidth < 10) return;
      const r = b.getBoundingClientRect();
      if (e.clientX < r.right - 15) return;
      const dir = e.clientY < r.top + 16 ? -1 : e.clientY > r.bottom - 16 ? 1 : 0;
      if (!dir) return;
      e.preventDefault();
      b.dispatchEvent(new WheelEvent('wheel', { deltaY: 0 })); // gilt wie Scrollen von Hand
      b.scrollBy({ top: dir * 60, behavior: 'smooth' });
    }, true);
  }

  function createView(isMain) {
    const v = { isMain, url: null, N: null, prevTarget: null, nextTarget: null, userScrolled: false, loadId: 0 };
    const wKey = isMain ? 'gx-nav-w' : 'gx-nav2-w';
    const hKey = isMain ? 'gx-nav-hidden' : 'gx-nav2-hidden';
    v.crumb = el('div', { class: 'gx-crumb' });
    // Pfad klebt im Verzeichnis oben, damit dessen Scrollbalken bis zur Linie hinaufreicht
    v.toc = el('div', { class: 'gx-toc' }, v.crumb, '…');
    v.root = el('section', { class: 'gx-view' + (isMain ? ' gx-view-a' : ' gx-view-b') });
    const w = parseInt(store(wKey), 10);
    if (store(hKey) === '1') v.root.classList.add('gx-nav-hidden');
    // Links: Inhaltsverzeichnis links, Griff an dessen rechtem Rand. Rechts: gespiegelt.
    const setNav = x => { v.nav.style.width = 'min(' + x + 'px,calc(100% - 380px))'; };
    const g = grip(isMain ? 'gx-grip' : 'gx-grip gx-grip-l', setNav, ev => Math.max(200, Math.min(v.root.getBoundingClientRect().width - 380, Math.round(isMain
      ? ev.clientX - v.root.getBoundingClientRect().left
      : v.root.getBoundingClientRect().right - ev.clientX))), wKey);
    v.nav = el('nav', { class: 'gx-nav', 'aria-label': 'Inhaltsverzeichnis' }, g, v.toc);
    if (w >= 200) setNav(w);
    v.stream = el('div', { class: 'gx-stream' });
    v.main = el('div', { class: 'gx-main' }, v.stream);
    // unterer Rand der mitlaufenden Kopfzeile (Umschalter, Abschnitt): dort beginnt der sichtbare Text
    v.topY = () => v.main.getBoundingClientRect().top + v.bars.offsetHeight;
    v.mainWrap = el('div', { class: 'gx-mainwrap' }, v.main);
    v.toggleNav = () => {
      store(hKey, v.root.classList.toggle('gx-nav-hidden') ? '1' : '0');
      const cur = v.toc.querySelector('.gx-cur'); if (cur) v.showRow(v.toc, cur);
    };

    // Kopf über den Normen: Inhaltsverzeichnis · Gesetz (mittig) · Suche – rechts gespiegelt.
    v.lawEl = el('a', { class: 'gx-vlaw', href: '#' });
    v.input = el('input', { 'aria-label': 'Paragraph, Gesetz oder Stichwort', title: PLAIN ? null : 'Paragraph, Gesetz oder Stichwort (' + ALT + ' + Enter öffnet rechts daneben)', placeholder: HOME ? 'Paragraph, Gesetz oder Stichwort' : null, spellcheck: 'false', autocomplete: 'off' });
    // Trefferliste unter dem Suchfeld
    v.sres = el('div', { class: 'gx-sres' + (isMain ? ' gx-sres-r' : ''), role: 'listbox' });
    v.sres.hidden = true;
    let sTimer = null, sId = 0, sItems = [], sActive = -1, sTerms = [], sLaw = null;
    const sHide = () => { v.sres.hidden = true; sActive = -1; };
    const sSet = i => { sItems.forEach((x, k) => x.classList.toggle('gx-sact', k === i)); sActive = i; if (sItems[i]) sItems[i].scrollIntoView({ block: 'nearest' }); };
    // right: ⌥/Alt öffnet den Treffer in der rechten Ansicht
    const sOpen = (a, right) => {
      if (!a) return;
      sHide(); v.leaveSearch();
      if (a._law) { openLaw(a._law, right); return; }
      if (right && !PLAIN) { openSplit(a.getAttribute('href'), false, sTerms); return; }
      v.pendingQ = sTerms; a.click();
    };
    // Gesetz öffnen: Übersichtsseite; in der Parallelansicht die erste Norm laut Inhaltsverzeichnis
    const openLaw = async (slug, right) => {
      v.input.value = '';
      if (!viewB && (!right || PLAIN)) { location.href = '/' + slug + '/index.html'; return; }
      let d = null;
      try { d = await loadToc(slug); } catch (e) { /* ohne Verzeichnis */ }
      const first = d && d.find(x => x.f);
      const u = first ? '/' + slug + '/' + first.f : '/' + slug + '/index.html';
      if (right && !PLAIN && NORM_RE.test(u)) openSplit(u);
      else if (NORM_RE.test(u)) v.go(u); else if (isMain) location.href = u;
    };
    const runSearch = async () => {
      const val = v.input.value.trim();
      if (/\d/.test(val) || val.replace(/"/g, '').length < 2) { sHide(); return; }
      await lawIndex();
      const { laws, exact } = /"/.test(val) ? { laws: [], exact: false } : lawMatches(val);
      const lawItems = laws.map(l => {
        const a = el('a', { class: 'gx-sitem gx-slaw', href: '/' + l.slug + '/index.html', role: 'option' },
          el('span', { class: 'gx-stitle' }, l.label ? el('b', { text: l.label + ' ' }) : '', l.title || (l.label ? '' : l.slug)),
          el('span', { class: 'gx-ssnip', text: 'Gesetz öffnen' }));
        a._law = l.slug;
        return a;
      });
      sLaw = v.N ? v.N.slug : lawSlug;
      const { terms, slug } = parseQuery(val, sLaw);
      const id = ++sId;
      if (!slug) { // Startseite: Stichwort ohne Gesetz
        if (document.activeElement !== v.input) return;
        sTerms = []; sItems = lawItems; sActive = -1;
        sItems.forEach((a, k) => { a.addEventListener('mousedown', e => { e.preventDefault(); sOpen(a, e.altKey); }); a.addEventListener('mousemove', () => sSet(k)); });
        v.sres.replaceChildren(...(lawItems.length ? [el('div', { class: 'gx-shead', text: lawItems.length === 1 ? 'Gesetz' : 'Gesetze' }), ...lawItems] : []),
          ...(exact ? [] : [el('div', { class: 'gx-shead' + (lawItems.length ? ' gx-shead2' : ''), text: 'Im Gesetz suchen: Kürzel anhängen, zB „' + val.replace(/"/g, '') + ' bgb“' })]));
        v.sres.hidden = false;
        return;
      }
      let hits = [];
      if (!exact && terms.length && val.replace(/"/g, '').length >= 3) {
        if (!ftMem.has(slug)) { v.sres.replaceChildren(el('div', { class: 'gx-shead', text: 'Gesetz wird geladen …' })); v.sres.hidden = false; }
        try { hits = await searchLaw(slug, terms); } catch (e) { hits = null; }
      }
      if (id !== sId || document.activeElement !== v.input) return;
      if (!lawItems.length && hits && !hits.length && (exact || val.replace(/"/g, '').length < 3)) { sHide(); return; }
      sTerms = terms;
      const abbr = REV[slug] || (v.N && v.N.slug === slug ? v.N.lawAbbr : slug.toUpperCase());
      const head = hits == null ? 'Suche nicht möglich (keine Gesamtausgabe)' : !hits.length ? 'Keine Treffer in ' + abbr
        : hits.length + ' Treffer in ' + abbr + (hits.length > 60 ? ' · die ersten 60' : '');
      const hitItems = (hits || []).slice(0, 60).map(({ n }) => el('a', { class: 'gx-sitem', href: '/' + slug + '/' + n.file, role: 'option' },
        el('span', { class: 'gx-stitle' }, el('b', { text: nbsp(n.bez.replace(/^Art\s+/, 'Art. ')) + ' ' }), hlText(n.tit, terms)),
        el('span', { class: 'gx-ssnip' }, snippet(n.text, terms))));
      sItems = [...lawItems, ...hitItems];
      sItems.forEach((a, k) => { a.addEventListener('mousedown', e => { e.preventDefault(); sOpen(a, e.altKey); }); a.addEventListener('mousemove', () => sSet(k)); });
      const showHits = !exact && val.replace(/"/g, '').length >= 3 && (!lawItems.length || (hits && hits.length));
      v.sres.replaceChildren(...(lawItems.length ? [el('div', { class: 'gx-shead', text: lawItems.length === 1 ? 'Gesetz' : 'Gesetze' }), ...lawItems] : []),
        ...(showHits ? [el('div', { class: 'gx-shead' + (lawItems.length ? ' gx-shead2' : ''), text: head }), ...hitItems] : []));
      v.sres.hidden = false; v.sres.scrollTop = 0; sActive = -1;
    };
    v.input.addEventListener('input', () => { clearTimeout(sTimer); sTimer = setTimeout(runSearch, 250); });
    v.input.addEventListener('focus', () => {
      if (sItems.length && sLaw !== (v.N ? v.N.slug : lawSlug)) { sItems = []; runSearch(); return; } // inzwischen anderes Gesetz
      if (sItems.length && !/\d/.test(v.input.value)) v.sres.hidden = false; });
    v.input.addEventListener('blur', () => setTimeout(sHide, 120));
    v.input.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.altKey && !PLAIN) {
        e.preventDefault();
        if (!/\d/.test(v.input.value)) { if (!v.sres.hidden && sItems.length) sOpen(sItems[Math.max(0, sActive)], true); else runSearch(); return; }
        const u = jumpUrl(v.input.value, v.N ? v.N.slug : lawSlug);
        if (!u) return;
        v.input.value = ''; v.leaveSearch();
        if (NORM_RE.test(u)) openSplit(u); else openLaw(u.split('/')[1], true);
        return;
      }
      if (v.sres.hidden || !sItems.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); sSet(Math.min(sItems.length - 1, sActive + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sSet(Math.max(0, sActive - 1)); }
      else if (e.key === 'Escape') { sHide(); }
    });
    const form = el('form', { class: 'gx-search', role: 'search', onsubmit: e => {
      e.preventDefault();
      if (!/\d/.test(v.input.value)) { if (!v.sres.hidden && sItems.length) sOpen(sItems[Math.max(0, sActive)]); else runSearch(); return; }
      // "823 bgb" springt; eine Zahl allein bleibt im Gesetz der Ansicht
      const u = jumpUrl(v.input.value, v.N ? v.N.slug : lawSlug);
      if (!u) { if (HOME) toast('Bitte das Gesetz ergänzen, zB „' + v.input.value.trim() + ' bgb“'); return; }
      if (NORM_RE.test(u)) { v.go(u); v.input.value = ''; v.leaveSearch(); }
      else if (isMain && !viewB) location.href = u;
      else { v.leaveSearch(); openLaw(u.split('/')[1]); }
    } }, icon('search'), v.input, el('kbd', { text: '/' }), v.sres);
    // Das Feld geht an Ort und Stelle auf (aus dem kleinen Feld bzw. der Lupe heraus), der Rest wird abgedunkelt
    let scrim = null;
    v.openSearch = () => {
      if (!PLAIN && !scrim) {
        const t = (form.offsetWidth ? form : sBtn).getBoundingClientRect(), s = v.root.getBoundingClientRect();
        const fromRight = t.left + t.width / 2 > s.left + s.width / 2;
        const w = Math.min(560, s.width - 32, Math.max(380, fromRight ? t.right - s.left - 16 : s.right - t.left - 16));
        const left = Math.max(s.left + 16, Math.min(s.right - w - 16, fromRight ? t.right - w : t.left));
        form.style.width = w + 'px'; form.style.left = left + 'px'; form.style.top = t.top + t.height / 2 - 20 + 'px';
        scrim = el('div', { class: 'gx-scrim', onclick: () => v.leaveSearch() });
        document.body.append(scrim);
        form.classList.add('gx-sopen');
        if (form.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) form.animate([{ left: t.left + 'px', width: t.width + 'px' }, { left: left + 'px', width: w + 'px' }], { duration: 170, easing: 'cubic-bezier(.2,.7,.2,1)' });
      }
      v.input.focus(); v.input.select();
    };
    // nach dem Öffnen eines Treffers: Feld verlassen und schließen (nicht nur über blur, das fehlt in Fenstern ohne Fokus)
    v.leaveSearch = () => { v.input.blur(); v.closeSearch(); };
    v.closeSearch = () => {
      if (!scrim) return;
      scrim.remove(); scrim = null;
      form.classList.remove('gx-sopen'); form.style.width = form.style.left = form.style.top = '';
    };
    form.addEventListener('click', e => { if (e.target.closest('svg, kbd') || e.target === form) v.input.focus(); });
    v.input.addEventListener('focus', () => { if (!PLAIN && !scrim) v.openSearch(); });
    window.addEventListener('resize', () => { if (scrim) v.leaveSearch(); });
    v.input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== v.input) v.closeSearch(); }, 120));
    const sBtn = el('button', { type: 'button', class: 'gx-pbtn gx-sbtn', 'aria-label': 'Suche öffnen', title: 'Paragraph, Gesetz oder Stichwort', onclick: () => v.openSearch() }, icon('search'), el('kbd', { text: '/' }));
    const tocBtn = el('button', { type: 'button', class: 'gx-pbtn', 'aria-label': 'Inhaltsverzeichnis ein- oder ausblenden', title: 'Inhaltsverzeichnis', onclick: v.toggleNav }, icon('list'));
    const side = (cls, ...k) => el('div', { class: 'gx-cside ' + cls }, ...k);
    v.cbar = el('div', { class: 'gx-cbar' },
      isMain ? side('gx-cl', tocBtn, sBtn) : side('gx-cl', el('button', { type: 'button', class: 'gx-pbtn', 'aria-label': 'Rechte Ansicht schließen', title: 'Schließen', onclick: closeSplit }, icon('x'))),
      el('div', { class: 'gx-cmid' }, v.lawEl),
      isMain ? side('gx-cr', form) : side('gx-cr', sBtn, tocBtn, form));
    // Darunter: Abschnitt mit Pfeilen
    v.prevArrow = el('a', { class: 'gx-gnav gx-off', href: '#' }, icon('left'));
    v.nextArrow = el('a', { class: 'gx-gnav gx-off', href: '#' }, icon('right'));
    v.groupLabel = el('span', { class: 'gx-glabel' });
    v.gbar = el('div', { class: 'gx-gbar' }, v.prevArrow, v.groupLabel, v.nextArrow);
    // Umschalter Norm / Abschnitt / Gesamt
    v.mbar = el('div', { class: 'gx-mbar' }, modeSeg(v));
    // beide stehen im Scrollbereich und bleiben oben kleben, damit der Scrollbalken bis zur Linie hinaufreicht
    v.bars = el('div', { class: 'gx-bars' }, v.mbar, v.gbar);
    v.main.prepend(v.bars);
    v.col = el('div', { class: 'gx-col' }, v.cbar, v.mainWrap);
    // Das Suchfeld hat eine feste Breite am rechten Rand; nur in sehr schmalen Fenstern bleibt die Lupe. --sb: Breite des Scrollbalkens
    if (!PLAIN && typeof ResizeObserver === 'function') new ResizeObserver(() => {
      v.root.classList.toggle('gx-slim', v.col.clientWidth < 700);
      const sb = v.main.offsetWidth - v.main.clientWidth + 'px';
      if (v.col.style.getPropertyValue('--sb') !== sb) v.col.style.setProperty('--sb', sb);
    }).observe(v.col);

    if (!isMain) {
      const setPane = x => { v.root.style.flexBasis = x + 'px'; };
      const paneW = parseInt(store('gx-pane-w'), 10);
      if (paneW >= 420) setPane(paneW);
      v.root.append(grip('gx-pgrip', setPane, ev => Math.max(420, Math.min(innerWidth - 420, Math.round(innerWidth - ev.clientX))), 'gx-pane-w'));
      // Alle Links in der rechten Ansicht bleiben in der rechten Ansicht
      v.root.addEventListener('click', e => {
        const a = e.target.closest && e.target.closest('a[href]');
        if (!a || e.metaKey || e.ctrlKey || e.shiftKey || !v.root.contains(a)) return;
        if (a === v.lawEl) return; // Gesetzesname öffnet das Original-Inhaltsverzeichnis
        e.preventDefault();
        if (a.classList.contains('gx-off')) return;
        closePop();
        const href = a.getAttribute('href');
        if (href && href !== '#') { const j = v.jumpFrom(a); resolveUrl(new URL(href, location.origin + (v.url || '/')).pathname).then(u => { v.jump = j; v.load(u + (/#nr-/.test(href) ? href.slice(href.indexOf('#')) : '')); }); }
      });
    }
    v.root.append(el('div', { class: 'gx-vbody' }, v.nav, v.col));

    const markScroll = () => { v.userScrolled = true; };
    v.main.addEventListener('wheel', markScroll, { passive: true });
    v.main.addEventListener('touchmove', markScroll, { passive: true });
    v.root.addEventListener('pointerdown', () => { setActive(v); }, true);
    v.root.addEventListener('focusin', () => { setActive(v); });

    v.go = url => { if (!url) return; if (isMain) navMain(url); else v.load(url); };
    v.setTargets = (p, n, pl, nl) => {
      v.prevTarget = p; v.nextTarget = n;
      [[v.prevArrow, p, pl], [v.nextArrow, n, nl]].forEach(([ar, href, label]) => {
        ar.href = href || '#'; ar.classList.toggle('gx-off', !href);
        if (label) { ar.setAttribute('aria-label', label); ar.title = label; } else { ar.removeAttribute('title'); }
      });
    };
    v.toCurrent = () => {
      if (v.userScrolled || !v.article) return;
      const t = v.focus && v.article.contains(v.focus) ? v.focus : v.article;
      const off = t === v.article ? 16 : Math.round(v.main.clientHeight / 3);
      v.main.scrollTop = Math.max(0, t.getBoundingClientRect().top - v.topY() + v.main.scrollTop - off);
      settle('main', v.main, () => (v.userScrolled || !t.isConnected ? null : t.getBoundingClientRect().top - v.topY() - off));
    };
    // Außerhalb des Fensters kennt der Browser Höhen nur geschätzt. Nach einem Sprung deshalb einige Bilder lang nachstellen,
    // bis die Zielstelle ruhig liegt. err liefert die Abweichung in px (null = abbrechen).
    const settling = {};
    const settle = (key, box, err) => {
      const id = settling[key] = (settling[key] || 0) + 1;
      let left = 30, calm = 0;
      const step = () => {
        if (settling[key] !== id || !left--) return;
        const e = err();
        if (e === null) return;
        const before = box.scrollTop;
        if (Math.abs(e) > 1) box.scrollTop += e;
        calm = Math.abs(box.scrollTop - before) < 1 ? calm + 1 : 0; // auch am Anfang und Ende des Gesetzes ist Schluss
        if (calm < 4) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    // Zeile im Verzeichnis ins obere Drittel holen, sofern sie nicht schon zu sehen ist
    v.showRow = (toc, row) => {
      const err = () => {
        if (!row.isConnected || !toc.clientHeight) return null;
        const tr = toc.getBoundingClientRect(), rr = row.getBoundingClientRect(), top = tr.top + v.crumb.offsetHeight;
        return rr.top < top || rr.bottom > tr.bottom ? rr.top - top - toc.clientHeight / 3 : 0;
      };
      const e = err(); if (e) toc.scrollTop += e;
      settle('toc', toc, err);
    };

    // oberste sichtbare Norm im Strom
    v.topFile = () => {
      const secs = [...v.stream.querySelectorAll(':scope > [data-file]')];
      const top = v.topY() + 90;
      const s = secs.find(x => x.getBoundingClientRect().bottom > top);
      return s && s.dataset.file;
    };
    // Sprung per Tastatur: innerhalb der Ansicht ohne neuen Verlaufseintrag
    v.keyJump = url => {
      const inStream = v.stream.querySelector(':scope > [data-file="' + url.split('/').pop() + '"]');
      if (!inStream) { v.go(url); return; }
      if (isMain) history.replaceState(history.state, '', url);
      v.load(url).then(() => {
        // im Gesamtmodus die Abschnittsüberschrift über der Norm mit zeigen
        let h = inStream.previousElementSibling, first = null;
        while (h && h.classList.contains('gx-ghead')) { first = h; h = h.previousElementSibling; }
        if (!first) return;
        const err = () => (v.userScrolled || !first.isConnected ? null : first.getBoundingClientRect().top - v.topY() - 16);
        v.main.scrollTop += err() || 0;
        settle('main', v.main, err);
      });
    };

    // Sprung über einen Verweis (Abschnitts- und Gesamtansicht): Ziel hervorheben, daneben bleibt ein Knopf zurück zum Verweis
    v.jumpFrom = a => {
      v.aim = a._aref || null;
      const art = a.matches('.gx-ref') && a.closest('.gx-art');
      if (!art || !v.N || MODE(v) === 'norm') return null;
      const file = art.dataset.file, b = v.lastJump;
      return { a, from: { url: '/' + v.N.slug + '/' + file, i: [...art.querySelectorAll('a.gx-ref')].indexOf(a), text: a.textContent, name: art.dataset.bez + ' ' + (art.dataset.law || '') },
        prev: b && b.to === '/' + v.N.slug + '/' + file ? b : null };
    };
    v.arrive = j => {
      const art = v.article;
      if (art._n && v.fill) v.fill(art);
      const run = () => {
        if (v.article !== art) return;
        let els;
        if (j.ret) {
          const refs = [...art.querySelectorAll('a.gx-ref')], r = refs[j.from.i];
          els = [r && r.textContent === j.from.text ? r : refs.find(x => x.textContent === j.from.text)].filter(Boolean);
        } else els = refTargets(j.a, art);
        v.focus = els[0] || null;
        v.userScrolled = false; v.toCurrent();
        if (els.length) flash(els);
        const rec = j.ret ? j.prev : j; // nach dem Rückweg gilt wieder der Sprung davor
        v.root.querySelectorAll('.gx-back-x').forEach(b => b.remove());
        v.lastJump = rec;
        if (!rec) return;
        rec.to = v.url;
        const first = j.ret ? refTargets(rec.a, art)[0] : els[0];
        const org = rec.from.url.split('/')[1] === v.N.slug && v.stream.querySelector('[data-file="' + rec.from.url.split('/').pop() + '"]');
        const label = 'Zurück zum Verweis in ' + rec.from.name;
        const back = el('button', { class: 'gx-back gx-back-x', type: 'button', title: label, 'aria-label': label,
          text: !org || org === art ? '←' : org.compareDocumentPosition(art) & Node.DOCUMENT_POSITION_FOLLOWING ? '↑' : '↓', onclick: ev => {
            ev.stopPropagation(); back.remove();
            v.jump = { ret: true, from: rec.from, prev: rec.prev };
            v.go(rec.from.url);
          } });
        placeBack(back, art, first ? first.getBoundingClientRect().top - art.getBoundingClientRect().top : 14);
      };
      // Nachbarnormen der Abschnittsansicht laden noch: kurz warten
      let n = 0;
      const wait = () => { if (v.article !== art) return; if (!art.querySelector('.gx-loading') || n++ > 60) run(); else setTimeout(wait, 100); };
      wait();
    };

    // Stelle in einer Anlage ("3104") anspringen und hervorheben
    v.toKey = key => {
      const T = v.aim, els = T && hashOf(T) === '#nr-' + encodeURIComponent(key) ? anlTargets(T, v.article) : keyTarget(v.article, key);
      v.aim = null;
      if (!els.length) return;
      v.focus = els[0]; v.userScrolled = false; v.toCurrent(); flash(els); if (v.anlSpy) v.anlSpy();
    };
    // Gliederung und Nummern der geöffneten Anlage unter ihrem Eintrag im Inhaltsverzeichnis; die Zeile der obersten sichtbaren Stelle ist markiert
    v.anlToc = () => {
      v.toc.querySelectorAll('.gx-sub').forEach(x => x.remove());
      v.anlSpy = null;
      const art = v.article, N = v.N;
      if (!art || !isAnl(art.dataset.file)) return;
      const base = '/' + N.slug + '/' + art.dataset.file, own = [...v.toc.querySelectorAll('.gx-n')].find(x => x.getAttribute('href') === base);
      if (!own) return;
      const marks = [...art.querySelectorAll('.gx-ah[data-key], .gx-fe, tr.gx-ent')].filter(x => x.matches('.gx-ah') || (x.closest('.gx-signs') ? x.dataset.z : (x.dataset.nr.match(/\./g) || []).length < 2));
      if (marks.length < 3) return;
      const tops = marks.filter(x => x.matches('.gx-ah')).map(x => +x.dataset.lev), min = Math.min(...tops);
      const rows = marks.map(x => {
        const href = base + '#nr-' + encodeURIComponent(x.dataset.key);
        const go = e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); v.focus = x; v.userScrolled = false; v.toCurrent(); if (v.anlSpy) v.anlSpy(); if (isMain) history.replaceState(history.state, '', href); };
        let r;
        if (x.matches('.gx-ah')) { const lv = 1 + Math.min(2, [...new Set(tops)].filter(t => t < +x.dataset.lev).length); r = el('a', { class: 'gx-g gx-sub gx-l' + (tops.length ? lv : 1), href, text: x.dataset.t, title: x.dataset.t, onclick: go }); }
        else {
          const c = x.matches('tr') ? [...x.cells].slice(1).find(k => k.textContent.trim()) : x.querySelector('.gx-ft'), t = c ? brText(c) : '', z = x.dataset.z;
          const name = z ? t.replace(/^.*Zeichen\s+[\d.]+\s*/, '') : t;
          if (z || x.matches('.gx-fe') || !/^\d+$/.test(x.dataset.nr) || !x.querySelector('b')) r = el('a', { class: 'gx-n gx-sub', href, title: (z ? 'Zeichen ' + z : x.dataset.nr) + ' ' + name, onclick: go }, el('span', { class: 'gx-no', text: z ? 'Z ' + z.split(' ')[0] : x.dataset.nr }), name.slice(0, 90));
          else r = el('a', { class: 'gx-g gx-sub gx-l2', href, text: x.dataset.nr + ' · ' + t, onclick: go });
        }
        return r;
      });
      own.after(...rows);
      let cur = -1;
      v.anlSpy = () => {
        if (v.article !== art || !art.isConnected) return;
        const top = v.topY() + 24, f = !v.userScrolled && v.focus && v.focus.closest('.gx-fe, .gx-ah, tr.gx-ent');
        let lo = 0, hi = marks.length - 1;
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (marks[mid].getBoundingClientRect().top <= top) lo = mid; else hi = mid - 1; }
        if (f && marks.includes(f)) lo = marks.indexOf(f);
        if (lo === cur) return;
        if (cur >= 0) rows[cur].classList.remove('gx-cur', 'gx-gcur');
        cur = lo;
        rows[cur].classList.add(rows[cur].matches('.gx-g') ? 'gx-gcur' : 'gx-cur');
        v.showRow(v.toc, rows[cur]);
        const p = (marks[cur].dataset.path || '').split('|').filter(Boolean);
        v.crumb.textContent = [N.lawAbbr, art.dataset.bez, ...p].join(' › '); v.crumb.title = '';
      };
      v.anlSpy();
    };
    let anlRaf = 0;
    v.main.addEventListener('scroll', () => { if (v.anlSpy && !anlRaf) anlRaf = requestAnimationFrame(() => { anlRaf = 0; if (v.anlSpy) v.anlSpy(); }); }, { passive: true });

    // Norm laden und anzeigen (Hauptansicht: aus der Seite selbst)
    v.load = async (url, doc, force) => {
      const at = decodeURIComponent((url.match(/#nr-(.+)$/) || (doc && isMain && location.hash.match(/^#nr-(.+)$/)) || [])[1] || '');
      url = url.replace(/#.*$/, '');
      const jump = v.jump; v.jump = null;
      const q = v.pendingQ; v.pendingQ = null;
      // Norm steht schon in der angezeigten Abschnittsansicht: nur dorthin springen
      const file = url.split('/').pop();
      const sib = !force && v.N && MODE(v) !== 'norm' && v.N.slug === url.split('/').filter(Boolean)[0] && v.stream.querySelector('[data-file="' + file + '"]');
      if (sib) {
        if (v.article) v.article.classList.remove('gx-cur-norm');
        sib.classList.add('gx-cur-norm');
        v.article = sib; v.url = url;
        v.focus = markQuery(sib, q);
        if (isMain) document.title = sib.dataset.title || document.title;
        else sessionStorage.setItem('gx-pane', url);
        v.userScrolled = false; v.toCurrent();
        if (MODE(v) === 'gesetz' && v.syncToc) v.syncToc(file);
        if (sib._n && v.fill) v.fill(sib);
        v.anlToc();
        if (jump) v.arrive(jump); else if (at) v.toKey(at);
        return;
      }
      v.syncToc = null; v.stepNorm = null; v.fill = null;
      const id = ++v.loadId;
      v.userScrolled = false;
      await lawIndex(); // Gesamtverzeichnis (aus dem Speicher sofort da)
      if (id !== v.loadId) return;
      if (!isMain) { sessionStorage.setItem('gx-pane', url); v.root.classList.add('gx-has'); v.stream.replaceChildren(el('p', { class: 'gx-phint', text: '…' })); }
      let N;
      try { N = parseNorm(doc || await fetchDoc(url), url); } catch (e) { N = null; }
      if (id !== v.loadId) return;
      if (!N) { v.stream.replaceChildren(el('p', { class: 'gx-phint', text: 'Diese Norm konnte nicht geladen werden.' })); return; }
      v.url = url; v.N = N;
      const ctx = { slug: N.slug, file: N.file };
      { // Name darf gekürzt werden, das Kürzel in Klammern bleibt immer stehen
        const m = N.lawName.match(/^(.*?)\s*(\([^()]*\))\s*$/) || [null, N.lawName, ''];
        v.lawEl.replaceChildren(el('span', { class: 'gx-vname', text: m[1] }), el('span', { class: 'gx-vfull', text: m[2] }), el('span', { class: 'gx-vshort', text: '(' + lawLabel(N.slug, N.lawAbbr) + ')' }));
        v.lawEl.title = N.lawName;
      }
      v.lawEl.href = '/' + N.slug + '/index.html';
      noteRecent(N.slug, N.lawAbbr);
      drawLawBar();
      if (isMain) document.title = (N.bez + ' ' + N.lawAbbr).trim() + (N.tit ? ' – ' + N.tit : '');
      v.article = el('article', { class: 'gx-art gx-cur-norm' + (N.abs.length ? '' : ' gx-gone'), 'data-file': N.file, 'data-bez': N.bez, 'data-law': N.lawAbbr, 'data-title': (N.bez + ' ' + N.lawAbbr).trim() + (N.tit ? ' – ' + N.tit : '') },
        normHead(N.bez, N.lawAbbr, N.tit, null, N.zu, N.slug),
        el('div', { class: 'gx-text' }, ...renderNorm(N, ctx)));
      if (N.notes.length) v.article.append(notesEl(N.notes));
      v.stream.replaceChildren(v.article);
      v.main.scrollTop = 0;
      v.focus = isMain ? flashTarget(v.article, location.hash) : null;
      if (q) { v.focus = markQuery(v.article, q) || v.focus; v.toCurrent(); }
      tidyRefs(v.article, N.slug);
      markDefs(v.article, N.slug, N.lawAbbr);
      if (v.focus) v.toCurrent();
      if (jump) v.arrive(jump); else if (at) v.toKey(at);
      v.setTargets(N.prev, N.next);
      v.crumb.textContent = N.lawAbbr;
      v.groupLabel.textContent = '';

      let d;
      try { d = await loadToc(N.slug); } catch (e) {
        v.toc.replaceChildren(v.crumb, el('a', { class: 'gx-n', href: '/' + N.slug + '/index.html', text: 'Inhaltsverzeichnis öffnen' }));
        return;
      }
      if (id !== v.loadId) return;
      const mode = MODE(v);
      const base = '/' + N.slug + '/';
      if (d.some(x => x.g)) {
        const l = d.filter(x => x.f), k = l.findIndex(x => x.f === N.file);
        if (k >= 0) { N.prev = l[k - 1] ? base + l[k - 1].f : null; N.next = l[k + 1] ? base + l[k + 1].f : null; v.setTargets(N.prev, N.next); }
      }
      const toc = el('div', { class: 'gx-toc' });
      const stack = [];
      const rows = [];
      let curCrumb = null, curIdx = -1;
      d.forEach((it, idx) => {
        let node;
        if (it.h != null) {
          const k = kindOf(it.h);
          if (it.top) stack.length = 0;
          // gleiche Ebene oder deren Unter-Ebene (z. B. Untertitel, wenn ein neuer Titel kommt) schließen
          const i = stack.findIndex(s => s.k === k || s.k.toLowerCase() === 'unter' + k.toLowerCase());
          if (i >= 0) stack.length = i;
          stack.push({ k, h: it.h, n: it.n });
          let first = null;
          for (let j = idx + 1; j < d.length; j++) if (d[j].f) { first = d[j].f; break; }
          node = el(first ? 'a' : 'div', { class: 'gx-g gx-l' + Math.min(stack.length, 3), href: first ? base + first : undefined, title: it.n || it.h, text: it.n ? it.h + ' · ' + it.n : it.h });
        } else {
          // "§ 253" und Titel optisch trennen
          const parts = [null, ...splitEntry(it.x)];
          node = el('a', { href: base + it.f, class: 'gx-n', title: it.x }, el('span', { class: 'gx-no', text: nbsp(parts[1]) }), parts[2]);
          if (it.f === N.file) { curCrumb = stack.slice(); curIdx = idx; }
        }
        rows[idx] = node;
        toc.append(node);
      });
      toc.prepend(v.crumb);
      v.toc.replaceWith(toc); v.toc = toc;
      // Im Gesetz-Modus: Verzeichnis, Pfad und Pfeile der Norm anpassen, die gerade oben steht
      v.syncToc = file => {
        const k = d.findIndex(x => x.f === file);
        if (k < 0 || v.syncedFile === file) return;
        v.syncedFile = file;
        rows.forEach(r => { if (r.classList.contains('gx-cur')) { r.classList.remove('gx-cur'); r.removeAttribute('aria-current'); } });
        rows[k].classList.add('gx-cur'); rows[k].setAttribute('aria-current', 'page');
        v.showRow(toc, rows[k]);
        const st = [];
        for (let j = 0; j < k; j++) if (d[j].h != null) {
          const kk = kindOf(d[j].h);
          if (d[j].top) st.length = 0;
          const i = st.findIndex(x => x.k === kk || x.k.toLowerCase() === 'unter' + kk.toLowerCase());
          if (i >= 0) st.length = i;
          st.push({ k: kk, h: d[j].h, n: d[j].n });
        }
        v.crumb.textContent = [N.lawAbbr, ...st.map(x => x.h)].join(' › ');
        v.crumb.title = st.map(x => x.h + (x.n ? ' – ' + x.n : '')).join('\n');
        const last = st[st.length - 1];
        v.groupLabel.textContent = last ? [last.h, last.n].filter(Boolean).join(' · ') : N.lawAbbr;
        v.setTargets(...v.secTargets(k));
      };
      v.syncedFile = null;
      // Beginn des vorigen / nächsten Abschnitts (Pfeile, ←/→)
      v.secTargets = k => {
        const [a0, b0] = groupBounds(d, k);
        const lab = (j, pre) => { const h = headingBefore(d, j); return pre + ': ' + (h ? h.h + (h.n ? ' · ' + h.n : '') : splitEntry(d[j].x)[0]); };
        let p = -1;
        if (k > a0 && MODE(v) === 'gesetz') p = a0;
        else { let i = a0 - 1; while (i >= 0 && !d[i].f) i--; if (i >= 0) p = groupBounds(d, i)[0]; }
        let q = b0 + 1; while (q < d.length && !d[q].f) q++;
        if (q >= d.length) q = -1;
        return [p >= 0 ? base + d[p].f : null, q >= 0 ? base + d[q].f : null,
          p >= 0 ? lab(p, p === a0 ? 'Anfang dieses Abschnitts' : 'Vorheriger Abschnitt') : null, q >= 0 ? lab(q, 'Nächster Abschnitt') : null];
      };
      // ↑/↓: genau eine Norm zurück / vor
      v.stepNorm = dir => {
        const cur = v.userScrolled ? (v.topFile() || v.article.dataset.file) : v.article.dataset.file;
        const k = d.findIndex(x => x.f === cur);
        if (k < 0) return;
        let j = k + dir; while (j >= 0 && j < d.length && !d[j].f) j += dir;
        if (j < 0 || j >= d.length) return;
        v.keyJump(base + d[j].f);
      };
      if (curCrumb) {
        v.crumb.textContent = [N.lawAbbr, ...curCrumb.map(s => s.h)].join(' › ');
        v.crumb.title = curCrumb.map(s => s.h + (s.n ? ' – ' + s.n : '')).join('\n');
      }
      if (curIdx < 0) return;

      const short = f => { const x = d.find(i => i.f === f); return x ? splitEntry(x.x)[0] : null; };
      const [ga, gb] = groupBounds(d, curIdx);
      let hIdx = -1; for (let k = ga - 1; k >= 0; k--) if (d[k].h != null) { hIdx = k; break; }
      let grp = hIdx >= 0 ? d[hIdx] : null;
      if (grp && grp.top) grp = { h: ga === gb ? '' : grp.h, n: '' };
      const sec = /^Art/.test(d[ga].x) ? 'Art. ' : /^An/.test(d[ga].x) ? '' : '§§ ';
      const range = ga === gb ? short(d[ga].f) : !sec ? splitEntry(d[ga].x)[0].split(' ').slice(1).join(' ') + '–' + splitEntry(d[gb].x)[0].split(' ').slice(1).join(' ') : sec + d[ga].x.split(' ')[1] + '–' + splitEntry(d[gb].x)[0].split(/\s+/).pop();
      v.groupLabel.textContent = [grp && grp.h, grp && grp.n, range].filter(Boolean).join(' · ');

      // Hervorhebung im Inhaltsverzeichnis: im Abschnittsmodus der Abschnitt, sonst die Norm
      let focusEl;
      if (mode === 'abschnitt') {
        for (let k = ga; k <= gb; k++) rows[k].classList.add('gx-in');
        if (hIdx >= 0) { rows[hIdx].classList.add('gx-gcur'); focusEl = rows[hIdx]; } else focusEl = rows[ga];
      } else {
        rows[curIdx].classList.add('gx-cur'); rows[curIdx].setAttribute('aria-current', 'page');
        focusEl = rows[curIdx];
      }
      if (focusEl) { toc.scrollTop = focusEl.offsetTop - toc.offsetTop - toc.clientHeight / 3; v.showRow(toc, focusEl); }

      if (mode === 'abschnitt') {
        let i = ga - 1; while (i >= 0 && d[i].h != null) i--;
        let j = gb + 1; while (j < d.length && d[j].h != null) j++;
        const pIdx = i >= 0 ? groupBounds(d, i)[0] : -1;
        const nIdx = j < d.length ? j : -1;
        const lab = (k, pre) => { const h = headingBefore(d, k); return pre + ': ' + (h ? h.h + (h.n ? ' · ' + h.n : '') : short(d[k].f)); };
        v.setTargets(pIdx >= 0 ? base + d[pIdx].f : null, nIdx >= 0 ? base + d[nIdx].f : null,
          pIdx >= 0 ? lab(pIdx, 'Vorheriger Abschnitt') : null, nIdx >= 0 ? lab(nIdx, 'Nächster Abschnitt') : null);
        loadGroup(v, d, curIdx, ga, gb, N, id);
      } else if (mode === 'gesetz') {
        v.syncToc(N.file);
        loadWhole(v, N, id);
      } else {
        const pl = N.prev && short(N.prev.split('/').pop()), nl = N.next && short(N.next.split('/').pop());
        v.setTargets(N.prev, N.next, pl ? 'Vorherige Norm: ' + pl : null, nl ? 'Nächste Norm: ' + nl : null);
        v.groupLabel.textContent = (N.anl ? [N.bez, N.tit] : [grp && grp.h, grp && grp.n]).filter(Boolean).join(' · ') || N.lawAbbr;
      }
      v.anlToc();
    };
    return v;
  }

  // Alle Normen der kleinsten Gliederungseinheit (z. B. Titel 2: §§ 320–326) untereinander
  async function loadGroup(v, d, curIdx, a, b, N, id) {
    const MAX = 40;
    a = Math.max(a, curIdx - MAX);
    b = Math.min(b, curIdx + MAX);
    const files = d.slice(a, b + 1).map(x => x.f);
    if (files.length < 2) return;
    const base = '/' + N.slug + '/';

    const boxes = [];
    const slots = files.map(f => {
      if (f === N.file) { boxes.push(null); return null; }
      const entry = d.find(x => x.f === f);
      const [eb, et] = splitEntry(entry.x);
      const gone = /^\(?weggefallen\)?$|^\(?aufgehoben\)?$/i.test(et.trim());
      const sec = el('section', { class: 'gx-art gx-sib' + (gone ? ' gx-gone' : ''), 'data-file': f, 'data-bez': eb, 'data-law': N.lawAbbr, 'data-title': eb + ' ' + N.lawAbbr + ' – ' + et },
        normHead(eb, N.lawAbbr, et, base + f, isAnl(f) ? anlTit(entry.x.slice(eb.length)).zu : '', N.slug),
        gone ? null : el('div', { class: 'gx-text gx-loading', text: '…' }));
      boxes.push(sec);
      return gone ? null : { f, sec };
    });
    const curPos = files.indexOf(N.file);
    boxes.slice(0, curPos).forEach(b => v.article.before(b));
    let anchor = v.article;
    boxes.slice(curPos + 1).forEach(b => { anchor.after(b); anchor = b; });
    v.toCurrent();

    const todo = slots.filter(Boolean);
    let i = 0;
    const worker = async () => {
      while (i < todo.length && id === v.loadId) {
        const s = todo[i++];
        try {
          const n = parseNorm(await fetchDoc(base + s.f), base + s.f);
          if (!n || !n.abs.length) { s.sec.classList.add('gx-gone'); s.sec.querySelector('.gx-loading').remove(); continue; }
          const ctx = { slug: n.slug, file: n.file };
          s.sec.querySelector('.gx-loading').replaceWith(el('div', { class: 'gx-text' }, ...renderNorm(n, ctx)));
          tidyRefs(s.sec, n.slug);
          markDefs(s.sec, n.slug, N.lawAbbr);
        } catch (e) {
          s.sec.querySelector('.gx-loading').textContent = 'Konnte nicht geladen werden.';
        }
        v.toCurrent();
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    v.toCurrent();
  }

  // Ganzes Gesetz untereinander (aus der Gesamtausgabe); Text wird erst kurz vor dem Sichtbarwerden gesetzt
  async function loadWhole(v, N, id) {
    let doc;
    try { doc = await loadGA(N.slug); } catch (e) { doc = null; }
    if (id !== v.loadId) return;
    if (!doc) { v.stream.prepend(el('p', { class: 'gx-phint', text: 'Für dieses Gesetz gibt es keine Gesamtausgabe.' })); return; }
    const base = '/' + N.slug + '/';
    const out = [];
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      fill(e.target);
    }), { root: v.main, rootMargin: '1500px 0px' });
    const fill = sec => {
      const n = sec._n; if (!n) return; sec._n = null;
      const an = isAnl(sec.dataset.file) && n.querySelector('.jnhtml');
      const abs = an ? (emptyAbs(an) && !an.querySelector('img') ? [] : [an]) : [...n.querySelectorAll('.jnhtml > div > .jurAbsatz')].filter(x => !emptyAbs(x));
      const ph = sec.querySelector('.gx-loading');
      if (!abs.length) { sec.classList.add('gx-gone'); if (ph) ph.remove(); return; }
      const ctx = { slug: N.slug, file: sec.dataset.file };
      ph.replaceWith(el('div', { class: 'gx-text' }, ...(an ? renderAnl(an, ctx) : abs.map(x => renderAbsatz(x, ctx)))));
      tidyRefs(sec, N.slug);
      markDefs(sec, N.slug, N.lawAbbr);
    };
    v.fill = sec => { io.unobserve(sec); fill(sec); };
    let art = null;
    for (const n of doc.querySelectorAll('.jnnorm')) {
      const be = n.querySelector('.jnenbez');
      if (!be) {
        // Gliederungsüberschrift (Buch, Abschnitt, Titel …)
        const h = n.querySelector('h2, h3');
        const t = h ? [...h.querySelectorAll('span')].map(x => x.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean) : [];
        if (!t.length) continue;
        const m = t[0].match(/^Art\.?\s*(\S+)$/); if (m) art = m[1];
        out.push(el('div', { class: 'gx-ghead' + (h.tagName === 'H3' ? ' gx-ghead-sub' : '') }, el('span', { class: 'gx-ghk', text: t[0] }), t[1] ? el('span', { text: t.slice(1).join(' ') }) : null));
        continue;
      }
      let bez = be.textContent.replace(/\s+/g, ' ').trim();
      let file = normFile(bez);
      if (/^Art/.test(bez)) art = null;
      else if (art && /^§\s*\S+$/.test(bez)) { file = 'art_' + art + '__' + bez.replace(/^§\s*/, '') + '.html'; bez = 'Art ' + art + ' ' + bez; }
      if (!file) continue;
      file = anlReal(N.slug, file);
      if (file === N.file) { out.push(v.article); continue; }
      const te = n.querySelector('.jnentitel'), tit = te ? brText(te) : '';
      const len = (n.querySelector('.jnhtml') || n).textContent.length;
      const ph = el('div', { class: 'gx-text gx-loading' });
      ph.style.minHeight = Math.min(4000, Math.round(len / 90) * 24 + 8) + 'px';
      const sec = el('section', { class: 'gx-art gx-sib', 'data-file': file, 'data-bez': bez, 'data-law': N.lawAbbr, 'data-title': bez + ' ' + N.lawAbbr + (tit ? ' – ' + tit : '') },
        normHead(bez, N.lawAbbr, tit, base + file, '', N.slug), ph);
      sec._n = n;
      out.push(sec);
    }
    if (!out.includes(v.article)) return;
    v.stream.replaceChildren(...out);
    v.toCurrent();
    out.forEach(x => { if (x._n) io.observe(x); });
    // Nachbarn sofort, damit die Lage um die aktuelle Norm stabil ist
    const i = out.indexOf(v.article);
    out.slice(Math.max(0, i - 3), i + 4).forEach(x => { if (x._n) { io.unobserve(x); fill(x); } });
    v.toCurrent();
    // beim Scrollen: oberste sichtbare Norm im Verzeichnis markieren
    const secs = out.filter(x => x.dataset && x.dataset.file);
    let raf = 0;
    const spy = () => {
      raf = 0;
      if (id !== v.loadId) { v.main.removeEventListener('scroll', onScroll); return; }
      if (document.body.classList.contains('gx-resizing')) return; // beim Ziehen der Breite nicht mitrechnen
      const top = v.topY() + 90;
      let lo = 0, hi = secs.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (secs[mid].getBoundingClientRect().bottom < top) lo = mid + 1; else hi = mid; }
      if (secs[lo] && v.syncToc) v.syncToc(secs[lo].dataset.file);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(spy); };
    v.main.addEventListener('scroll', onScroll, { passive: true });
  }

  // Umschalter Norm / Abschnitt / Gesamtansicht für eine Ansicht
  function modeSeg(v) {
    const defs = [['norm', 'Norm', 'Nur die aufgerufene Norm'], ['abschnitt', 'Abschnitt', 'Alle Normen der Gliederungseinheit'], ['gesetz', 'Gesamt', 'Das ganze Gesetz untereinander']];
    const btns = defs.map(([m, text, title]) => el('button', { type: 'button', title, text, onclick: () => {
      if (m === MODE(v)) return;
      store(modeKey(v), m);
      document.querySelectorAll('.gx-seg').forEach(x => x._sync());
      if (v.url) v.load(v.url, null, true);
    } }));
    const seg = el('div', { class: 'gx-seg', role: 'group', 'aria-label': 'Anzeige' }, ...btns);
    seg._sync = () => btns.forEach((b, k) => b.setAttribute('aria-pressed', String(MODE(v) === defs[k][0])));
    seg._sync();
    return seg;
  }

  function openSplit(url, restoring, terms) {
    if (!viewB) {
      if (!restoring) store('gx-nav2-hidden', '0'); // beim Öffnen steht das Verzeichnis immer da
      viewB = createView(false);
      document.querySelector('.gx-views').append(viewB.root);
      document.body.classList.add('gx-split');
      const b = document.querySelector('.gx-splitbtn'); if (b) b.setAttribute('aria-pressed', 'true');
    }
    setActive(viewB);
    viewB.pendingQ = terms || null;
    viewB.load(url || viewA.url || location.pathname); // ohne Ziel: dieselbe Norm wie links
  }
  const lawBaseOf = v => '/' + (v.N ? v.N.slug : lawSlug) + '/';
  function closeSplit() {
    [viewA, viewB].forEach(v => v && v.closeSearch());
    if (viewB) viewB.root.remove();
    viewB = null; setActive(viewA);
    document.body.classList.remove('gx-split'); drawLawBar();
    const b = document.querySelector('.gx-splitbtn'); if (b) b.setAttribute('aria-pressed', 'false');
    sessionStorage.removeItem('gx-pane');
  }

  function build(src) {
    const N = parseNorm(src || document, location.pathname);
    if (!N) return;

    // Altes Layout entfernen
    document.querySelectorAll('link[rel="stylesheet"], style').forEach(n => { if (n !== hide) n.remove(); });
    document.documentElement.lang = 'de';
    applyTheme();
    document.head.append(el('style', { text: CSS }));

    // Dokument vor dem Umbau sichern (die Hauptansicht liest daraus)
    const srcDoc = src || document.cloneNode(true);
    viewA = createView(true);
    setActive(viewA);

    // Obere Leiste: nur Einstellungen, die für beide Seiten gelten
    const splitBtn = el('button', { class: 'gx-hbtn gx-splitbtn', type: 'button', 'aria-pressed': 'false', 'data-tip': 'Parallelansicht', 'aria-label': 'Parallelansicht', onclick: () => (viewB ? closeSplit() : openSplit(null)) },
      icon('columns'));
    const { themeBtn, syncTheme } = themeButton();
    const optWrap = optionsButton(() => [viewA, viewB].forEach(v => { if (v && v.url) v.load(v.url, null, true); }));
    const header = el('header', { class: 'gx-head' },
      el('div', { class: 'gx-head-l' }, el('a', { class: 'gx-hbtn gx-homebtn', href: '/index.html', 'data-tip': 'Startseite', 'aria-label': 'Startseite' }, icon('home')), splitBtn),
      lawBar = el('nav', { class: 'gx-hlaws', 'aria-label': 'Gesetze' }),
      el('div', { class: 'gx-head-r' }, feedbackBtn(), themeBtn, optWrap, tourButton('norm'), viewSwitch(true)));

    document.body.replaceChildren(header, el('div', { class: 'gx-views' }, viewA.root));
    document.body.className = 'gx' + (store('gx-cite') === '1' ? ' gx-cite' : '');
    syncTheme();
    document.title = (N.bez + ' ' + N.lawAbbr).trim() + (N.tit ? ' – ' + N.tit : '');

    docCache.set(location.pathname, Promise.resolve(srcDoc));
    viewA.load(location.pathname, srcDoc);
    window.addEventListener('popstate', () => { if (NORM_RE.test(location.pathname)) navMain(location.pathname + (/^#nr-/.test(location.hash) ? location.hash : ''), true); });

    // Normeninterne Verweise: gemeinte Stelle einfärben
    let hl = [];
    document.body.addEventListener('mouseover', e => {
      const r = e.target.closest && e.target.closest('.gx-iref');
      if (!r) return;
      hl.forEach(x => x.classList.remove('gx-hl'));
      hl = irefTargets(r);
      hl.forEach(x => x.classList.add('gx-hl'));
    });
    document.body.addEventListener('mouseover', e => {
      const a = e.target.closest && e.target.closest('.gx-art a.gx-ref');
      const v = a && [viewA, viewB].find(x => x && x.root.contains(a));
      if (!v || !v.N || MODE(v) === 'norm') return;
      const [slug, file] = new URL(a.getAttribute('href'), location.href).pathname.split('/').filter(Boolean);
      const sec = slug === v.N.slug && file && v.stream.querySelector('[data-file="' + file + '"]');
      if (!sec || sec.querySelector('.gx-loading')) return;
      hl.forEach(x => x.classList.remove('gx-hl'));
      hl = refTargets(a, sec);
      hl.forEach(x => x.classList.add('gx-hl'));
    });
    document.body.addEventListener('mouseout', e => {
      const r = e.target.closest && e.target.closest('.gx-iref, a.gx-ref');
      if (!r) return;
      hl.forEach(x => x.classList.remove('gx-hl'));
      hl = [];
    });
    // Klick: zur gemeinten Stelle springen; dort bleibt ein Knopf, der zum Verweis zurückführt
    document.body.addEventListener('click', e => {
      const r = e.target.closest && e.target.closest('.gx-iref');
      if (!r) return;
      const t = irefTargets(r);
      const art = r.closest('.gx-art');
      if (!t.length || !art || t.some(x => x.contains(r))) return;
      e.preventDefault();
      document.querySelectorAll('.gx-back:not(.gx-back-x)').forEach(b => b.remove());
      const first = t[0];
      const up = r.getBoundingClientRect().top < first.getBoundingClientRect().top;
      const back = el('button', { class: 'gx-back', type: 'button', title: 'Zurück zum Verweis', 'aria-label': 'Zurück zum Verweis', text: up ? '↑' : '↓', onclick: ev => {
        ev.stopPropagation(); back.remove();
        r.scrollIntoView({ block: 'center', behavior: 'smooth' }); flash([r]);
      } });
      placeBack(back, art, first.getBoundingClientRect().top - art.getBoundingClientRect().top);
      first.scrollIntoView({ block: 'center', behavior: 'smooth' });
      flash(t);
    });

    // Vorschau bei Hover
    document.body.addEventListener('mouseover', e => {
      const a = e.target.closest && e.target.closest('a.gx-ref, .gx-airef');
      if (!a) return;
      clearTimeout(popTimer); clearTimeout(hideTimer);
      popTimer = setTimeout(() => preview(a), 250);
    });
    document.body.addEventListener('mouseout', e => {
      const a = e.target.closest && e.target.closest('a.gx-ref, .gx-airef');
      if (!a) return;
      clearTimeout(popTimer);
      hideTimer = setTimeout(closePop, 200);
    });
    // ⌥-Klick auf einen Verweis links öffnet ihn rechts
    document.body.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a');
      if (!a) return;
      if (a.classList.contains('gx-off')) { e.preventDefault(); return; }
      if (e.altKey && viewA.root.contains(a) && a.matches(".gx-ref, .gx-n, .gx-g")) {
        e.preventDefault(); closePop();
        resolveUrl(new URL(a.getAttribute('href'), location.href).pathname).then(u => openSplit(u + (a._aref ? hashOf(a._aref) : '')));
        return;
      }
      // Normlinks in der Hauptansicht ohne Neuladen öffnen (⌘/Strg/⇧ behalten ihr übliches Verhalten)
      if (viewA.root.contains(a) && a !== viewA.lawEl && !e.metaKey && !e.ctrlKey && !e.shiftKey && a.getAttribute('href') && a.getAttribute('href') !== '#') {
        const u = new URL(a.getAttribute('href'), location.href);
        if (u.host === location.host && NORM_RE.test(u.pathname) && (!u.hash || /^#nr-/.test(u.hash))) { e.preventDefault(); closePop(); viewA.jump = viewA.jumpFrom(a); navMain(u.pathname + u.hash); }
      }
    });

    // Zitat kopieren
    document.body.addEventListener('click', e => {
      const mark = e.target.closest && document.body.classList.contains('gx-cite') && e.target.closest('.gx-art .gx-s, .gx-art .gx-num, .gx-art dt, .gx-art .gx-fnr, .gx-art .gx-tnr');
      if (!mark) return;
      const c = citeOf(mark);
      if (!c) return;
      e.preventDefault();
      copyText(c.text).then(ok => toast(ok ? 'Kopiert: ' + c.text : c.text));
      const target = mark.classList.contains('gx-s') ? mark.closest('.gx-sen') : mark.tagName === 'DT' ? mark.nextElementSibling : mark.matches('.gx-fnr, .gx-tnr') ? mark.closest('.gx-ent') : mark.classList.contains('gx-nb') ? mark : mark.closest('.gx-abs');
      target.classList.add('gx-flash'); setTimeout(() => target.classList.remove('gx-flash'), 900);
      if (viewA.root.contains(mark) && c.file) history.replaceState(history.state, '', lawBaseOf(viewA) + c.file + (c.hash ? '#' + c.hash : ''));
    });

    // Tastatur: / sucht und ←/→ blättert in der zuletzt benutzten Ansicht
    document.addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      const v = activeView || viewA;
      if (e.key === '/' && !typing) { e.preventDefault(); v.openSearch(); }
      else if (e.key === 'Escape') { [viewA, viewB].forEach(x => x && x.closeSearch()); document.activeElement.blur && document.activeElement.blur(); closePop(); }
      else if (!typing && e.key === 'ArrowLeft' && v.prevTarget) { e.preventDefault(); MODE(v) === 'gesetz' ? v.keyJump(v.prevTarget) : v.go(v.prevTarget); }
      else if (!typing && e.key === 'ArrowRight' && v.nextTarget) { e.preventDefault(); MODE(v) === 'gesetz' ? v.keyJump(v.nextTarget) : v.go(v.nextTarget); }
      else if (!typing && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && MODE(v) !== 'norm' && v.stepNorm) { e.preventDefault(); v.stepNorm(e.key === 'ArrowDown' ? 1 : -1); }
    });

    // in einem anderen Tab geänderte Favoriten übernehmen
    document.addEventListener('visibilitychange', () => { if (!document.hidden) drawLawBar(); });

    showNews();

    // Rechte Ansicht wiederherstellen, falls sie offen war
    const savedPane = sessionStorage.getItem('gx-pane');
    if (savedPane != null) { openSplit(savedPane || null, true); setActive(viewA); }
  }

  function optionsButton(rerender) {
    // Optionen (Zahnrad)
    const optItem = (label, key, on, dep) => {
      const i = el('input', { type: 'checkbox' });
      i.checked = on;
      i.addEventListener('change', () => { store(key, i.checked ? '1' : '0'); syncOpts(); rerender(); });
      return el('label', { class: 'gx-opt' + (dep ? ' gx-opt-sub' : '') }, i, el('span', { text: label }));
    };
    const oDefs = optItem('Legaldefinitionen markieren', 'gx-defs', store('gx-defs') === '1');
    const oBasic = optItem('Auch Grundbegriffe (zB Anspruch, Erbe, Abtretung)', 'gx-defs-basic', store('gx-defs-basic') === '1', true);
    const syncOpts = () => { const on = oDefs.querySelector('input').checked; oBasic.querySelector('input').disabled = !on; oBasic.classList.toggle('gx-dis', !on); };
    syncOpts();
    const oCite = el('label', { class: 'gx-opt' }, (() => {
      const i = el('input', { type: 'checkbox' });
      i.checked = store('gx-cite') === '1';
      i.addEventListener('change', () => { store('gx-cite', i.checked ? '1' : '0'); document.body.classList.toggle('gx-cite', i.checked); });
      return i;
    })(), el('span', { text: 'Zitat per Klick auf Nummern kopieren' }));
    // Hell/Dunkel: angehakt = wie das System (auch wenn es währenddessen umschaltet), sonst gilt die eigene Wahl
    const iAuto = el('input', { type: 'checkbox' });
    iAuto.addEventListener('change', () => { if (iAuto.checked) dropStore('gx-theme'); else store('gx-theme', isDark() ? 'dark' : 'light'); themeChanged(); });
    const oAuto = el('label', { class: 'gx-opt' }, iAuto, el('span', { text: 'Nachtmodus automatisch (wie System)' }));
    themeSyncs.push(() => { iAuto.checked = themeAuto(); });
    iAuto.checked = themeAuto();
    const optPanel = el('div', { class: 'gx-optpanel', role: 'dialog', 'aria-label': 'Optionen' }, oAuto, el('hr', { class: 'gx-opthr' }), oDefs, oBasic, el('hr', { class: 'gx-opthr' }), oCite);
    optPanel.hidden = true;
    const optBtn = el('button', { class: 'gx-hbtn gx-optbtn', type: 'button', 'data-tip': 'Optionen', 'aria-label': 'Optionen', 'aria-expanded': 'false', onclick: e => {
      e.stopPropagation();
      optPanel.hidden = !optPanel.hidden;
      optBtn.setAttribute('aria-expanded', String(!optPanel.hidden));
    } }, icon('gear'));
    document.addEventListener('click', e => { if (!optPanel.hidden && !optPanel.contains(e.target)) { optPanel.hidden = true; optBtn.setAttribute('aria-expanded', 'false'); } });
    return el('div', { class: 'gx-optwrap' }, optBtn, optPanel);
  }

  // Ohne eigene Wahl folgt die Seite der Systemeinstellung, auch wenn das System währenddessen umschaltet
  const themeSyncs = [];
  const themeAuto = () => { const t = store('gx-theme'); return t !== 'dark' && t !== 'light'; };
  const themeChanged = () => { applyTheme(); themeSyncs.forEach(f => f()); };
  // Beschriftung der Symbole: erscheint darunter, wenn die Maus einen Moment stehen bleibt
  let tipTimer = 0, tipEl = null;
  const hideTip = () => { clearTimeout(tipTimer); if (tipEl) { tipEl.remove(); tipEl = null; } };
  document.addEventListener('mouseover', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (t && e.relatedTarget && t.contains(e.relatedTarget)) return;
    hideTip();
    if (t) tipTimer = setTimeout(() => {
      if (!t.isConnected) return;
      const r = t.getBoundingClientRect();
      tipEl = el('div', { class: 'gx-tip', text: t.dataset.tip, 'aria-hidden': 'true' });
      document.body.append(tipEl);
      tipEl.style.top = r.bottom + 6 + 'px';
      tipEl.style.left = Math.max(8, Math.min(innerWidth - tipEl.offsetWidth - 8, r.left + r.width / 2 - tipEl.offsetWidth / 2)) + 'px';
    }, 700);
  });
  document.addEventListener('mousedown', hideTip, true);
  document.addEventListener('keydown', hideTip, true);

  function themeButton() {
    const themeIcon = el('span', { class: 'gx-ticon' });
    const themeBtn = el('button', { class: 'gx-hbtn gx-themebtn', type: 'button', onclick: () => { store('gx-theme', isDark() ? 'light' : 'dark'); themeChanged(); } }, themeIcon);
    const syncTheme = () => {
      applyTheme();
      const dark = isDark();
      themeIcon.replaceChildren(icon(dark ? 'sun' : 'moon'));
      themeBtn.dataset.tip = dark ? 'Heller Modus' : 'Dunkler Modus';
      themeBtn.setAttribute('aria-label', themeBtn.dataset.tip);
    };
    themeSyncs.push(syncTheme);
    const mq = matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', themeChanged);
    return { themeBtn, syncTheme };
  }

  // ---------- Tutorial ----------
  // Dunkelt die Seite ab und lässt nur das gerade erklärte Element hell (und bedienbar)
  let tour = null;
  const TOUR_KEY = 'gx-tour';
  const tourPending = () => { try { const n = parseInt(sessionStorage.getItem(TOUR_KEY), 10); return n > 0 ? n : 0; } catch (e) { return 0; } };
  const optParts = () => [document.querySelector('.gx-optbtn'), document.querySelector('.gx-optpanel')];
  const showOpts = on => { const [b, p] = optParts(); p.hidden = !on; b.setAttribute('aria-expanded', String(on)); };
  const keyRow = (keys, text) => el('div', { class: 'gx-tkey' }, el('span', {}, ...keys.map(k => el('kbd', { text: k }))), el('span', { text }));
  // Fähnchen, das gerade zu sehen ist, am liebsten das der aktuellen Norm
  let tourFlag = null;
  const visibleFlag = () => {
    const m = document.querySelector('.gx-view-a .gx-main'), box = m.getBoundingClientRect();
    const cur = m.querySelector('.gx-cur-norm .gx-flag'), all = [...m.querySelectorAll('.gx-flag')];
    const f = [cur, ...all].find(x => { const r = x && x.getBoundingClientRect(); return r && r.width && r.top >= box.top && r.bottom <= box.bottom; });
    if (!f && cur) cur.scrollIntoView({ block: 'center' });
    return f || cur;
  };
  const TOURS = {
    home: [
      { title: 'Willkommen!', text: 'Hier siehst du in fünf kurzen Schritten, was es mit dieser Seite auf sich hat. Über das „?“ oben rechts kannst du sie jederzeit wiederholen.' },
      { title: 'Keine neue Website', text: 'Du bist weiterhin auf gesetze-im-internet.de, wie du oben in der Adresszeile siehst. Das Skript ändert nur, wie die Website in deinem Browser angezeigt wird.', address: true },
      { title: 'Zurück zum alten Design', text: 'Mit diesem Schalter wechselst du jederzeit zum alten Design und wieder zurück. Probier es gerne aus, das Tutorial geht danach hier weiter.', at: () => [document.querySelector('.gx-switch')] },
      { title: 'Hell und dunkel', text: 'Hier schaltest du den Nachtmodus ein und aus. Solange du nichts auswählst, richtet sich die Seite nach deinem System.', at: () => [document.querySelector('.gx-themebtn')] },
      { title: 'Optionen', text: 'Hier findest du weitere Einstellungen, zB zu Legaldefinitionen und zum Kopieren von Zitaten.', at: optParts, gap: 2, enter: () => showOpts(true), leave: () => showOpts(false) },
      { title: 'Feedback', text: 'Etwas funktioniert nicht, oder du wünschst dir eine neue Funktion? Hier kannst du es mir schreiben, ganz ohne Konto.', at: () => [document.querySelector('.gx-fbbtn')], melden: true }
    ],
    norm: [
      { title: 'Drei Ansichten', text: '„Norm“ zeigt nur die aufgerufene Norm, „Abschnitt“ alle Normen der Gliederungseinheit und „Gesamt“ das ganze Gesetz untereinander.', at: () => [...document.querySelectorAll('.gx-seg')].filter(x => x.offsetWidth) },
      { title: 'Parallelansicht', text: 'Öffnet rechts ein zweites Fenster. Dort kannst du zB ein anderes Gesetz aufrufen. Jede Seite hat ihre eigene Suche und ihren eigenen Umschalter für die drei Ansichten. Ein weiterer Klick schließt es wieder.', at: () => [document.querySelector('.gx-splitbtn')] },
      { title: 'Tastatursteuerung', text: 'Die Tasten kannst du hier gleich ausprobieren.', at: () => [document.querySelector('.gx-view-a .gx-col')], inside: true, keys: true, leave: () => viewA.leaveSearch(),
        extra: () => MODE(viewA) === 'norm' ? [keyRow(['←', '→'], 'vorige / nächste Norm'), keyRow(['/'], 'Suche')]
          : [keyRow(['↑', '↓'], 'vorige / nächste Norm'), keyRow(['←', '→'], 'voriger / nächster Abschnitt'), keyRow(['/'], 'Suche')] },
      { title: 'Fehler melden', text: 'Stimmt bei einer Norm etwas nicht, zB ein Verweis oder die Satzzahlen? Klick auf das Fähnchen und wähle aus, was falsch ist.', at: () => [tourFlag], enter: () => { tourFlag = visibleFlag(); }, melden: true }
    ]
  };
  function tourButton(name) {
    return el('button', { class: 'gx-hbtn gx-helpbtn', type: 'button', 'data-tip': 'Kurze Einführung', 'aria-label': 'Kurze Einführung', text: '?', onclick: () => startTour(name, 0) });
  }
  function startTour(name, from) {
    if (tour) tour.end();
    const steps = TOURS[name].filter(x => !x.melden || MELDEN);
    const wasAuto = themeAuto();
    let i = -1, raf = 0;
    const opener = document.activeElement;
    // Abdunklung mit Ausschnitten für die hellen Elemente; nur in den Ausschnitten kommen Klicks durch
    const dim = el('div', { class: 'gx-tdim' });
    const rings = [0, 1].map(() => el('div', { class: 'gx-tring' }));
    const back = el('button', { type: 'button', class: 'gx-tback', title: 'Zurück', 'aria-label': 'Zurück', onclick: () => go(i - 1) }, icon('back'));
    const close = el('button', { type: 'button', class: 'gx-tclose', title: 'Tutorial beenden', 'aria-label': 'Tutorial beenden', onclick: () => end() }, icon('x'));
    const h = el('h2', { id: 'gx-th' }), p = el('p'), extra = el('div');
    const dots = el('div', { class: 'gx-tdots', role: 'img' }, ...steps.map(() => el('span')));
    const next = el('button', { type: 'button', class: 'gx-tnext', onclick: () => (i === steps.length - 1 ? end() : go(i + 1)) });
    const arrow = el('div', { class: 'gx-tarrow' });
    arrow.innerHTML = '<svg viewBox="0 0 24 64" aria-hidden="true"><path d="M12 62V4M4 13l8-9 8 9"/></svg>';
    const box = el('div', { class: 'gx-tbox', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'gx-th' },
      el('div', { class: 'gx-ttop' }, back, close), h, p, extra, el('div', { class: 'gx-tfoot' }, dots, next));
    const root = el('div', { class: 'gx-tour' }, dim, ...rings, arrow, box);
    root.addEventListener('click', e => e.stopPropagation()); // das Optionsmenü bliebe sonst nicht offen
    const set = (n, l, t, w, hh) => { n.style.left = l + 'px'; n.style.top = t + 'px'; n.style.width = Math.max(0, w) + 'px'; n.style.height = Math.max(0, hh) + 'px'; };
    const place = () => {
      raf = requestAnimationFrame(place);
      const st = steps[i], W = innerWidth, H = innerHeight;
      const rs = (st.at ? st.at() : []).filter(Boolean).map(x => x.getBoundingClientRect()).filter(r => r.width);
      const bw = box.offsetWidth, bh = box.offsetHeight;
      let bl = (W - bw) / 2, bt = Math.max(16, (H - bh) / 2 - 40);
      const g = st.inside ? 0 : st.gap || 6;
      const holes = rs.map(r => { const l = Math.max(0, r.left - g), t = Math.max(0, r.top - g); return { l, t, r: Math.min(W, r.right + g), b: Math.min(H, r.bottom + g) }; });
      const cut = ({ l, t, r, b }) => { const q = 10; return `M${l + q} ${t}H${r - q}Q${r} ${t} ${r} ${t + q}V${b - q}Q${r} ${b} ${r - q} ${b}H${l + q}Q${l} ${b} ${l} ${b - q}V${t + q}Q${l} ${t} ${l + q} ${t}Z`; };
      const clip = holes.length ? `path(evenodd, "M0 0H${W}V${H}H0Z${holes.map(cut).join('')}")` : 'none';
      if (dim.dataset.clip !== clip) { dim.dataset.clip = clip; dim.style.clipPath = clip; }
      rings.forEach((x, k) => { const o = holes[k]; x.hidden = !o; if (o) set(x, o.l, o.t, o.r - o.l, o.b - o.t); });
      if (holes.length) {
        const l = Math.min(...holes.map(x => x.l)), r = Math.max(...holes.map(x => x.r)), b = Math.max(...holes.map(x => x.b));
        if (st.inside) { bl = r - bw - 28; bt = b - bh - 28; } else { bl = Math.min(W - bw - 16, Math.max(16, (l + r) / 2 - bw / 2)); bt = b + 14; }
      }
      arrow.hidden = !st.address;
      if (st.address) {
        // Die Adresszeile gehört zum Browser und lässt sich nicht hervorheben: Der Pfeil zeigt dorthin.
        // Safari zeigt die Adresse in der Mitte, die anderen Browser weiter links.
        const mid = /^((?!chrome|chromium|android).)*safari/i.test(navigator.userAgent);
        const ax = mid ? W / 2 : Math.min(230, W / 3);
        bt = 84; bl = mid ? ax - bw / 2 : Math.max(16, ax - 70);
        arrow.style.left = ax - 12 + 'px';
      }
      box.style.left = Math.round(bl) + 'px'; box.style.top = Math.round(bt) + 'px';
    };
    const go = n => {
      if (n < 0) return;
      if (i >= 0 && steps[i].leave) steps[i].leave();
      i = n;
      const st = steps[i];
      if (st.enter) st.enter();
      h.textContent = st.title; p.textContent = st.text;
      extra.replaceChildren(...(st.extra ? st.extra() : []));
      back.style.visibility = i ? 'visible' : 'hidden';
      [...dots.children].forEach((d, k) => d.classList.toggle('gx-on', k === i));
      dots.setAttribute('aria-label', 'Schritt ' + (i + 1) + ' von ' + steps.length);
      next.textContent = i === steps.length - 1 ? 'Alles klar!' : 'Weiter';
      next.focus({ preventScroll: true });
    };
    const keys = e => {
      // Tastatur-Schritt: „/“ öffnet die Suche; solange dort getippt wird, gehören die Tasten ihr (Esc schließt nur sie)
      if (steps[i].keys) {
        const a = document.activeElement;
        if (a && a.tagName === 'INPUT' && !box.contains(a)) {
          if (e.key === 'Escape') setTimeout(() => { if (tour) next.focus({ preventScroll: true }); });
          return;
        }
        if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) return;
      }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey || (steps[i].keys && /^Arrow/.test(e.key))) return;
      if (e.key === 'Tab') { // Fokus bleibt in der Box und beim hellen Element
        const f = [back, close, next, ...(steps[i].at && !steps[i].inside ? steps[i].at().filter(Boolean).flatMap(x => [x, ...x.querySelectorAll('button, input')]).filter(x => x.matches('button, input')) : [])]
          .filter(x => x.style.visibility !== 'hidden' && !x.disabled);
        const k = f.indexOf(document.activeElement);
        e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
      e.stopPropagation(); // Tastenkürzel der Seite ruhen so lange
    };
    const end = () => {
      if (!tour) return;
      if (steps[i].leave) steps[i].leave();
      cancelAnimationFrame(raf); root.remove(); tour = null;
      window.removeEventListener('keydown', keys, true);
      // Nachtmodus nur ausprobiert und zurückgestellt: wieder automatisch
      if (wasAuto && !themeAuto() && isDark() === matchMedia('(prefers-color-scheme: dark)').matches) { dropStore('gx-theme'); themeChanged(); }
      if (opener && opener.isConnected && opener.focus) opener.focus({ preventScroll: true });
    };
    // Wechsel zur alten Ansicht: beim Zurückkehren mit dem nächsten Schritt weitermachen
    tour = { end, pause: () => { try { sessionStorage.setItem(TOUR_KEY, String(i + 1)); } catch (e) { /* ignorieren */ } } };
    closePop();
    document.body.append(root);
    window.addEventListener('keydown', keys, true);
    go(from); place();
  }

  // ---------- Startseite ----------
  const RECENT_MAX = 5;
  const AREAS = [
    ['Zivilrecht', { BGB: 'bgb', ZPO: 'zpo', GVG: 'gvg', HGB: 'hgb', GmbHG: 'gmbhg', InsO: 'inso', StVG: 'stvg', StVO: 'stvo_2013', ProdHaftG: 'prodhaftg_2026' }],
    ['Strafrecht', { StGB: 'stgb', StPO: 'stpo', JGG: 'jgg', OWiG: 'owig_1968', BtMG: 'btmg_1981', KCanG: 'kcang', BZRG: 'bzrg' }],
    ['Öffentliches Recht', { GG: 'gg', BVerfGG: 'bverfgg', VwGO: 'vwgo', VwVfG: 'vwvfg', VwVG: 'vwvg', VwZG: 'vwzg_2005', BauGB: 'bbaug', BauNVO: 'baunvo', BImSchG: 'bimschg', GewO: 'gewo' }]
  ];
  const FEATURES = [
    ['link', 'Verlinkte Verweise'],
    ['layers', 'Drei Ansichten'],
    ['columns', 'Parallelansicht'],
    ['eye', 'Vorschau'],
    ['moon', 'Nachtmodus'],
    ['plus', '… und viele weitere QoL-Features']
  ];

  // Listen als [[Adresse, Kürzel], …]
  function readList(k) {
    try { const l = JSON.parse(store(k) || '[]'); return Array.isArray(l) ? l.filter(x => Array.isArray(x) && x[0] && x[1]) : []; } catch (e) { return []; }
  }
  const lawLabel = (slug, abbr) => {
    for (const [, m] of AREAS) for (const k in m) if (m[k] === slug) return k;
    return (LAWIDX && LAWIDX.abbrOf.get(slug)) || REV[slug] || abbr.split(/\s+-\s+/).pop();
  };
  const isFav = slug => readList('gx-favs').some(x => x[0] === slug);
  function addFav(slug, label) {
    if (!isFav(slug)) store('gx-favs', JSON.stringify([...readList('gx-favs'), [slug, label]]));
  }
  function removeFav(slug) { store('gx-favs', JSON.stringify(readList('gx-favs').filter(x => x[0] !== slug))); }
  function noteRecent(slug, abbr) {
    const l = readList('gx-recent');
    if (l[0] && l[0][0] === slug) return;
    store('gx-recent', JSON.stringify([[slug, lawLabel(slug, abbr)], ...l.filter(x => x[0] !== slug)].slice(0, RECENT_MAX)));
  }

  // Obere Leiste der Normansicht: Favoriten und Verlauf zum schnellen Wechseln.
  // Was nicht in die Zeile passt, fällt weg (auf der Startseite steht alles).
  let lawBar = null;
  function drawLawBar() {
    if (!lawBar) return;
    const open = OVER ? [lawSlug] : [viewA, viewB].map(v => v && v.N && v.N.slug).filter(Boolean);
    const chip = ([slug, label]) => {
      const cur = open.includes(slug);
      return el('a', { class: 'gx-hlaw' + (cur ? ' gx-cur' : ''), href: '/' + slug + '/index.html', text: label, title: label + ' öffnen', onclick: async e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || PLAIN || (!viewB && !e.altKey)) return;
        e.preventDefault();
        const right = e.altKey, v = activeView || viewA;
        let u = '/' + slug + '/index.html';
        try { const f = (await loadToc(slug)).find(x => x.f); if (f) u = '/' + slug + '/' + f.f; } catch (x) { /* Original-Inhaltsverzeichnis */ }
        if (!NORM_RE.test(u)) location.href = u;
        else if (right) openSplit(u); else v.go(u);
      } });
    };
    const group = (name, ic, l) => l.length ? [el('div', { class: 'gx-hgroup', role: 'group', 'aria-label': name }, el('span', { class: 'gx-hicon gx-hi-' + ic, 'data-tip': name }, icon(ic)), el('div', { class: 'gx-hlist' }, ...l.map(chip)))] : [];
    lawBar.replaceChildren(...group('Favoriten', 'star', readList('gx-favs').slice(0, RECENT_MAX)),
      ...group('Verlauf', 'clock', readList('gx-recent').slice(0, RECENT_MAX)));
  }

  function buildHome() {
    document.querySelectorAll('link[rel="stylesheet"], style').forEach(n => { if (n !== hide) n.remove(); });
    document.documentElement.lang = 'de';
    applyTheme();
    document.head.append(el('style', { text: CSS }));
    viewA = createView(true); // nur das Suchfeld der Ansicht wird gebraucht
    setActive(viewA);
    const form = viewA.input.closest('form');

    const lawLink = (slug, label) => el('a', { class: 'gx-law', href: '/' + slug + '/index.html', text: label });
    const favs = el('div', { class: 'gx-laws' }), recent = el('div', { class: 'gx-laws' });
    let adding = false;
    const drawFavs = () => {
      const l = readList('gx-favs');
      favs.replaceChildren(...l.map(([slug, label]) => el('span', { class: 'gx-fav' }, lawLink(slug, label),
        el('button', { type: 'button', class: 'gx-favx', title: label + ' entfernen', 'aria-label': label + ' aus den Favoriten entfernen', text: '×', onclick: () => { removeFav(slug); drawFavs(); } }))));
      if (adding) { const p = favPicker(); favs.append(p); p.querySelector('input').focus(); }
      else favs.append(el('button', { type: 'button', class: 'gx-law gx-favadd', text: '+ Gesetz hinzufügen', onclick: () => { adding = true; drawFavs(); } }));
    };
    const favPicker = () => {
      const inp = el('input', { 'aria-label': 'Gesetz als Favorit hinzufügen', placeholder: 'Kürzel oder Name', spellcheck: 'false', autocomplete: 'off' });
      const list = el('div', { class: 'gx-sres', role: 'listbox' }); list.hidden = true;
      let items = [], act = 0, n = 0, done = false;
      const close = () => { if (done) return; done = true; adding = false; drawFavs(); };
      const pick = l => { if (!l || done) return; done = true; adding = false; addFav(l.slug, l.label || l.title); drawFavs(); const b = favs.querySelector('.gx-favadd'); if (b) b.focus(); };
      const mark = i => { act = i; [...list.children].forEach((x, k) => x.classList.toggle('gx-sact', k === i)); };
      const update = async () => {
        const id = ++n, q = inp.value.trim();
        if (q.length < 2) { items = []; list.hidden = true; return; }
        await lawIndex();
        if (id !== n || done) return;
        items = lawMatches(q).laws;
        list.replaceChildren(...(items.length ? items.map((l, i) => {
          const o = el('div', { class: 'gx-sitem', role: 'option' }, el('span', { class: 'gx-stitle' }, l.label ? el('b', { text: l.label + ' ' }) : '', l.title));
          o.addEventListener('mousedown', e => { e.preventDefault(); pick(l); });
          o.addEventListener('mousemove', () => mark(i));
          return o;
        }) : [el('div', { class: 'gx-shead', text: 'Kein Gesetz gefunden' })]));
        list.hidden = false;
        if (items.length) mark(0);
      };
      inp.addEventListener('input', update);
      inp.addEventListener('blur', () => setTimeout(close, 120));
      inp.addEventListener('keydown', async e => {
        if (e.key === 'Enter') { e.preventDefault(); if (!items.length) await update(); pick(items[act]); }
        else if (e.key === 'Escape') { e.stopPropagation(); close(); }
        else if (items.length && e.key === 'ArrowDown') { e.preventDefault(); mark(Math.min(items.length - 1, act + 1)); }
        else if (items.length && e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(0, act - 1)); }
      });
      return el('span', { class: 'gx-favpick' }, inp, list);
    };
    const drawRecent = () => {
      const l = readList('gx-recent').slice(0, RECENT_MAX);
      recent.replaceChildren(...(l.length ? [...l.map(([slug, label]) => lawLink(slug, label)),
        el('button', { type: 'button', class: 'gx-law gx-favadd', text: 'Verlauf löschen', onclick: () => { store('gx-recent', '[]'); drawRecent(); } })] : [el('span', { class: 'gx-hempty', text: 'Noch kein Gesetz geöffnet' })]));
    };
    const row = (name, cell) => el('div', { class: 'gx-hrow' }, el('h3', { text: name }), cell);
    const { themeBtn, syncTheme } = themeButton();
    const foot = (href, text) => el('a', { href, text });
    const ext = (href, text) => el('a', { href, text, target: '_blank', rel: 'noopener' });
    const repo = CHANGELOG_URL.split('/blob/')[0];
    document.body.replaceChildren(
      el('header', { class: 'gx-head' }, el('div', { class: 'gx-head-l' }), el('div', { class: 'gx-head-r' }, feedbackBtn(), themeBtn, optionsButton(() => {}), tourButton('home'), viewSwitch(true))),
      el('main', { class: 'gx-home' }, el('div', { class: 'gx-hin' },
        el('h1', {}, 'Gesetze im Internet ', el('span', { text: '(but better)' })), form,
        el('section', { class: 'gx-hrows', 'aria-label': 'Eigene Gesetze' }, row('Favoriten', favs), row('Verlauf', recent)),
        el('section', { class: 'gx-hrows' }, el('h2', { text: 'Wichtige Gesetze für Studium und Referendariat' }),
          ...AREAS.map(([name, m]) => row(name, el('div', { class: 'gx-laws' }, ...Object.keys(m).map(k => lawLink(m[k], k)))))),
        el('section', { class: 'gx-hrows' }, el('h2', { text: 'Features' }),
          el('ul', { class: 'gx-hfeat' }, ...FEATURES.map(([ic, t]) => el('li', {}, icon(ic), el('span', { text: t }))))),
        el('footer', { class: 'gx-hfoot' },
          el('div', {}, el('span', { text: 'Seiten im alten Design:' }), foot('aktuell.html', 'Alle Gesetze A–Z'), foot('aktuDienst.html', 'Aktualitätendienst'), foot('hinweise.html', 'Hinweise'), foot('impressum.html', 'Impressum'), foot('datenschutz.html', 'Datenschutz')),
          el('div', {}, el('span', { text: 'Version ' + VERSION }), ext(CHANGELOG_URL, 'Änderungen'), ext(repo, 'GitHub'))))));
    document.body.className = 'gx';
    document.title = 'Gesetze im Internet';
    syncTheme(); drawFavs(); drawRecent();
    // beim Zurückblättern aus dem Browser-Zwischenspeicher: Listen auffrischen
    window.addEventListener('pageshow', e => { if (e.persisted) { drawFavs(); drawRecent(); } });
    document.addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
      if (e.key === '/') { e.preventDefault(); viewA.input.focus(); }
    });
    const cont = tourPending();
    if (cont && cont < TOURS.home.length) { sessionStorage.removeItem(TOUR_KEY); startTour('home', cont); }
    else if (introState() === 'offen') { GM_setValue('gx-intro', 'fertig'); store('gx-seen', VERSION); startTour('home', 0); }
    else showNews();
  }

  // ---------- Übersichtsseite eines Gesetzes ----------
  // Inhaltsverzeichnis als Baum: Überschriften (mit Unterpunkten) und Normen
  function tocTree(d) {
    const root = { kids: [], lev: -1 }, stack = [];
    for (const it of d) {
      if (it.h == null) {
        // "Art 225" nach "Art 224 § 3" (EGBGB) gehört nicht mehr zu Art. 224
        const ai = /^Art\.?\s*\S/.test(it.x) && !/^Art\.?\s*\S+\s+§/.test(it.x) ? stack.findIndex(s => s.k === '#art') : -1;
        if (ai >= 0) stack.length = ai;
        (stack[stack.length - 1] || root).kids.push({ f: it.f, x: it.x });
        continue;
      }
      const k = kindOf(it.h);
      if (it.top) stack.length = 0;
      const i = stack.findIndex(s => s.k === k || s.k.toLowerCase() === 'unter' + k.toLowerCase());
      if (i >= 0) stack.length = i;
      const n = { k, h: it.h, n: it.n, top: it.top, kids: [], lev: stack.length };
      (stack[stack.length - 1] || root).kids.push(n);
      stack.push(n);
    }
    return root;
  }
  // "§§ 433–480" bzw. "Art. 1–19" und die erste Norm der Überschrift
  function tocRange(n) {
    const par = [], art = [];
    let first = null;
    const walk = x => {
      if (x.f) { if (!first) first = x.f; if (isAnl(x.f)) return; }
      const m = (x.f ? x.x : x.h).match(/^(§§?|Art)\.?\s*(\d+[a-z]*(?:\s[a-z](?=\s|$))?)(?=\s|$)(?:\s+(?:bis|und)\s+(\d+[a-z]*))?/);
      if (m) (m[1] === 'Art' ? art : par).push(m[2], m[3] || m[2]);
      (x.kids || []).forEach(walk);
    };
    if (/^Art/.test(n.h)) n.kids.forEach(walk); else walk(n);
    const l = art.length ? art : par;
    if (!l.length) return { first, text: '' };
    const a = l[0], b = l[l.length - 1];
    return { first, text: art.length ? 'Art.\u00a0' + (a === b ? a : a + '–' + b) : a === b ? '§\u00a0' + a : '§§\u00a0' + a + '–' + b };
  }
  function buildOver() {
    const src = document.cloneNode(true), base = '/' + lawSlug + '/';
    const sp = t => (t || '').replace(/\s+/g, ' ').trim();
    const name = sp((src.querySelector('h1') || {}).textContent).replace(/\s*\((?:Artikel|Art\.) \d+ (?:des|der) .*\)$/, '');
    const abbr = REV[lawSlug] || sp(src.title.replace(/\s+-\s+(?:nichtamtliches )?Inhaltsverzeichnis.*$/, '')) || lawSlug.toUpperCase();
    document.querySelectorAll('link[rel="stylesheet"], style').forEach(n => { if (n !== hide) n.remove(); });
    document.documentElement.lang = 'de';
    applyTheme();
    document.head.append(el('style', { text: CSS }));
    viewA = createView(true); // nur das Suchfeld der Ansicht wird gebraucht
    setActive(viewA);
    viewA.input.placeholder = (ART_LAWS.has(lawSlug) ? 'Artikel' : 'Paragraph') + ' oder Stichwort (' + abbr + ')';
    const form = viewA.input.closest('form');
    // frisches Verzeichnis dieser Seite statt des zwischengespeicherten
    try { localStorage.removeItem('gx-toc3:' + lawSlug); } catch (e) { /* ignorieren */ }
    docCache.set(base + 'index.html', Promise.resolve(src));

    const list = el('div', { class: 'gx-ov' }, '…');
    const sKey = 'gx-over:' + lawSlug;
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(sKey) || 'null'); } catch (e) { /* ignorieren */ }
    const heads = [];
    const main = el('main', { class: 'gx-home' });
    const remember = () => { try { sessionStorage.setItem(sKey, JSON.stringify({ o: heads.map(h => +h.open()), t: main.scrollTop })); } catch (e) { /* ignorieren */ } };
    window.addEventListener('pagehide', remember);

    const normRow = (x, pad) => {
      const [bez, tit] = splitEntry(x.x);
      return el('a', { class: 'gx-onorm' + (/^\(?(?:weggefallen|aufgehoben|gegenstandslos)/i.test(tit) ? ' gx-ogone' : ''), href: base + x.f, style: 'padding-left:' + pad + 'px' }, el('b', { text: nbsp(bez.replace(/^Art\s+/, 'Art. ')) }), el('span', { text: tit }));
    };
    const wide = l => Math.max(...l.map(x => x.length));
    const fit = b => { if (b) b.style.setProperty('--nw', Math.min(150, Math.max(52, Math.round(wide([...b.children].map(x => x.firstChild.textContent)) * 7.6) + 6)) + 'px'); };
    const draw = (node, into, open0) => {
      let box = null;
      for (const x of node.kids) {
        if (x.f) {
          if (!box) into.append(box = el('div', { class: 'gx-ons' }));
          box.append(normRow(x, node.lev < 0 ? 10 : 32 + Math.min(node.lev, 6) * 26));
          continue;
        }
        fit(box); box = null;
        const { first, text } = tocRange(x), lab = x.n ? x.h.replace(/^Art\s+/, 'Art. ') : '';
        const kids = el('div', { class: 'gx-okids' }), idx = heads.length;
        const btn = el('button', { type: 'button', class: 'gx-obtn', onclick: () => set(!isOpen) }, icon('right'),
          lab ? el('span', { class: 'gx-olab', style: '--lw:var(--lw' + x.lev + ')', text: nbsp(lab) }) : null, el('span', { class: 'gx-oname', text: (x.n || x.h).replace(/\s*\*+\)?$/, '') }));
        let isOpen = false;
        const set = on => { isOpen = on; row.classList.toggle('gx-oopen', on); btn.setAttribute('aria-expanded', String(on)); if (on) kids.removeAttribute('hidden'); else kids.setAttribute('hidden', 'until-found'); };
        const row = el('div', { class: 'gx-or gx-ol' + Math.min(x.lev, 1), style: 'padding-left:' + (Math.min(x.lev, 6) * 26) + 'px' }, btn,
          first && text ? el('a', { class: 'gx-orange', href: base + first, text, title: 'Ab ' + nbsp(text.replace(/^(§)§/, '$1').replace(/–.*$/, '')) + ' lesen' }) : null);
        kids.addEventListener('beforematch', () => set(true)); // Suche des Browsers (Strg+F) klappt auf
        heads.push({ open: () => isOpen });
        into.append(row, kids);
        draw(x, kids, open0);
        set(saved && saved.o.length > idx ? !!saved.o[idx] : open0(x));
      }
      fit(box);
    };
    loadToc(lawSlug).then(d => {
      const tree = tocTree(d), norms = d.filter(x => x.f);
      const small = norms.length <= 60;
      // Spaltenbreite je Ebene: so breit wie die längste Bezeichnung
      const labs = [];
      const collect = n => n.kids.forEach(x => { if (x.kids) { if (x.n) (labs[x.lev] = labs[x.lev] || []).push(x.h); collect(x); } });
      collect(tree);
      labs.forEach((l, i) => { if (l) list.style.setProperty('--lw' + i, Math.min(170, Math.round(wide(l) * 7) + 8) + 'px'); });
      // Seiten außerhalb des Verzeichnisses (Präambel, Eingangsformel, Schlussformel): stehen nur in der alten Ansicht
      const pre = [], post = [];
      let seen = false;
      for (const a of src.querySelectorAll('tr a[href]')) {
        const h = a.getAttribute('href');
        if (/^(?:BJ|DD)NR/.test(h) || norms.some(x => x.f === h)) { seen = true; continue; }
        if (/^[^/#:]+\.html$/.test(h) && !/^index/.test(h) && !/^Inhalts/i.test(sp(a.textContent))) (seen ? post : pre).push(el('a', { class: 'gx-onorm gx-ox', href: base + h, style: 'padding-left:10px' }, el('span', { text: /^[-–\s]*$/.test(a.textContent) ? 'Text der Vorschrift' : sp(a.textContent) })));
      }
      const box = el('div');
      draw(tree, box, x => small || (x.lev === 0 && x.kids.some(k => k.kids)));
      list.replaceChildren(...pre, box, ...post);
      if (saved) main.scrollTop = saved.t;
    }).catch(e => { console.error('[GII neu]', e); list.replaceChildren(el('p', { text: 'Das Inhaltsverzeichnis konnte nicht geladen werden.' })); });

    const splitBtn = el('button', { class: 'gx-hbtn gx-splitbtn', type: 'button', 'data-tip': 'Parallelansicht', 'aria-label': 'Parallelansicht', onclick: () => loadToc(lawSlug).then(d => {
      const f = d.find(x => x.f); if (!f) return;
      sessionStorage.setItem('gx-pane', ''); location.href = base + f.f;
    }) }, icon('columns'));
    const { themeBtn, syncTheme } = themeButton();
    const file = (re, text) => { const a = [...src.querySelectorAll('h2 a[href], a[href]')].find(x => re.test(x.getAttribute('href'))); return a ? el('a', { href: new URL(a.getAttribute('href'), location.origin + base).pathname, text }) : null; };
    main.append(el('div', { class: 'gx-hin' }, el('h1', {}, name + ' ', el('span', { text: '(' + abbr + ')' })), form, list,
      el('footer', { class: 'gx-hfoot' }, el('div', {}, el('span', { text: 'Ganzes Gesetz:' }), file(/^(?:BJ|DD)NR[^#]*\.html$/, 'HTML'), file(/\.pdf$/i, 'PDF'), file(/xml\.zip$/i, 'XML'), file(/\.epub$/i, 'EPUB'), file(/^\.\.\/englisch_/, 'Englische Übersetzung')))));
    document.body.replaceChildren(
      el('header', { class: 'gx-head' },
        el('div', { class: 'gx-head-l' }, el('a', { class: 'gx-hbtn gx-homebtn', href: '/index.html', 'data-tip': 'Startseite', 'aria-label': 'Startseite' }, icon('home')), splitBtn),
        lawBar = el('nav', { class: 'gx-hlaws', 'aria-label': 'Gesetze' }),
        el('div', { class: 'gx-head-r' }, feedbackBtn('Übersicht ' + abbr), themeBtn, optionsButton(() => {}), tourButton('home'), viewSwitch(true))),
      main);
    document.body.className = 'gx';
    document.title = abbr + ' – ' + name;
    noteRecent(lawSlug, abbr);
    syncTheme(); drawLawBar();
    window.addEventListener('pageshow', e => { if (e.persisted) drawLawBar(); });
    document.addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
      if (e.key === '/') { e.preventDefault(); viewA.input.focus(); }
    });
    const cont = tourPending();
    if (cont && cont < TOURS.home.length) { sessionStorage.removeItem(TOUR_KEY); startTour('home', cont); } else showNews();
  }

  // ---------- Problem melden ----------
  // Meldungen gehen an ein Google-Formular des Entwicklers, erst beim Klick auf „Senden“ und ohne Cookies.
  // Ohne Formular (id leer) bleiben Fähnchen und Dialog ausgeblendet.
  const FORM = { id: '1FAIpQLScfPBrK1OxzN7iRxjLYuMRwW5T0xv8lE8nmYnM5cMjtVRYYLg', stelle: 'entry.360781315', problem: 'entry.1241441943', hinweis: 'entry.2022039866', version: 'entry.1620651408' };
  const MELDEN = !!FORM.id;
  // Fähnchen an der Norm: Problem mit Auswahl. Knopf in der Leiste: freies Feedback (allgemeine Probleme, Wünsche) nur mit Textfeld.
  const feedbackBtn = where => MELDEN ? el('button', { class: 'gx-hbtn gx-fbbtn', type: 'button', 'data-tip': 'Probleme, Wünsche, Ideen', 'aria-label': 'Feedback geben', onclick: () => openReport(where || 'Allgemein', true) }, icon('chat'), el('span', { text: 'Feedback' })) : null;
  function openReport(where, frei) {
    if (tour) tour.end(); // sonst fängt die Einführung die Tasten ab
    closePop();
    const opener = document.activeElement;
    const boxes = (frei ? [] : ['Satzzahlen', 'Verweise', 'Darstellung', 'Sonstiges']).map(t => el('input', { type: 'checkbox', value: t }));
    const text = frei ? el('textarea', { rows: '5', maxlength: '1500', placeholder: 'Was funktioniert nicht? Was wünschst du dir?', 'aria-label': 'Dein Feedback' })
      : el('input', { type: 'text', maxlength: '500', placeholder: 'Kurz beschreiben (optional)', 'aria-label': 'Kurz beschreiben (optional)', autocomplete: 'off' });
    const err = el('div', { class: 'gx-rerr', role: 'alert' });
    const send = el('button', { type: 'submit', class: 'gx-rsend', text: 'Senden' });
    const close = () => { root.remove(); if (opener && opener.isConnected) opener.focus({ preventScroll: true }); };
    text.addEventListener('input', () => { if (frei) { err.textContent = ''; return; } if (text.value.trim() && !boxes.some(b => b.checked)) boxes[3].checked = true; });
    const dlg = el('form', { class: 'gx-rep', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'gx-rh', novalidate: '', onsubmit: async e => {
      e.preventDefault();
      const p = frei ? ['Feedback'] : boxes.filter(b => b.checked).map(b => b.value);
      const t = text.value.trim().replace(/\s*\n\s*/g, ' / '); // Kurzantwort im Formular ist einzeilig
      if (frei && !t) { err.textContent = 'Bitte schreib kurz, worum es geht.'; text.focus(); return; }
      if (!p.length) { err.textContent = 'Bitte mindestens eine Option auswählen.'; return; }
      send.disabled = true; err.textContent = '';
      const body = new URLSearchParams();
      body.set(FORM.stelle, where); body.set(FORM.problem, p.join(', ')); body.set(FORM.hinweis, t); body.set(FORM.version, VERSION);
      try {
        await fetch('https://docs.google.com/forms/d/e/' + FORM.id + '/formResponse', { method: 'POST', mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', body });
        close(); toast(frei ? 'Danke für dein Feedback!' : 'Danke für deine Meldung!');
      } catch (x) { send.disabled = false; err.textContent = 'Senden hat nicht geklappt. Bitte versuche es später noch einmal.'; }
    } },
      el('div', { class: 'gx-rtop' }, el('h2', { id: 'gx-rh', text: frei ? 'Feedback' : 'Was ist das Problem?' }), el('button', { type: 'button', class: 'gx-rx', title: 'Schließen', 'aria-label': 'Schließen', onclick: () => close() }, icon('x'))),
      el('div', { class: 'gx-rwo', text: frei ? 'Allgemeine Probleme, Wünsche und Ideen' + (where === 'Allgemein' ? '' : ' (' + where + ')') : where }),
      ...boxes.map(b => { b.addEventListener('change', () => { err.textContent = ''; }); return el('label', { class: 'gx-ropt' }, b, el('span', { text: b.value })); }),
      text, err,
      el('div', { class: 'gx-rfoot' }, el('span', { text: 'Wird über Google Formulare gesendet.' }), send));
    const root = el('div', { class: 'gx-rdim' }, dlg);
    root.addEventListener('mousedown', e => { if (e.target === root) close(); });
    root.addEventListener('click', e => e.stopPropagation());
    root.addEventListener('keydown', e => {
      e.stopPropagation(); // Tastenkürzel der Seite ruhen so lange
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (frei && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); dlg.requestSubmit(); }
      if (e.key === 'Tab') {
        const f = [...dlg.querySelectorAll('button, input, textarea')].filter(x => !x.disabled), k = f.indexOf(document.activeElement);
        e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    document.body.append(root);
    (boxes[0] || text).focus({ preventScroll: true });
  }

  // Hell / Dunkel: ohne eigene Wahl folgt die Seite der Systemeinstellung
  function isDark() {
    const t = store('gx-theme');
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function applyTheme() {
    document.documentElement.dataset.gxTheme = isDark() ? 'dark' : 'light';
  }

  function notesEl(notes) {
    const d = el('details', { class: 'gx-note' }, el('summary', { text: 'Amtlicher Hinweis *' }));
    notes.forEach(n => { n.querySelectorAll('span[style]').forEach(s => s.removeAttribute('style')); d.append(n); });
    return d;
  }

  // Ziehgriff für Spaltenbreiten
  function grip(cls, apply, calc, key) {
    const h = el('div', { class: 'gx-knob ' + cls, title: 'Breite ziehen', 'aria-hidden': 'true' }, el('span'));
    h.addEventListener('pointerdown', e => {
      e.preventDefault();
      h.setPointerCapture(e.pointerId);
      document.body.classList.add('gx-resizing');
      let raf = 0, last = null, val = null;
      const step = () => { raf = 0; const x = calc(last); if (x !== val) { val = x; apply(x); } };
      const move = ev => { last = ev; if (!raf) raf = requestAnimationFrame(step); };
      const up = () => {
        h.removeEventListener('pointermove', move);
        h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
        if (raf) { cancelAnimationFrame(raf); step(); }
        document.body.classList.remove('gx-resizing');
        if (val != null) store(key, val);
      };
      h.addEventListener('pointermove', move);
      h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
    return h;
  }

  // Kopf einer Norm: "§ 326 BGB" und darunter der Titel, zentriert
  function normHead(bez, abbr, tit, href, zu, slug) {
    const h = el(href ? 'h2' : 'h1', { class: 'gx-nh' });
    const first = nbsp((bez + ' ' + abbr).trim());
    h.append(el('span', { class: 'gx-nb', text: first }));
    const at = ANL_BEZ.test(bez) && tit ? anlTit(tit) : null;
    if (at) tit = at.tit;
    if (tit) h.append(el('span', { text: nbsp(tit) }));
    if (MELDEN) h.append(el('button', { type: 'button', class: 'gx-flag', title: 'Problem melden', 'aria-label': 'Problem melden: ' + first, onclick: e => { e.preventDefault(); e.stopPropagation(); openReport(first); } }, icon('flag')));
    if (zu || (at && at.zu)) h.append(el('span', { class: 'gx-nzu' }, linkify(nbsp(zu || at.zu), slug ? { slug, file: '' } : null)));
    return h;
  }

  // Umschalter zwischen neuer Ansicht und Original
  function viewSwitch(on) {
    const b = el('button', {
      type: 'button', role: 'switch', 'aria-checked': String(on), class: 'gx-switch',
      'aria-label': 'Neues Design', title: on ? 'Zum alten Design wechseln' : 'Zum neuen Design wechseln',
      onclick: () => { if (on && tour) tour.pause(); store('gx-off', on ? '1' : '0'); location.reload(); }
    }, el('span', { text: on ? 'Neues Design' : 'Altes Design' }), el('span', { class: 'gx-switch-k', 'aria-hidden': 'true' }, el('span')));
    return b;
  }

  function showNews() {
    const seen = store('gx-seen');
    if (seen === VERSION) return;
    store('gx-seen', VERSION);
    // Neuinstallation (noch keine Einstellungen gespeichert): kein Hinweis
    if (!seen && !Object.keys(localStorage).some(k => k.startsWith('gx-') && k !== 'gx-seen' && k !== 'gx-recent')) return;
    // alle Versionen seit dem letzten gesehenen Hinweis (ohne Angabe: bis zur neuesten mit Neuerungen)
    const cmp = (x, y) => { const p = x.split('.').map(Number), q = y.split('.').map(Number); for (let i = 0; i < 3; i++) if ((p[i] || 0) !== (q[i] || 0)) return (p[i] || 0) - (q[i] || 0); return 0; };
    const rel = seen ? RELEASES.filter(r => cmp(r.v, seen) > 0) : RELEASES.slice(0, RELEASES.findIndex(r => r.neu.length) + 1);
    const neu = rel.flatMap(r => r.neu || []);
    const fix = rel.some(r => r.fix);
    if (!neu.length && !fix) return;
    const top = rel.find(r => r.neu && r.neu.length);
    const box = el('div', { class: 'gx-news', role: 'status' },
      el('div', { class: 'gx-news-h', text: top ? 'Neu in Version ' + top.v.replace(/\.0$/, '') : 'Aktualisiert auf ' + VERSION }));
    if (neu.length) {
      box.append(el('ul', {}, ...neu.slice(0, 5).map(t => el('li', { text: t }))));
      if (neu.length > 5) box.append(el('div', { text: neu.length === 6 ? 'und eine weitere Neuerung' : 'und ' + (neu.length - 5) + ' weitere Neuerungen' }));
    }
    if (fix) box.append(el('div', { class: neu.length ? 'gx-news-fix' : '', text: neu.length ? 'Außerdem: Fehlerbehebungen.' : 'Fehlerbehebungen.' }));
    box.append(
      el('a', { href: CHANGELOG_URL, target: '_blank', rel: 'noopener', text: 'Alle Änderungen' }),
      el('button', { class: 'gx-news-x', type: 'button', 'aria-label': 'Schließen', title: 'Schließen', text: '×', onclick: () => box.remove() }));
    document.body.append(box);
  }

  // Einstellungen und Favoriten liegen im Speicher des Skript-Managers (Tampermonkey) und überstehen damit das Löschen
  // von Cookies und Websitedaten. Der Verlauf bleibt bewusst nur bei den Websitedaten und verschwindet mit ihnen.
  function gmStore(k) { return k !== 'gx-recent' && typeof GM_getValue === 'function' && typeof GM_setValue === 'function'; }
  function store(k, v) {
    try {
      if (v === undefined) {
        const g = gmStore(k) ? GM_getValue(k, null) : null;
        if (g != null) return String(g);
        const l = localStorage.getItem(k);
        if (l != null && gmStore(k)) GM_setValue(k, l); // Einstellungen aus Versionen vor 1.5.0 übernehmen
        return l;
      }
      if (gmStore(k)) GM_setValue(k, String(v));
      localStorage.setItem(k, String(v));
    } catch (e) { return null; }
  }
  function dropStore(k) {
    try {
      if (gmStore(k)) { if (typeof GM_deleteValue === 'function') GM_deleteValue(k); else GM_setValue(k, null); }
      localStorage.removeItem(k);
    } catch (e) { /* ignorieren */ }
  }

  function icon(name) {
    const paths = {
      chat: '<path d="M20 4.5H4v11.5h4V20.5l5-4.5h7z"/><path d="M8 8.7h8M8 12h5"/>',
      flag: '<path d="M5 21V4M5 4.5h13l-3 4.5 3 4.5H5"/>',
      star: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
      back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
      home: '<path d="M4 11l8-7 8 7"/><path d="M6 9.5V20h12V9.5"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
      left: '<path d="M15 6l-6 6 6 6"/>',
      right: '<path d="M9 6l6 6-6 6"/>',
      menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
      book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
      list: '<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
      clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
      columns: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
      x: '<path d="M6 6l12 12M18 6L6 18"/>',
      link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
      layers: '<path d="M12 4l8.5 4.5L12 13 3.5 8.5z"/><path d="M3.5 12.5L12 17l8.5-4.5"/><path d="M3.5 16.5L12 21l8.5-4.5"/>',
      eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
      gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
    };
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = paths[name];
    return s;
  }

  // Schriftart Inter, fest eingebaut statt von Google Fonts geladen (Lizenztext am Ende der Datei)
  const INTER = 'data:font/woff2;base64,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';
  const SWITCH_CSS = `
.gx-switch{position:fixed;right:16px;top:10px;z-index:40;height:44px;display:flex;align-items:center;gap:10px;padding:0 12px 0 16px;border:1px solid #e2e1dc;border-radius:22px;background:#fff;font:500 13px Inter,system-ui,-apple-system,sans-serif;color:#4a4a46;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.06)}
.gx-switch-k{width:34px;height:20px;border-radius:10px;background:#c9c8c2;position:relative;display:block;transition:background .15s}
.gx-switch-k span{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:8px;background:#fff;display:block;transition:left .15s}
.gx-switch[aria-checked="true"] .gx-switch-k{background:#1e3a8a}
.gx-switch[aria-checked="true"] .gx-switch-k span{left:16px}
.gx-swhint{position:fixed;right:16px;top:66px;z-index:40;width:230px;box-sizing:border-box;padding:12px 14px;border-radius:10px;background:#1e3a8a;color:#fff;font:500 13px/1.45 Inter,system-ui,-apple-system,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.25)}
.gx-swhint::before{content:'';position:absolute;right:30px;top:-6px;width:12px;height:12px;background:inherit;transform:rotate(45deg)}
`;

  const CSS = SWITCH_CSS + `
@font-face{font-family:Inter;font-weight:100 900;font-display:swap;src:url("${INTER}") format('woff2')}
:root{--thumb:#8f8f8b;--sbup:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='15' height='15'%3E%3Cpath d='M3.5 9.5h8l-4-4.5z' fill='%238f8f8b'/%3E%3C/svg%3E");--sbdown:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='15' height='15'%3E%3Cpath d='M3.5 5.5h8l-4 4.5z' fill='%238f8f8b'/%3E%3C/svg%3E");--star:#f0b400;--clock:#1a9a8a;--page:#fff;--ink:#333;--head:#1b1b19;--mute:#6b6b66;--faint:#888;--line:#ecebe6;--field:#f7f7f4;--fieldline:#e2e1dc;
--box:#f4f6fa;--boxline:#dfe5ef;--link:#1e40af;--ul:rgba(30,64,175,.6);--hl:#e6ecf7;--hlt:#fdf0b6;--dash:var(--faint);--shadow:rgba(0,0,0,.12);color-scheme:light}
:root[data-gx-theme="dark"]{--thumb:#6f665a;--sbup:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='15' height='15'%3E%3Cpath d='M3.5 9.5h8l-4-4.5z' fill='%238f8577'/%3E%3C/svg%3E");--sbdown:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='15' height='15'%3E%3Cpath d='M3.5 5.5h8l-4 4.5z' fill='%238f8577'/%3E%3C/svg%3E");--star:#e6b93f;--clock:#5fbfae;--page:#1e1b17;--ink:#d3c9bb;--head:#e8dfd1;--mute:#a89d8f;--faint:#958a7c;--line:#2f2a24;--field:#27231e;--fieldline:#37312a;
--box:#27231e;--boxline:#37312a;--link:#8fb4e8;--ul:#8fb4e8;--hl:#332e27;--hlt:#5c4b1e;--dash:#e0b45c;--shadow:rgba(0,0,0,.5);color-scheme:dark}
[data-gx-theme="dark"] .gx-switch{background:var(--field);border-color:var(--fieldline);color:var(--ink)}
[data-gx-theme="dark"] .gx-switch[aria-checked="true"] .gx-switch-k{background:var(--link)}
*{box-sizing:border-box}
html,body.gx{margin:0;height:100%;background:var(--page);color:var(--ink);font-family:Inter,system-ui,-apple-system,sans-serif;-webkit-text-size-adjust:100%}
body.gx{overflow:hidden}
.gx a{color:var(--link);text-decoration:none}
.gx-ext{color:var(--link);text-decoration:underline!important;text-decoration-color:var(--ul)!important;text-decoration-thickness:1px;text-underline-offset:3px}
.gx-ref{white-space:nowrap;text-decoration:underline!important;text-decoration-color:var(--ul)!important;text-decoration-thickness:1px;text-underline-offset:3px}
.gx-ref.gx-long{white-space:normal}
.gx-ref:hover{text-decoration-color:var(--link)!important;text-decoration-thickness:2px}
.gx svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
/* Obere Leiste: nur globale Einstellungen */
.gx-head{position:relative;z-index:20;height:52px;background:var(--page);border-bottom:1px solid var(--line);display:flex;align-items:center;gap:20px;padding:0 20px}
.gx-head-l,.gx-head-r{display:flex;align-items:center;gap:10px;min-width:0}
.gx-head-l,.gx-head-r{flex-shrink:0}.gx-head-r{margin-left:auto}
.gx-hlaws{min-width:0;display:flex;gap:36px;margin-left:24px}
.gx-hgroup{display:flex;align-items:center;gap:6px;min-width:0;flex-shrink:1}.gx-hgroup+.gx-hgroup{flex-shrink:50}
.gx-hicon{display:flex}.gx-hi-star{color:var(--star)}.gx-hi-star svg{fill:currentColor}.gx-hi-clock{color:var(--clock)}.gx-hicon svg{width:14px;height:14px}
.gx-hlist{display:flex;flex-wrap:wrap;gap:0 2px;height:26px;overflow:hidden;min-width:0}
.gx-hlaw{height:26px;line-height:26px;padding:0 7px;border-radius:6px;font-size:12.5px;font-weight:500;color:var(--mute)!important;text-decoration:none!important;white-space:nowrap}
.gx-hlaw:hover{background:var(--field);color:var(--head)!important}.gx-hlaw.gx-cur{background:var(--box);color:var(--head)!important}
.gx-seg{display:flex;border:1px solid var(--fieldline);border-radius:8px;overflow:hidden;height:34px;flex-shrink:0}
.gx-seg button{border:0;background:var(--page);font:inherit;font-size:13px;font-weight:500;color:var(--mute);padding:0 14px;cursor:pointer}
.gx-seg button+button{border-left:1px solid var(--fieldline)}
.gx-seg button[aria-pressed="true"]{background:var(--box);color:var(--head)}
.gx-mbar{display:flex;justify-content:center;padding:8px 16px 0;flex-shrink:0}.gx-view-b:not(.gx-has) .gx-mbar{display:none}
.gx-mbar .gx-seg{height:15px;border-radius:4px;overflow:visible}
.gx-mbar .gx-seg button{position:relative;font-size:10.5px;line-height:13px;padding:0 9px}.gx-mbar .gx-seg button::after{content:'';position:absolute;inset:-6px 0}
.gx-mbar .gx-seg button:first-child{border-radius:3px 0 0 3px}.gx-mbar .gx-seg button:last-child{border-radius:0 3px 3px 0}
.gx-hbtn{height:34px;display:flex;align-items:center;gap:8px;padding:0 12px;border:1px solid var(--fieldline);border-radius:8px;background:var(--page);font:inherit;font-size:13px;font-weight:500;color:var(--mute);cursor:pointer;white-space:nowrap}
.gx-hbtn:hover{color:var(--head)}
.gx-optwrap{position:relative}.gx-optbtn,.gx-homebtn,.gx-splitbtn,.gx-themebtn{padding:0;width:36px;justify-content:center}
.gx-optpanel{position:absolute;right:0;top:calc(100% + 6px);z-index:40;background:var(--page);border:1px solid var(--fieldline);border-radius:8px;box-shadow:0 6px 24px var(--shadow);padding:8px 4px;width:max-content}
.gx-opt{display:flex;align-items:center;gap:9px;padding:6px 12px;font-size:13px;color:var(--ink);cursor:pointer;white-space:nowrap}
.gx-opt input{margin:0;accent-color:var(--link)}.gx-opthr{border:0;border-top:1px solid var(--line);margin:6px 8px}.gx-opt-sub{padding-left:34px}.gx-opt.gx-dis{opacity:.45;cursor:default}
.gx-def{color:inherit!important;text-decoration:underline dashed!important;text-decoration-color:var(--dash)!important;text-decoration-thickness:1px!important;text-underline-offset:3px}
.gx-def:hover{color:var(--link)!important;text-decoration-color:var(--link)!important}
.gx-hbtn svg{width:16px;height:16px}
.gx-ticon{display:flex}
.gx-splitbtn[aria-pressed="true"]{background:var(--box);color:var(--head);border-color:var(--boxline)}
.gx-fbbtn{margin-right:14px}.gx-head .gx-switch{margin-left:14px;position:static;height:34px;box-shadow:none;border-radius:8px;padding:0 10px 0 12px;background:var(--page)}
/* Ansichten */
.gx-views{display:flex;height:calc(100vh - 52px)}
.gx-view{flex:1;min-width:0;display:flex;flex-direction:column;position:relative}
.gx-view-b{flex:0 0 50vw;max-width:calc(100vw - 420px);border-left:1px solid var(--fieldline)}
.gx-vbody{flex:1;min-height:0;display:flex}
.gx-view-b .gx-vbody{flex-direction:row-reverse}
.gx-nav{width:min(260px,calc(100% - 380px));flex-shrink:0;border-right:1px solid var(--line);position:relative;display:flex;flex-direction:column;font-size:13px;background:var(--page)}
.gx-view-b .gx-nav{border-right:0;border-left:1px solid var(--line)}
.gx-view.gx-nav-hidden .gx-nav{display:none}
/* Griffe: nur am sichtbaren Knubbel ziehen, damit der Scrollbalken daneben frei bleibt; die Greiffläche ragt vom Scrollbalken weg */
.gx-knob{position:absolute;top:50%;margin-top:-36px;height:72px;width:16px;cursor:col-resize;z-index:4;touch-action:none}
.gx-grip{right:-13px}.gx-grip-l,.gx-pgrip{right:auto;left:-4px}
.gx-knob span{display:block;box-sizing:border-box;width:6px;height:72px;border-radius:3px;background:var(--boxline);border:1px solid var(--fieldline)}
.gx-knob:hover span,.gx-resizing .gx-knob:active span{background:var(--faint)}
.gx-resizing{cursor:col-resize;user-select:none}
.gx-crumb{position:sticky;top:0;z-index:1;background:var(--page);margin:0 -16px 0 -28px;padding:18px 20px 8px 28px;font-size:12px;color:var(--mute);line-height:1.5}
.gx-view-b .gx-crumb{margin:0 -28px 0 -16px;padding:18px 28px 8px 20px}
.gx-toc{flex:1;min-height:0;overflow-y:auto;padding:0 16px 24px 28px;overscroll-behavior:contain}
.gx-view-b .gx-toc{padding:0 28px 24px 16px}
.gx-g{content-visibility:auto;contain-intrinsic-size:auto 36px;display:block;font-size:12.5px;color:var(--head)!important;font-weight:700;line-height:1.4;margin:16px -8px 4px;padding:3px 8px;border-radius:5px;text-wrap:pretty}
.gx-g.gx-l1{font-size:13.5px}
a.gx-g:hover{text-decoration:underline}
.gx-g.gx-gcur{background:var(--hl)}
.gx-n{content-visibility:auto;contain-intrinsic-size:auto 26px;display:block;color:var(--ink)!important;opacity:.85;padding:5px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gx-n:hover{opacity:1}
.gx-no{font-weight:600;margin-right:.55em;font-variant-numeric:tabular-nums}
.gx-n.gx-in{opacity:1}
.gx-n.gx-cur{color:var(--head)!important;opacity:1;background:var(--hl);margin:0 -8px;padding:5px 8px;border-radius:5px}
/* Spalte über den Normen */
.gx-col{flex:1;min-width:0;display:flex;flex-direction:column}
.gx-cbar{display:grid;grid-template-columns:232px minmax(0,1fr) 232px;align-items:center;height:56px;padding:0 var(--sb,0px) 0 0;border-bottom:1px solid var(--line);flex-shrink:0}
.gx-cside{display:flex;align-items:center;gap:4px;min-width:0}
.gx-cl{padding-left:16px}.gx-cr{justify-content:flex-end;padding:0 16px;margin-right:calc(-1*var(--sb,0px))}.gx-split .gx-cl{padding:0}.gx-split .gx-cr{justify-content:flex-end;padding:0;margin:0}
.gx-view .gx-sbtn{display:none}.gx-split .gx-pbtn{width:32px}.gx-split .gx-sbtn,.gx-slim .gx-sbtn{display:flex;width:auto;gap:5px;padding:0 6px}.gx-sbtn kbd{font:inherit;font-size:11px;line-height:14px;border:1px solid var(--fieldline);border-radius:4px;padding:0 5px;color:var(--faint)}
.gx-split .gx-cbar{grid-template-columns:82px minmax(0,1fr) 82px;gap:6px;padding:0 calc(12px + var(--sb,0px)) 0 12px}.gx-split .gx-vlaw{font-size:14px;max-width:100%}
.gx-cbar .gx-search:not(.gx-sopen){width:200px}body:not(.gx-split) .gx-slim .gx-cbar{grid-template-columns:98px minmax(0,1fr) 98px}.gx-split .gx-search,.gx-slim .gx-search{display:none}.gx-view .gx-search.gx-sopen{display:flex;position:fixed;z-index:62;max-width:none;height:40px;box-sizing:border-box;background:var(--page);box-shadow:0 12px 40px rgba(0,0,0,.3)}
.gx-view .gx-search:not(.gx-sopen) input{color:transparent}.gx-sopen input{font-size:15px}.gx-sopen kbd{display:none}.gx-sopen .gx-sres{left:0;right:0;width:auto;max-width:none}
.gx-tip{position:fixed;z-index:70;padding:5px 9px;border-radius:6px;background:var(--head);color:var(--page);font-size:12px;font-weight:500;white-space:nowrap;pointer-events:none;animation:gx-in .12s ease-out}
.gx-scrim{position:fixed;inset:0;z-index:61;background:rgba(10,14,24,.45);animation:gx-in .12s ease-out}@keyframes gx-in{from{opacity:0}}
.gx-vlaw{display:flex;gap:5px;min-width:0;font-weight:600;font-size:15px;color:var(--head)!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:50vw}
.gx-vlaw:hover{text-decoration:underline}
.gx-vname{min-width:0;overflow:hidden;text-overflow:ellipsis}.gx-vfull,.gx-vshort{flex-shrink:0}.gx-vshort,.gx-split .gx-vfull{display:none}.gx-split .gx-vshort{display:block}
.gx-search{margin:0;width:100%;max-width:320px;display:flex;align-items:center;gap:10px;height:36px;padding:0 12px;border:1px solid var(--fieldline);border-radius:8px;background:var(--field);color:var(--faint)}
.gx-search:focus-within{border-color:var(--ul)}
.gx-search input{flex:1;min-width:0;border:0;background:transparent;font:inherit;font-size:14px;color:var(--head);outline:none}
.gx-search{position:relative}
.gx-sres{position:absolute;top:calc(100% + 6px);left:0;z-index:45;width:520px;max-width:calc(100vw - 40px);max-height:70vh;overflow-y:auto;background:var(--page);border:1px solid var(--fieldline);border-radius:8px;box-shadow:0 8px 28px var(--shadow);padding:4px 0;cursor:default}
.gx-sres-r{left:auto;right:0}
.gx-shead{padding:8px 14px 6px;font-size:12px;color:var(--mute)}.gx-shead2{border-top:1px solid var(--line);margin-top:4px}
.gx-sitem{display:block;padding:8px 14px;border-top:1px solid var(--line);color:var(--ink)!important;text-decoration:none!important}
.gx-sitem.gx-sact{background:var(--hl)}
.gx-stitle{display:block;font-size:13px;color:var(--head);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gx-ssnip{display:block;margin-top:2px;font-size:12px;line-height:1.45;color:var(--mute)}
.gx-sres mark,.gx-qh{background:var(--hlt);color:inherit;border-radius:2px}
.gx-search kbd{font:inherit;font-size:12px;border:1px solid var(--fieldline);border-radius:4px;padding:1px 6px}
.gx-cmid{min-width:0;display:flex;align-items:center;justify-content:center;gap:4px}
.gx-homebtn{color:var(--mute)!important}.gx-homebtn:hover{color:var(--head)!important}
.gx-helpbtn{padding:0;width:34px;justify-content:center;font-size:15px;font-weight:600}
/* Tutorial */
.gx-tour{position:fixed;inset:0;z-index:100;pointer-events:none}
.gx-tdim{position:fixed;inset:0;background:rgba(0,0,0,.62);pointer-events:auto}
.gx-tring{position:fixed;border-radius:10px;box-shadow:0 0 0 2px var(--link)}
.gx-tbox{position:fixed;width:340px;max-width:calc(100vw - 32px);pointer-events:auto;background:var(--page);color:var(--ink);border:1px solid var(--fieldline);border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.35);padding:10px 18px 16px;font-size:14px;line-height:1.55}
.gx-ttop{display:flex;justify-content:space-between;margin:0 -8px 2px}
.gx-tback,.gx-tclose{width:32px;height:32px;display:flex;align-items:center;justify-content:center;border:0;border-radius:8px;background:none;color:var(--mute);cursor:pointer;padding:0}.gx-tback:hover,.gx-tclose:hover{background:var(--field);color:var(--head)}
.gx-tbox h2{margin:0 0 4px;font-size:16px;font-weight:600;color:var(--head)}.gx-tbox p{margin:0;text-wrap:pretty}
.gx-tfoot{display:flex;align-items:center;justify-content:space-between;margin-top:16px}
.gx-tdots{display:flex;gap:7px}.gx-tdots span{width:8px;height:8px;border-radius:4px;background:var(--fieldline)}.gx-tdots .gx-on{background:var(--link)}
.gx-tnext{height:34px;padding:0 16px;border:0;border-radius:8px;background:var(--link);color:var(--page);font:600 13px Inter,system-ui,sans-serif;cursor:pointer}.gx-tnext:hover{filter:brightness(1.1)}
.gx-tnext:focus-visible,.gx-tback:focus-visible,.gx-tclose:focus-visible{outline:2px solid var(--link);outline-offset:2px}
.gx-tarrow{position:fixed;top:10px;width:24px;height:64px}.gx-tarrow[hidden],.gx-tring[hidden]{display:none}.gx-tour .gx-tarrow svg{width:24px;height:64px;stroke:#fff;stroke-width:3}
.gx-tkey{display:flex;align-items:center;gap:12px;margin-top:8px;font-size:13px}.gx-tkey span:first-child{display:flex;gap:4px;width:60px}.gx-tkey kbd{font:12px Inter,system-ui,sans-serif;border:1px solid var(--fieldline);border-radius:4px;padding:3px 8px;background:var(--field)}
/* Startseite */
.gx-home{height:calc(100vh - 52px);overflow-y:auto;padding:0 32px}
.gx-hin{max-width:960px;margin:0 auto;padding:44px 0 32px;display:flex;flex-direction:column}
.gx-home h1{margin:0 0 20px;font-size:26px;font-weight:600;letter-spacing:-.01em;color:var(--head);text-align:center}.gx-home h1 span{font-weight:400;color:var(--mute)}
.gx-home .gx-search{max-width:520px;height:44px;margin:0 auto 36px;z-index:5}.gx-home .gx-search input{font-size:15px}
.gx-home .gx-search .gx-sres{left:0;right:0;width:auto;max-width:none}
.gx-hrow{display:grid;grid-template-columns:150px minmax(0,1fr);align-items:center;gap:16px;padding:12px 0;border-top:1px solid var(--line)}
.gx-hrow:last-child{border-bottom:1px solid var(--line)}
.gx-hrows+.gx-hrows{margin-top:44px}.gx-hrows>h2{margin:0 0 12px;font-size:16px;font-weight:600;color:var(--head)}
.gx-hrow h3{margin:0;font-size:13px;font-weight:500;color:var(--mute)}
.gx-laws{display:flex;flex-wrap:wrap;gap:8px;min-height:32px;align-items:center}
.gx-law{display:inline-flex;align-items:center;height:32px;padding:0 11px;border:1px solid var(--boxline);border-radius:6px;background:var(--box);color:var(--head)!important;font:500 13px Inter,system-ui,sans-serif;white-space:nowrap}
.gx-law:hover{border-color:var(--ul);color:var(--link)!important}
.gx-fav{position:relative;display:inline-flex}.gx-fav .gx-law{padding-right:28px}
.gx-favx{position:absolute;right:3px;top:4px;width:24px;height:24px;border:0;background:none;border-radius:5px;color:var(--faint);font-size:15px;line-height:1;cursor:pointer;padding:0}.gx-favx:hover{color:var(--head);background:var(--hl)}
.gx-favadd{background:none;border-style:dashed;border-color:var(--fieldline);color:var(--mute)!important;cursor:pointer}
.gx-favpick{position:relative}.gx-favpick input{height:32px;width:180px;padding:0 10px;border:1px solid var(--ul);border-radius:6px;background:var(--field);color:var(--head);font:13px Inter,system-ui,sans-serif;outline:none}
.gx-favpick .gx-sres{width:420px}
.gx-hempty{font-size:13px;color:var(--faint)}
.gx-hfeat{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 32px;margin:0;padding:18px 0 0;list-style:none;border-top:1px solid var(--line)}
.gx-hfeat li{display:flex;align-items:center;gap:10px;margin:0;font-size:13px;font-weight:500;color:var(--head)}.gx-hfeat svg{color:var(--mute);stroke-width:1.8}
.gx-hfoot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px 24px;margin-top:40px;font-size:12px;color:var(--faint)}
.gx-hfoot div{display:flex;flex-wrap:wrap;gap:6px 16px}.gx-hfoot a{color:var(--mute)}.gx-hfoot a:hover{text-decoration:underline}
@media (max-width:800px){.gx-hfeat{grid-template-columns:repeat(2,minmax(0,1fr))}.gx-hrow{grid-template-columns:1fr;gap:8px}}
.gx-pbtn{width:36px;height:36px;flex-shrink:0;display:flex;align-items:center;justify-content:center;border:0;border-radius:8px;background:none;color:var(--mute);cursor:pointer}
.gx-pbtn:hover{background:var(--field);color:var(--head)}
.gx-gbar{display:flex;align-items:center;justify-content:center;gap:10px;padding:10px 16px 4px;flex-shrink:0;min-height:48px}
.gx-glabel{font-size:12.5px;font-weight:500;color:var(--mute);text-align:center;text-wrap:balance;min-width:0}
.gx-gnav{width:34px;height:34px;flex-shrink:0;border-radius:17px;border:1px solid var(--boxline);background:var(--box);display:flex;align-items:center;justify-content:center;color:var(--ink)!important;text-decoration:none!important}
.gx-gnav svg{width:16px;height:16px;stroke-width:3}
.gx-gnav:hover{border-color:var(--ul)}
.gx-gnav.gx-off{opacity:.3;pointer-events:none}
.gx-mainwrap{flex:1;min-height:0;position:relative}
.gx-main{contain:strict;scrollbar-gutter:stable;position:absolute;inset:0;overflow-y:auto;padding:0 0 40px;overscroll-behavior:contain}
/* Scrollbalken mit Pfeilen oben und unten, auf jedem System gleich (Firefox behält seine eigenen) */
.gx-main::-webkit-scrollbar,.gx-toc::-webkit-scrollbar,.gx-home::-webkit-scrollbar{width:15px}.gx-main::-webkit-scrollbar-track,.gx-toc::-webkit-scrollbar-track,.gx-home::-webkit-scrollbar-track{background:var(--page)}
.gx-main::-webkit-scrollbar-thumb,.gx-toc::-webkit-scrollbar-thumb,.gx-home::-webkit-scrollbar-thumb{min-height:24px;border:3px solid transparent;border-radius:8px;background:var(--thumb) content-box}.gx-main::-webkit-scrollbar-thumb:hover,.gx-toc::-webkit-scrollbar-thumb:hover,.gx-home::-webkit-scrollbar-thumb:hover{background-color:var(--mute)}
.gx-main::-webkit-scrollbar-button:vertical,.gx-toc::-webkit-scrollbar-button:vertical,.gx-home::-webkit-scrollbar-button:vertical{height:16px;background:var(--sbup) center/15px no-repeat}.gx-main::-webkit-scrollbar-button:vertical:increment,.gx-toc::-webkit-scrollbar-button:vertical:increment,.gx-home::-webkit-scrollbar-button:vertical:increment{background-image:var(--sbdown)}
.gx-main::-webkit-scrollbar-button:vertical:start:increment,.gx-toc::-webkit-scrollbar-button:vertical:start:increment,.gx-home::-webkit-scrollbar-button:vertical:start:increment,.gx-main::-webkit-scrollbar-button:vertical:end:decrement,.gx-toc::-webkit-scrollbar-button:vertical:end:decrement,.gx-home::-webkit-scrollbar-button:vertical:end:decrement{display:none}
/* macOS kennt keine Pfeile am Scrollbalken: dort als Hintergrund gezeichnet, die Klicks übernimmt arrowClicks() */
.gx-mac .gx-main::-webkit-scrollbar,.gx-mac .gx-toc::-webkit-scrollbar,.gx-mac .gx-home::-webkit-scrollbar{background:var(--sbup) center top/15px 16px no-repeat,var(--sbdown) center bottom/15px 16px no-repeat,var(--page)}.gx-mac .gx-main::-webkit-scrollbar-track,.gx-mac .gx-toc::-webkit-scrollbar-track,.gx-mac .gx-home::-webkit-scrollbar-track{background:none;margin:16px 0}
.gx-bars::before,.gx-crumb::before{content:'';position:absolute;left:0;right:0;bottom:100%;height:8px;background:var(--page)}
.gx-bars{position:sticky;top:0;z-index:3;background:var(--page)}
.gx-stream{box-sizing:border-box;max-width:840px;padding:12px 40px 0;margin:0 auto;display:flex;flex-direction:column;gap:16px}
/* Normkästen */
.gx-art{background:var(--box);border:1px solid var(--boxline);border-radius:6px;padding:16px 26px 18px;font-family:Verdana,Geneva,sans-serif;color:var(--ink)}
.gx-nh{margin:0 0 14px;font-size:14px;font-weight:700;line-height:1.35;color:var(--head);text-align:center;text-wrap:balance}
.gx-nh span{display:block;margin-top:2px;line-height:1.4}

.gx-text{font-size:13px;line-height:16.9px;display:flex;flex-direction:column;gap:13px}
.gx-loading{color:var(--faint)}
.gx-ghead{content-visibility:auto;contain-intrinsic-size:auto 40px;text-align:center;margin:18px 0 2px;color:var(--head);font-weight:600;display:flex;flex-direction:column;gap:2px;text-wrap:pretty}.gx-ghead .gx-ghk{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--mute)}.gx-ghead-sub{margin-top:8px}
.gx-sib{content-visibility:auto;contain-intrinsic-size:auto 320px}
.gx-gone{padding-bottom:4px}.gx-gone .gx-nh{margin-bottom:8px;color:var(--faint)}
.gx-abs{margin:0;text-align:left;text-wrap:pretty}
.gx-tn{font-size:11px;color:var(--faint)}
.gx-iref{text-decoration:underline dotted;text-decoration-color:var(--ul);text-underline-offset:3px;cursor:pointer}
.gx-art{position:relative}.gx-sib:has(.gx-back){content-visibility:visible}.gx-back{position:absolute;left:-36px;width:30px;height:30px;border-radius:50%;border:1px solid var(--fieldline);background:var(--page);color:var(--link);font:600 15px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 8px var(--shadow);padding:0}.gx-back:hover{background:var(--hl)}
.gx-iref,.gx-def{text-decoration-thickness:1.5px!important}
.gx-iref:hover{text-decoration-style:solid}
.gx-cite .gx-art .gx-s,.gx-cite .gx-art .gx-num,.gx-cite .gx-complex dt{cursor:copy}
.gx-cite .gx-art .gx-s{padding:0 2px}
.gx-cite .gx-art .gx-s:hover,.gx-cite .gx-art .gx-num:hover,.gx-cite .gx-complex dt:hover{color:var(--link)}
.gx-flash{background:var(--hlt);box-shadow:0 0 0 3px var(--hlt);border-radius:3px;transition:background .4s,box-shadow .4s}
dd.gx-flash,div.gx-flash{box-shadow:0 0 0 6px var(--hlt)}
.gx-news{position:fixed;right:20px;bottom:20px;z-index:60;width:340px;max-width:calc(100vw - 40px);background:var(--box);color:var(--ink);border:1px solid var(--fieldline);border-radius:10px;box-shadow:0 6px 24px var(--shadow);padding:14px 36px 14px 16px;font-size:13px;line-height:1.5;display:flex;flex-direction:column;gap:6px;text-wrap:pretty}
.gx-news-h{font-weight:600;color:var(--head)}.gx-news ul{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px}.gx-news-fix{color:var(--mute)}.gx-news a{color:var(--link);align-self:flex-start}
.gx-news-x{position:absolute;top:6px;right:6px;width:26px;height:26px;border:0;background:none;color:var(--mute);font-size:18px;line-height:1;cursor:pointer;border-radius:6px}.gx-news-x:hover{background:var(--hl)}
.gx-toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,8px);background:var(--head);color:var(--page);padding:8px 14px;border-radius:8px;font-size:13px;opacity:0;pointer-events:none;transition:opacity .15s,transform .15s;z-index:50;max-width:80vw}
.gx-toast.gx-on{opacity:1;transform:translate(-50%,0)}
.gx-hl{background:var(--hlt);box-shadow:0 0 0 2px var(--hlt);border-radius:3px;transition:background .12s}
div.gx-hl,dd.gx-hl{box-shadow:0 0 0 6px var(--hlt)}
.gx-s,.gx-rec{font-size:.7em;line-height:0;vertical-align:baseline;position:relative;top:-.45em;color:var(--faint);margin:0 1px}
.gx-complex dl{display:grid;grid-template-columns:auto 1fr;gap:6px 10px;margin:8px 0}
.gx-complex dt{color:var(--faint)}.gx-complex dd{margin:0}
.gx-complex .jurAbsatz{margin:0}
.gx-complex table{border-collapse:collapse;font-size:12px;display:block;overflow-x:auto}
.gx-complex td,.gx-complex th{border:1px solid var(--boxline);padding:4px 8px;vertical-align:top}
/* Übersichtsseite */
.gx-ov{font-size:14px;color:var(--ink)}
.gx-or{display:flex;align-items:center;border-radius:6px}.gx-or:hover{background:var(--box)}
.gx-obtn{flex:1;min-width:0;display:flex;align-items:baseline;gap:8px;min-height:34px;padding:7px 6px;border:0;background:none;font:inherit;line-height:1.4;color:var(--head);text-align:left;cursor:pointer}
.gx-obtn svg{width:16px;height:16px;color:var(--mute);align-self:flex-start;margin-top:2px}.gx-oopen>.gx-obtn svg{transform:rotate(90deg)}
.gx-olab{flex:0 0 var(--lw,96px);font-size:13px;color:var(--mute)}.gx-oname{min-width:0;text-wrap:pretty}
.gx-orange{flex-shrink:0;padding:7px 10px;font-size:13px;color:var(--mute)!important;font-variant-numeric:tabular-nums;white-space:nowrap}.gx-orange:hover{color:var(--link)!important;text-decoration:underline!important}
.gx-ol0{min-height:42px;margin-top:18px;border-bottom:1px solid var(--line);border-radius:6px 6px 0 0}.gx-ov>div>.gx-ol0:first-child{margin-top:0}.gx-ol0 .gx-obtn{font-size:16px}.gx-ol0 .gx-obtn svg{margin-top:3px}.gx-ol0 .gx-oname,.gx-oopen .gx-oname{font-weight:600}
.gx-ons{padding:4px 0 10px}
.gx-onorm{display:grid;grid-template-columns:var(--nw,52px) minmax(0,1fr);gap:10px;padding:5px 10px;border-radius:6px;font-size:13.5px;line-height:1.4;color:var(--ink)!important}.gx-onorm:hover{background:var(--box)}.gx-onorm:hover span{color:var(--link)}
.gx-onorm b{font-weight:600;color:var(--head);white-space:nowrap}.gx-ogone,.gx-ogone b{color:var(--faint)!important}.gx-ox{display:block;padding:8px 10px}.gx-ox+div{margin-top:14px}div+.gx-ox{margin-top:14px}
/* Problem melden */
.gx-fbbtn,.gx-fbbtn:hover{color:#c8322b;border-color:rgba(200,50,43,.45)}.gx-fbbtn:hover,.gx-fbbtn:focus-visible{background:rgba(200,50,43,.08);border-color:#c8322b}
[data-gx-theme="dark"] .gx-fbbtn{color:#f08a80;border-color:rgba(240,138,128,.4)}[data-gx-theme="dark"] .gx-fbbtn:hover{background:rgba(240,138,128,.1);border-color:#f08a80}
@media (max-width:1100px){.gx-fbbtn{padding:0;width:36px;justify-content:center}.gx-fbbtn span{display:none}}
.gx-rep textarea{display:block;width:100%;min-height:110px;padding:9px 10px;border:1px solid var(--fieldline);border-radius:8px;background:var(--field);font:inherit;line-height:1.45;color:var(--head);resize:vertical;box-sizing:border-box}
.gx-flag{position:absolute;right:8px;top:8px;width:16px;height:16px;padding:0;display:flex;align-items:center;justify-content:center;border:1px solid var(--boxline);border-radius:4px;background:none;color:var(--faint);cursor:pointer}
.gx-flag svg{width:9px;height:9px}.gx-flag::after{content:'';position:absolute;inset:-5px}
.gx-flag:hover,.gx-flag:focus-visible{color:#c8322b;border-color:#c8322b;background:rgba(200,50,43,.1)}[data-gx-theme="dark"] .gx-flag:hover,[data-gx-theme="dark"] .gx-flag:focus-visible{color:#f08a80;border-color:#f08a80}
.gx-rdim{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.4)}
.gx-rep{width:360px;max-width:100%;padding:18px 20px;border:1px solid var(--fieldline);border-radius:12px;background:var(--page);box-shadow:0 12px 40px rgba(0,0,0,.3);font-size:14px;color:var(--ink)}
.gx-rtop{display:flex;align-items:center;justify-content:space-between}.gx-rtop h2{margin:0;font-size:16px;font-weight:600;color:var(--head)}.gx-rx{border:0;background:none;padding:4px;margin-right:-4px;color:var(--mute);cursor:pointer;display:flex}
.gx-rwo{margin:2px 0 10px;font-size:13px;color:var(--mute)}.gx-ropt{display:flex;align-items:center;gap:10px;padding:6px 0;cursor:pointer}.gx-ropt input{margin:0;width:15px;height:15px;accent-color:var(--link)}
.gx-rep input[type="text"]{width:100%;height:36px;margin-top:8px;padding:0 10px;border:1px solid var(--fieldline);border-radius:8px;background:var(--field);font:inherit;color:var(--head)}
.gx-rerr{min-height:20px;margin-top:6px;font-size:13px;color:#c8322b}[data-gx-theme="dark"] .gx-rerr{color:#f08a80}
.gx-rfoot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:4px}.gx-rfoot span{font-size:12px;color:var(--mute)}.gx-rsend{height:34px;padding:0 16px;border:0;border-radius:8px;background:var(--link);color:var(--page);font:inherit;font-weight:500;cursor:pointer}.gx-rsend:disabled{opacity:.6}
/* Anlagen */
.gx-nh .gx-nzu{font-weight:400;font-size:12px;color:var(--mute)}
.gx-ah{text-align:center;font-weight:700;color:var(--head);line-height:1.4;margin:10px 0 0;text-wrap:balance}.gx-ah span{display:block}
.gx-ah0,.gx-ah1{font-size:13.5px}.gx-ah0{margin-top:22px}.gx-ah3{font-weight:600;font-style:italic}.gx-ah4{font-weight:600;font-style:italic}.gx-ahx{text-align:center;font-weight:700;color:var(--head)}
.gx-text>:first-child.gx-ah{margin-top:0}
.gx-fh,.gx-fe{--fees:1;display:grid;grid-template-columns:54px minmax(0,1fr) repeat(var(--fees),minmax(84px,118px));gap:0 14px}
.gx-fh{font-size:11.5px;line-height:1.35;color:var(--mute);align-items:end;margin-bottom:-6px}.gx-fg{text-align:right}
.gx-fe{border-top:1px solid var(--boxline);padding:11px 0 0;row-gap:7px;scroll-margin:80px}.gx-fnr,.gx-fe .gx-fg{font-weight:600;color:var(--head);font-variant-numeric:tabular-nums}
.gx-fnr{grid-column:1}.gx-ft{grid-column:2;display:flex;flex-direction:column;gap:6px}.gx-an{font-size:12.5px}
.gx-fe .gx-fg{align-self:end}.gx-vb>:first-child i:first-child{font-style:normal;font-weight:600;color:var(--head)}.gx-vb{display:flex;flex-direction:column;gap:6px;margin:4px 0}
.gx-fund{font-size:11px;color:var(--faint);margin-top:8px}
.gx-airef{color:var(--link);text-decoration:underline;text-decoration-color:var(--ul);white-space:nowrap}.gx-airef.gx-long,.gx-aref.gx-long{white-space:normal}
.gx-tc{text-align:center}
.gx-tabw{overflow-x:auto}.gx-art .gx-tab{display:table;width:100%;border-collapse:collapse;font-size:12.5px;line-height:1.45}
.gx-art .gx-tab td,.gx-art .gx-tab th{border:0;border-top:1px solid var(--boxline);padding:8px 8px;vertical-align:top;text-align:left;overflow-wrap:break-word}
.gx-art .gx-tab td:first-child,.gx-art .gx-tab th:first-child{padding-left:0}.gx-art .gx-tab td:last-child,.gx-art .gx-tab th:last-child{padding-right:0}
.gx-art .gx-tab th{font-weight:400;font-size:11.5px;color:var(--mute);vertical-align:bottom;border-top:0;padding-bottom:6px}
.gx-art .gx-tab .gx-tc{text-align:center}.gx-art .gx-tab .gx-tr{text-align:right}
.gx-art .gx-tab .gx-tnr{font-weight:600;color:var(--head);white-space:nowrap;font-variant-numeric:tabular-nums}
.gx-art .gx-tab .gx-trh td{padding:20px 0 10px;font-weight:700;color:var(--head)}
.gx-art .gx-bare td{border:0;padding:3px 8px 3px 0}
.gx-tab dl,.gx-pz dl{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;margin:4px 0 6px}.gx-tab dt,.gx-pz dt{color:var(--faint)}.gx-tab dd,.gx-pz dd{margin:0}
.gx-img{max-width:100%;height:auto;vertical-align:middle}[data-gx-theme="dark"] .gx-img{background:#fff;border-radius:4px;padding:3px}
.gx-art .gx-signs .gx-sign{text-align:center;width:190px;color:var(--mute);font-size:12px}.gx-sign .gx-img{display:block;margin:6px auto;max-height:110px}
tr.gx-flash{box-shadow:none}
.gx-g.gx-sub{margin-top:10px}
.gx-pop.gx-pop-anl{width:480px}.gx-pop .gx-fe{border:0;padding:0 0 8px;grid-template-columns:minmax(0,1fr) repeat(var(--fees),auto)}.gx-pop .gx-ft{grid-column:1}.gx-pop .gx-an{grid-column:1/-1;font-size:12px}.gx-pop .gx-fg{grid-column:auto!important}
.gx-pop .gx-abs{margin:0}.gx-pop .gx-complex dl{gap:4px 8px;margin:4px 0}.gx-pop>.gx-abs{margin-bottom:8px}
.gx-chain{display:grid;gap:7px;margin-bottom:10px}.gx-chain>div{display:grid;grid-template-columns:52px 1fr;gap:8px}.gx-chain b{color:var(--head)}.gx-chain .gx-sub{border-top:1px solid var(--boxline);padding-top:7px}
.gx-pz{display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:start;margin-bottom:10px}.gx-pz .gx-img{max-width:110px;max-height:110px}
.gx-sign br{display:none}
.gx-complex table:not(.gx-tab),.gx-complex table:not(.gx-tab) td,.gx-complex table:not(.gx-tab) th{border-color:var(--boxline)!important}
.gx-text:has(>.gx-fe){container-type:inline-size}
@container (max-width:460px){.gx-text>.gx-fh,.gx-text>.gx-fe{grid-template-columns:40px minmax(0,1fr) repeat(var(--fees),76px);column-gap:10px}.gx-text>.gx-fe .gx-an{grid-column:2/-1}}
.gx-note{margin-top:16px;font-size:11px;color:var(--faint);line-height:1.5}
.gx-note summary{cursor:pointer;width:max-content}
.gx-note dd{margin:8px 0 0}
.gx-phint{font-size:13px;color:var(--mute);line-height:1.5;margin:8px 0}
.gx-view-b:not(.gx-has) .gx-nav,.gx-view-b:not(.gx-has) .gx-main,.gx-view-b:not(.gx-has) .gx-vlaw,.gx-view-b:not(.gx-has) .gx-gbar{display:none}
.gx-pop{position:fixed;z-index:50;width:380px;max-width:calc(100vw - 16px);max-height:60vh;overflow:auto;background:var(--page);color:var(--ink);border:1px solid var(--fieldline);border-radius:8px;box-shadow:0 8px 28px var(--shadow);padding:14px 16px;font-family:Verdana,Geneva,sans-serif;font-size:12px;line-height:1.45}
.gx-pop-t{font-weight:700;margin-bottom:6px;color:var(--head)}
.gx-pop p{margin:0 0 6px;text-wrap:pretty}
.gx-pop-more{color:var(--faint)!important}
.gx-pop-acts{display:flex;gap:16px;align-items:center;margin-top:2px;font-family:Inter,system-ui,sans-serif;font-size:13px;font-weight:500}
.gx-pop-side{border:0;background:none;padding:0;font:inherit;color:var(--link);cursor:pointer}
.gx-pop-side:hover{text-decoration:underline}
@media (max-width:1100px){.gx-stream{max-width:800px;padding:12px 20px 0}}
@media print{:root{--page:#fff;--ink:#000;--box:#fff;--boxline:#fff}body.gx{overflow:visible;height:auto}.gx-views{height:auto}.gx-main{position:static;overflow:visible;padding:0}.gx-stream{padding:0}.gx-view-b,.gx-head,.gx-nav,.gx-cbar,.gx-mbar,.gx-gnav,.gx-sib{display:none!important}}
`;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();

/* Lizenz der eingebauten Schriftart Inter (gilt nur für die Schriftart, nicht für das Skript)

Copyright 2020 The Inter Project Authors (https://github.com/rsms/inter)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
https://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded, 
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
*/
