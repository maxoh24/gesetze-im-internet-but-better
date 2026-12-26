// Chrome-Erweiterung „Gesetze im Internet (but better)“
// Wird von build.py vor das Skript gesetzt und bildet den Speicher von Tampermonkey (GM_*) mit chrome.storage nach.
const gmDaten = Object.create(null);
function GM_getValue(k, d) { return k in gmDaten ? gmDaten[k] : d; }
function GM_setValue(k, v) {
  gmDaten[k] = v;
  // nach einem Update der Erweiterung ist die Verbindung in noch offenen Tabs weg; dort gilt der Wert bis zum Neuladen
  try { chrome.storage.local.set({ [k]: v }).catch(() => {}); } catch (e) { /* ignorieren */ }
}
function GM_deleteValue(k) {
  delete gmDaten[k];
  try { chrome.storage.local.remove(k).catch(() => {}); } catch (e) { /* ignorieren */ }
}
// Änderungen aus anderen Tabs übernehmen
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local') return;
  for (const k in c) if ('newValue' in c[k]) gmDaten[k] = c[k].newValue; else delete gmDaten[k];
});
// Der Speicher antwortet erst nach einem Augenblick: Seite so lange verbergen, damit die alte Ansicht nicht aufblitzt
const vorhang = document.createElement('style');
vorhang.textContent = 'body{visibility:hidden}';
document.documentElement.appendChild(vorhang);
chrome.storage.local.get(null).then(d => Object.assign(gmDaten, d), () => {}).then(() => {
  try { skript(); } finally { vorhang.remove(); }
});
