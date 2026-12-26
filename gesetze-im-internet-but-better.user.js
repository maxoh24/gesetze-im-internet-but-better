// ==UserScript==
// @name         Gesetze im Internet (but better)
// @namespace    max.gii
// @version      1.5.13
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
  if (!HOME && !/\/[^/]+\/(?:__|art_)[^/]+\.html$/i.test(location.pathname)) return;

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
        if (/^gx-(defs[1-6]|toc):/.test(k)) { localStorage.removeItem(k); continue; }
        if (!/^gx-(toc2|defs7):/.test(k)) continue;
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
    if (taken()) { hide.remove(); return; }
    introState();
    setTimeout(tidyStorage, 3000);
    const lone = !HOME && !document.querySelector('.jnheader') && LONE_RE.test(location.pathname);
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
      if (HOME && tourPending()) document.body.append(el('div', { class: 'gx-swhint', text: 'Das ist die alte Ansicht. Hier schaltest du zurück, dann geht das Tutorial weiter.' }));
      return;
    }
    // Artikel ohne eigene Seite direkt aufgerufen oder neu geladen: Der Server meldet 404, der Text kommt aus der Gesamtausgabe
    if (lone) {
      loadToc(lawSlug).then(() => fetchDoc(location.pathname)).then(d => build(d)).catch(e => console.error('[GII neu]', e)).then(() => hide.remove());
      return;
    }
    try { if (HOME) buildHome(); else build(); } catch (e) { console.error('[GII neu]', e); }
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
  const lawSlug = pathParts[pathParts.length - 2];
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
  const levelsOf = str => [...str.matchAll(SUNIT1)].map(x => {
    const kw = x[0].match(/(Unterabschnitt|Abschnitt|Untertitel|Titel|Unterkapitel|Kapitel|Unterabteilung|Abteilung|Buch|Teil)/)[1];
    return { k: kindOf(kw), rom: /\b[IVXLC]+\b/.test(x[0]), num: numOf(x[0].replace(/(Unterabschnitt|Abschnitt|Untertitel|Titel|Unterkapitel|Kapitel|Unterabteilung|Abteilung|Buch|Teil)\w*/, '').trim() || '') };
  });
  function internalRefs(text, ctx, after) {
    const f = document.createDocumentFragment();
    if (!text) return f;
    let last = 0, m;
    SREF.lastIndex = 0;
    while ((m = SREF.exec(text))) {
      // "Anlage 1 Teil 2" o. Ä. gehört nicht zur Gliederung des Gesetzes
      if (/(?:Anlage|Anhang|Anhangs|Anlagen)\s+\S+\s*$/.test(text.slice(0, m.index))) continue;
      let slug = srefLaw(text.slice(m.index + m[0].length) + (after || ''), ctx);
      if (!slug) continue;
      let levels = levelsOf(m[0]);
      const book = /^sgb_/.test(ctx.slug) && slug === ctx.slug && levels.find(l => l.k === 'Buch'); // "Drittes Kapitel des Fünften Buches"
      if (book) { slug = sgbSlug('SGB ' + book.num); levels = levels.filter(l => l !== book); }
      if (!slug || !levels.length || levels.some(l => !l.num)) continue;
      f.append(internalRefs0(text.slice(last, m.index), ctx, text.slice(m.index) + (after || '')));
      const label = m[0]; // m wird von der Schleife überschrieben, bevor das Inhaltsverzeichnis da ist
      const sp = el('span', { class: 'gx-sref-wait', text: label });
      f.append(sp);
      resolveSref(slug, levels, slug === ctx.slug ? ctx.file : null).then(r => {
        if (!r) return;
        const a = el('a', { href: r.url, class: 'gx-ref gx-sref', text: label });
        a._sref = { t: r.t, abs: r.items };
        sp.replaceWith(a);
      }).catch(() => {});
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
    const all = [...root.querySelectorAll('a.gx-ref:not(.gx-sref):not(.gx-def)')], shared = all.filter(a => a._own);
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
  function unitTargets(ref, art) {
    art = art || ref.closest('.gx-art');
    if (!art) return [];
    const all = [...art.querySelectorAll('.gx-abs')];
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
      const text = sentGaps([...n.querySelectorAll('.jurAbsatz')].map(a => recText(a)).join(' ').replace(/\s+/g, ' ').trim());
      if (!text || /^\(?(weggefallen|aufgehoben)\)?$/i.test(text)) return null;
      return { bez, file, tit, text, lc: (tit + ' ' + text).toLowerCase(), tl: tit.toLowerCase() };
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
    '*': ['Gebühren und Auslagen', 'Ersten', 'Schlägen', 'Merkmale und Klasse', 'Bundesamt', 'Behörden', 'Bezeichnung'],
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
    const key = 'gx-defs7:' + slug;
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
    let art = null;
    const norms = [...root.querySelectorAll('.jnnorm')];
    const lone = new Map(loneArts(norms).map(x => [x.n, x]));
    for (const n of norms) {
      const be = n.querySelector('.jnenbez');
      if (lone.has(n)) { const { bez } = lone.get(n); art = null; out.push({ n, bez, file: normFile(bez) }); continue; }
      if (!be) {
        const h = n.querySelector('h2 span, h3 span');
        const m = (h ? h.textContent.replace(/\s+/g, ' ').trim() : '').match(/^Art\.?\s*(\S+)$/);
        if (m) art = m[1]; // Unterüberschriften innerhalb eines Artikels lassen ihn bestehen
        continue;
      }
      let bez = be.textContent.replace(/\s+/g, ' ').trim();
      let file = normFile(bez);
      if (/^Art/.test(bez)) art = null;
      else if (art && /^§\s*\S+$/.test(bez)) { file = 'art_' + art + '__' + bez.replace(/^§\s*/, '') + '.html'; bez = 'Art ' + art + ' ' + bez; }
      if (file) out.push({ n, bez, file });
    }
    return out;
  }
  // Absatz ohne eigentlichen Text (weggefallene Normen haben oft nur "-")
  const emptyAbs = n => /^[-–—]?$/.test(n.textContent.replace(/\s+/g, '').replace('*)', ''));
  // Eintrag des Verzeichnisses in Bezeichnung und Titel teilen: "§§ 3 bis 6 (weggefallen)" → ["§§ 3 bis 6", "(weggefallen)"]
  function splitEntry(x) {
    const m = x.match(/^((?:§§|Art\.?)\s*\d+[a-z]*\s+(?:bis|und)\s+\d+[a-z]*|(?:§|Art\.?)\s*\S+(?:\s+§\s*\S+)?)\s*(.*)$/);
    return m ? [m[1], m[2]] : [x, ''];
  }
  function normFile(bez) {
    let m;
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
    for (const { n, bez, file } of gaNorms(doc)) {
      texts.push(n.textContent.replace(/\s+/g, ' '));
      for (const ja of n.querySelectorAll('.jurAbsatz')) {
        const absM = ja.textContent.trim().match(/^\((\d+[a-z]?)\)/);
        for (const b of [ja, ...ja.querySelectorAll('dd')]) {
          const c = b.cloneNode(true);
          c.querySelectorAll('dl').forEach(x => x.remove());
          // amtliche Satzziffern sind sichere Satzgrenzen: Marke → Leerzeichen, Stelle merken
          const cuts = [];
          const t = sentGaps(recText(c, true).replace(/\s+/g, ' ').trim()).split(/\s*\uE000\d+\uE001/).reduce((a, x) => { const l = a + (a ? ' ' : ''); if (a) cuts.push(l.length); return l + x.trim(); }, '');
          // Satzgrenzen wie in der Normansicht, damit "§ 4 Abs. 3" nicht als Satzende gilt
          const bounds = [];
          if (cuts.length) [0, ...cuts].forEach((a, i, all) => bounds.push([a, i + 1 < all.length ? all[i + 1] - 1 : t.length]));
          else for (let at = 0, ss = splitSentences(t), i = 0; i < ss.length; i++) { const a = t.indexOf(ss[i], at); at = a + ss[i].length; bounds.push([a, at]); }
          for (const mm of t.matchAll(/\(([^()]{2,80})\)/g)) {
            if (!t.slice(0, mm.index).replace(/^\(\d+[a-z]?\)\s*/, '').trim()) continue; // Zwischenüberschrift einer Nummer
            const inner = mm[1].trim();
            if (/\d|§|Art\.|Abs\.|BGBl|z\.\s?B\.|vgl\.|siehe|usw|weggefallen|aufgehoben|\/|Satz|Nummer|Absatz/.test(inner)) continue;
            // Kurztitel einer zitierten Vorschrift, keine Definition: "Verordnung (EU) … (Beweisaufnahme) (ABl. L 405 …"
            if (/^\s*\((?:ABl|BGBl)/.test(t.slice(mm.index + mm[0].length)) && !/kodex$/i.test(inner)) continue;
            const parts = inner.split(/,\s*|\s+oder\s+/);
            if (parts.some(p => /-$/.test(p.trim()))) continue; // "Finanz-, Investitions- und Personalplanung"
            const [b0, s1] = bounds.find(b => mm.index < b[1]) || [0, t.length];
            const ps = t.lastIndexOf('; ', mm.index);
            const s0 = Math.max(b0, ps < 0 ? 0 : ps + 2);
            let sent = t.slice(s0, s1).replace(/^\(\d+[a-z]?\)\s*/, '');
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
              out.push({ term: x, file, bez, abs: absM ? absM[1] : '', sent, n: 0 });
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
          if (used.has(d) || d.file === art.dataset.file) return;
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
    const key = 'gx-toc2:' + slug;
    const known = d => { d.forEach(x => { if (x.g) loneUrls.add('/' + slug + '/' + x.f); }); return d; };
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
      if (href && /^(__|art_)/i.test(href)) d.push({ f: href, x: a.textContent.replace(/\s+/g, ' ').trim() });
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
    if (/^[IVXLC]+\.?$/.test(label)) return '#roman';
    if (/^\d+\.?$/.test(label)) return '#arab';
    if (/^[A-Z]\.$/.test(label)) return '#alpha';
    const m = label.match(/(Unterabschnitt|Abschnitt|Untertitel|Titel|Unterkapitel|Kapitel|Unterabteilung|Abteilung|Buch|Teil)/);
    return m ? m[1] : label;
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
    if (!d.art) { d.art = el('div', { class: 'gx-art', 'data-file': d.N.file }); d.art.append(...d.nodes.map(n => renderAbsatz(n, { slug: d.N.slug, file: d.N.file }))); }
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
    const url = a._sref ? a.getAttribute('href') : await resolveUrl(new URL(a.getAttribute('href'), location.href).pathname);
    if (url.includes('#')) return; // Stelle in der Gesamtausgabe: keine Vorschau, Klick führt hin
    const data = a._sref || await normData(url);
    if (!data || !a.matches(':hover')) return;
    const shown = a._sref ? data.abs.slice(0, 12) : previewParts(a, data);

    // "Hier öffnen" = in der Spalte, in der der Verweis steht; "daneben" = in der anderen Spalte
    const inRight = !!(viewB && viewB.root.contains(a));
    const here = () => { const v = inRight ? viewB : viewA; closePop(); if (v) v.jump = v.jumpFrom(a); if (inRight) viewB.load(url); else navMain(url); };
    const side = () => { closePop(); if (inRight) navMain(url); else openSplit(url); };
    const sideLabel = inRight ? 'Links daneben öffnen' : (viewB ? 'Rechts daneben öffnen' : 'Daneben öffnen');

    closePop();
    pop = el('div', { class: 'gx-pop', role: 'dialog' },
      el('div', { class: 'gx-pop-t', text: data.t }),
      ...shown.map(s => el('p', { text: s })),
      data.abs.length > shown.length ? el('p', { class: 'gx-pop-more', text: '…' }) : null,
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
  const NORM_RE = /^\/[^/]+\/(?:__|art_)[^/]+\.html$/i;
  function navMain(url, fromHistory) {
    return resolveUrl(url).then(u => {
      if (HOME || u.includes('#') || !NORM_RE.test(u)) { location.href = u; return; }
      if (!fromHistory && u !== location.pathname) history.pushState({ gx: 1 }, '', u);
      viewA.load(u);
    });
  }
  function jumpUrl(q, defSlug) {
    q = q.trim().replace(/§/g, ' ').replace(/\s+/g, ' ').trim();
    if (!q) return null;
    const lawOf = t => { t = t.replace(/^(sgb)\s+([ivx]+)$/i, (m, x, r) => x + ' ' + romNum(r.toUpperCase())); return slugForAbbr(t) || null; };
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
    if (!lawAbbr) { lawAbbr = REV[slug] || slug.toUpperCase(); lawName += ' (' + lawAbbr + ')'; }
    const pick = sel => { const a = doc.querySelector(sel); return a ? new URL(a.getAttribute('href'), location.origin + url).pathname : null; };
    return {
      url, slug, file: url.split('/').pop(), lawName, lawAbbr,
      bez: ((h1.querySelector('.jnenbez') || {}).textContent || '').trim(),
      tit: ((h1.querySelector('.jnentitel') || {}).textContent || '').trim(),
      abs: body ? [...body.querySelectorAll(':scope > div > .jurAbsatz')].filter(n => !emptyAbs(n)) : [],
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
    v.input = el('input', { 'aria-label': 'Paragraph, Gesetz oder Stichwort', title: HOME ? null : 'Paragraph, Gesetz oder Stichwort (' + ALT + ' + Enter öffnet rechts daneben)', placeholder: HOME ? 'Paragraph, Gesetz oder Stichwort' : null, spellcheck: 'false', autocomplete: 'off' });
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
      if (right && !HOME) { openSplit(a.getAttribute('href'), false, sTerms); return; }
      v.pendingQ = sTerms; a.click();
    };
    // Gesetz öffnen: erste Norm laut Inhaltsverzeichnis
    const openLaw = async (slug, right) => {
      v.input.value = '';
      let d = null;
      try { d = await loadToc(slug); } catch (e) { /* ohne Verzeichnis */ }
      const first = d && d.find(x => x.f);
      const u = first ? '/' + slug + '/' + first.f : '/' + slug + '/index.html';
      if (right && !HOME && NORM_RE.test(u)) openSplit(u);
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
      if (e.key === 'Enter' && e.altKey && !HOME) {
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
      else if (isMain) location.href = u;
      else { v.leaveSearch(); openLaw(u.split('/')[1]); }
    } }, icon('search'), v.input, el('kbd', { text: '/' }), v.sres);
    // Das Feld geht an Ort und Stelle auf (aus dem kleinen Feld bzw. der Lupe heraus), der Rest wird abgedunkelt
    let scrim = null;
    v.openSearch = () => {
      if (!HOME && !scrim) {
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
    v.input.addEventListener('focus', () => { if (!HOME && !scrim) v.openSearch(); });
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
    if (!HOME && typeof ResizeObserver === 'function') new ResizeObserver(() => {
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
        if (href && href !== '#') { const j = v.jumpFrom(a); resolveUrl(new URL(href, location.origin + (v.url || '/')).pathname).then(u => { v.jump = j; v.load(u); }); }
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

    // Norm laden und anzeigen (Hauptansicht: aus der Seite selbst)
    v.load = async (url, doc, force) => {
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
        if (jump) v.arrive(jump);
        if (MODE(v) === 'gesetz' && v.syncToc) v.syncToc(file);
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
        normHead(N.bez, N.lawAbbr, N.tit),
        el('div', { class: 'gx-text' }, ...N.abs.map(n => renderAbsatz(n, ctx))));
      if (N.notes.length) v.article.append(notesEl(N.notes));
      v.stream.replaceChildren(v.article);
      v.main.scrollTop = 0;
      v.focus = isMain ? flashTarget(v.article, location.hash) : null;
      if (q) { v.focus = markQuery(v.article, q) || v.focus; v.toCurrent(); }
      tidyRefs(v.article, N.slug);
      markDefs(v.article, N.slug, N.lawAbbr);
      if (v.focus) v.toCurrent();
      if (jump) v.arrive(jump);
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
      const grp = hIdx >= 0 ? d[hIdx] : null;
      const sec = /^Art/.test(d[ga].x) ? 'Art. ' : '§§ ';
      const range = ga === gb ? short(d[ga].f) : sec + d[ga].x.split(' ')[1] + '–' + splitEntry(d[gb].x)[0].split(/\s+/).pop();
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
        v.groupLabel.textContent = [grp && grp.h, grp && grp.n].filter(Boolean).join(' · ') || N.lawAbbr;
      }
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
        normHead(eb, N.lawAbbr, et, base + f),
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
          s.sec.querySelector('.gx-loading').replaceWith(el('div', { class: 'gx-text' }, ...n.abs.map(x => renderAbsatz(x, ctx))));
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
      const abs = [...n.querySelectorAll('.jnhtml > div > .jurAbsatz')].filter(x => !emptyAbs(x));
      const ph = sec.querySelector('.gx-loading');
      if (!abs.length) { sec.classList.add('gx-gone'); if (ph) ph.remove(); return; }
      const ctx = { slug: N.slug, file: sec.dataset.file };
      ph.replaceWith(el('div', { class: 'gx-text' }, ...abs.map(x => renderAbsatz(x, ctx))));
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
      if (file === N.file) { out.push(v.article); continue; }
      const tit = ((n.querySelector('.jnentitel') || {}).textContent || '').replace(/\s+/g, ' ').trim();
      const len = (n.querySelector('.jnhtml') || n).textContent.length;
      const ph = el('div', { class: 'gx-text gx-loading' });
      ph.style.minHeight = Math.min(4000, Math.round(len / 90) * 24 + 8) + 'px';
      const sec = el('section', { class: 'gx-art gx-sib', 'data-file': file, 'data-bez': bez, 'data-law': N.lawAbbr, 'data-title': bez + ' ' + N.lawAbbr + (tit ? ' – ' + tit : '') },
        normHead(bez, N.lawAbbr, tit, base + file), ph);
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
      el('div', { class: 'gx-head-r' }, themeBtn, optWrap, tourButton('norm'), viewSwitch(true)));

    document.body.replaceChildren(header, el('div', { class: 'gx-views' }, viewA.root));
    document.body.className = 'gx' + (store('gx-cite') === '1' ? ' gx-cite' : '');
    syncTheme();
    document.title = (N.bez + ' ' + N.lawAbbr).trim() + (N.tit ? ' – ' + N.tit : '');

    docCache.set(location.pathname, Promise.resolve(srcDoc));
    viewA.load(location.pathname, srcDoc);
    window.addEventListener('popstate', () => { if (NORM_RE.test(location.pathname)) navMain(location.pathname, true); });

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
      const a = e.target.closest && e.target.closest('a.gx-ref');
      if (!a) return;
      clearTimeout(popTimer); clearTimeout(hideTimer);
      popTimer = setTimeout(() => preview(a), 250);
    });
    document.body.addEventListener('mouseout', e => {
      const a = e.target.closest && e.target.closest('a.gx-ref');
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
        resolveUrl(new URL(a.getAttribute('href'), location.href).pathname).then(u => openSplit(u));
        return;
      }
      // Normlinks in der Hauptansicht ohne Neuladen öffnen (⌘/Strg/⇧ behalten ihr übliches Verhalten)
      if (viewA.root.contains(a) && a !== viewA.lawEl && !e.metaKey && !e.ctrlKey && !e.shiftKey && a.getAttribute('href') && a.getAttribute('href') !== '#') {
        const u = new URL(a.getAttribute('href'), location.href);
        if (u.host === location.host && NORM_RE.test(u.pathname) && !u.hash) { e.preventDefault(); closePop(); viewA.jump = viewA.jumpFrom(a); navMain(u.pathname); }
      }
    });

    // Zitat kopieren
    document.body.addEventListener('click', e => {
      const mark = e.target.closest && document.body.classList.contains('gx-cite') && e.target.closest('.gx-art .gx-s, .gx-art .gx-num, .gx-art dt');
      if (!mark) return;
      const c = citeOf(mark);
      if (!c) return;
      e.preventDefault();
      copyText(c.text).then(ok => toast(ok ? 'Kopiert: ' + c.text : c.text));
      const target = mark.classList.contains('gx-s') ? mark.closest('.gx-sen') : mark.tagName === 'DT' ? mark.nextElementSibling : mark.classList.contains('gx-nb') ? mark : mark.closest('.gx-abs');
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
  const TOURS = {
    home: [
      { title: 'Willkommen!', text: 'Hier siehst du in vier kurzen Schritten, was es mit dieser Seite auf sich hat. Über das „?“ oben rechts kannst du sie jederzeit wiederholen.' },
      { title: 'Keine neue Website', text: 'Du bist weiterhin auf gesetze-im-internet.de, wie du oben in der Adresszeile siehst. Das Skript ändert nur, wie die Website in deinem Browser angezeigt wird.', address: true },
      { title: 'Zurück zur alten Ansicht', text: 'Mit diesem Schalter wechselst du jederzeit zur alten Ansicht und wieder zurück. Probier es gerne aus, das Tutorial geht danach hier weiter.', at: () => [document.querySelector('.gx-switch')] },
      { title: 'Hell und dunkel', text: 'Hier schaltest du den Nachtmodus ein und aus. Solange du nichts auswählst, richtet sich die Seite nach deinem System.', at: () => [document.querySelector('.gx-themebtn')] },
      { title: 'Optionen', text: 'Hier findest du weitere Einstellungen, zB zu Legaldefinitionen und zum Kopieren von Zitaten.', at: optParts, gap: 2, enter: () => showOpts(true), leave: () => showOpts(false) }
    ],
    norm: [
      { title: 'Drei Ansichten', text: '„Norm“ zeigt nur die aufgerufene Norm, „Abschnitt“ alle Normen der Gliederungseinheit und „Gesamt“ das ganze Gesetz untereinander.', at: () => [...document.querySelectorAll('.gx-seg')].filter(x => x.offsetWidth) },
      { title: 'Parallelansicht', text: 'Öffnet rechts ein zweites Fenster. Dort kannst du zB ein anderes Gesetz aufrufen. Jede Seite hat ihre eigene Suche und ihren eigenen Umschalter für die drei Ansichten. Ein weiterer Klick schließt es wieder.', at: () => [document.querySelector('.gx-splitbtn')] },
      { title: 'Tastatursteuerung', text: 'Die Pfeiltasten kannst du hier gleich ausprobieren.', at: () => [document.querySelector('.gx-view-a .gx-col')], inside: true, keys: true,
        extra: () => MODE(viewA) === 'norm' ? [keyRow(['←', '→'], 'vorige / nächste Norm'), keyRow(['/'], 'Suche')]
          : [keyRow(['↑', '↓'], 'vorige / nächste Norm'), keyRow(['←', '→'], 'voriger / nächster Abschnitt'), keyRow(['/'], 'Suche')] }
    ]
  };
  function tourButton(name) {
    return el('button', { class: 'gx-hbtn gx-helpbtn', type: 'button', 'data-tip': 'Kurze Einführung', 'aria-label': 'Kurze Einführung', text: '?', onclick: () => startTour(name, 0) });
  }
  function startTour(name, from) {
    if (tour) tour.end();
    const steps = TOURS[name];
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
  // „|“: Trennstellen für den Blocksatz (nicht jeder Browser trennt Deutsch von selbst)
  const FEATURES = [
    ['Bessere Verweise', 'Ver|lin|kun|gen und far|bi|ge Her|vor|he|bun|gen, op|tio|nal auch Le|gal|de|fi|ni|tio|nen.'],
    ['Vorschau', 'Beim Ho|vern über einen Ver|weis wird eine – ggf. ab|satz|ge|naue – Vor|schau an|ge|zeigt.'],
    ['Drei Ansichten', 'Wahl|wei|se eine ein|zel|ne Norm, der über|ge|ord|ne|te Ab|schnitt oder das ganze Ge|setz.'],
    ['Parallelansicht', 'Es können auch zwei Ge|set|ze ne|ben|ein|an|der an|ge|zeigt wer|den.'],
    ['Nachtmodus', 'Der Wech|sel zwi|schen hell und dun|kel ist ma|nu|ell oder au|to|ma|tisch mög|lich.'],
    ['Weitere Funktionen', 'Such|funk|tion, Tas|ta|tur|steue|rung, Wech|sel zur alten An|sicht und vieles mehr.']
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
    const open = [viewA, viewB].map(v => v && v.N && v.N.slug).filter(Boolean);
    const chip = ([slug, label]) => {
      const cur = open.includes(slug);
      return el('a', { class: 'gx-hlaw' + (cur ? ' gx-cur' : ''), href: '/' + slug + '/index.html', text: label, title: label + ' öffnen', onclick: async e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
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

    // Gesetz öffnen: erste Norm laut Inhaltsverzeichnis. Die Adresse wird schon beim Zeigen ermittelt,
    // damit auch „in neuem Tab öffnen“ in der neuen Ansicht landet.
    const lawLink = (slug, label) => {
      const a = el('a', { class: 'gx-law', href: '/' + slug + '/index.html', text: label });
      const ready = () => loadToc(slug).then(d => { const f = d.find(x => x.f); if (f) a.href = '/' + slug + '/' + f.f; }).catch(() => { /* Original-Inhaltsverzeichnis */ });
      a.addEventListener('mouseenter', ready);
      a.addEventListener('focus', ready);
      a.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || !/index\.html$/.test(a.getAttribute('href'))) return;
        e.preventDefault();
        ready().then(() => { location.href = a.href; });
      });
      return a;
    };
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
      el('header', { class: 'gx-head' }, el('div', { class: 'gx-head-l' }), el('div', { class: 'gx-head-r' }, themeBtn, optionsButton(() => {}), tourButton('home'), viewSwitch(true))),
      el('main', { class: 'gx-home' }, el('div', { class: 'gx-hin' },
        el('h1', {}, 'Gesetze im Internet ', el('span', { text: '(but better)' })), form,
        el('section', { class: 'gx-hrows', 'aria-label': 'Eigene Gesetze' }, row('Favoriten', favs), row('Verlauf', recent)),
        el('section', { class: 'gx-hrows' }, el('h2', { text: 'Wichtige Gesetze für Studium und Referendariat' }),
          ...AREAS.map(([name, m]) => row(name, el('div', { class: 'gx-laws' }, ...Object.keys(m).map(k => lawLink(m[k], k)))))),
        el('section', { class: 'gx-hrows' }, el('h2', { text: 'Features' }),
          el('div', { class: 'gx-hfeat' }, ...FEATURES.map(([t, x]) => el('div', {}, el('h3', { text: t }), el('p', { text: x.replace(/\|/g, '\u00ad') }))))),
        el('footer', { class: 'gx-hfoot' },
          el('div', {}, el('span', { text: 'Seiten in der alten Ansicht:' }), foot('aktuell.html', 'Alle Gesetze A–Z'), foot('aktuDienst.html', 'Aktualitätendienst'), foot('hinweise.html', 'Hinweise'), foot('impressum.html', 'Impressum'), foot('datenschutz.html', 'Datenschutz')),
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
  function normHead(bez, abbr, tit, href) {
    const h = el(href ? 'h2' : 'h1', { class: 'gx-nh' });
    const first = nbsp((bez + ' ' + abbr).trim());
    h.append(el('span', { class: 'gx-nb', text: first }));
    if (tit) h.append(el('span', { text: nbsp(tit) }));
    return h;
  }

  // Umschalter zwischen neuer Ansicht und Original
  function viewSwitch(on) {
    const b = el('button', {
      type: 'button', role: 'switch', 'aria-checked': String(on), class: 'gx-switch',
      title: on ? 'Zur Originalansicht von Gesetze im Internet wechseln' : 'Zur neuen Ansicht wechseln',
      onclick: () => { if (on && tour) tour.pause(); store('gx-off', on ? '1' : '0'); location.reload(); }
    }, el('span', { text: 'Neue Ansicht' }), el('span', { class: 'gx-switch-k', 'aria-hidden': 'true' }, el('span')));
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
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap');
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
.gx-head .gx-switch{position:static;height:34px;box-shadow:none;border-radius:8px;padding:0 10px 0 12px;background:var(--page)}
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
.gx-hfeat{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px 32px;padding-top:18px;border-top:1px solid var(--line)}
.gx-hfeat h3{margin:0 0 4px;font-size:13px;font-weight:600;color:var(--head)}
.gx-hfeat p{margin:0;font-size:13px;line-height:1.5;color:var(--mute);text-align:justify;hyphens:auto}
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
