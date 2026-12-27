# Änderungen

## 1.7.4 (27.12.2026)

**Fehlerbehebungen**
- Legaldefinitionen: Bloße Aufzählungen in Klammern wie „(Einkünfte, Umsätze, Vermögen)“ in § 64 AO gelten nicht mehr als Definition.
- Legaldefinitionen: Allgemeine Wörter wie „Verpflichteter“ (§ 154 AO) werden nur noch im Umfeld der Norm markiert, die sie definiert.
- Legaldefinitionen: Die Vorschau zeigt jetzt auch die Nummern einer Aufzählung.
- Bei „des zweiten und dritten Abschnitts“ (zB § 69 GmbHG) ist jetzt jeder genannte Abschnitt verlinkt.

## 1.7.3 (27.12.2026)

**Fehlerbehebungen**
- Links auf PDF-Dokumente in Anlagen fehlten (zB Anlage 1 GmbHG, Anlage 8 FeV).

## 1.7.2 (27.12.2026)

**Fehlerbehebungen**
- Anhänge, die in „Nummer 1“, „Nummer 2“ usw. gegliedert sind (zB Anhang I GefStoffV): Die Nummern sind jetzt Überschriften, stehen im Inhaltsverzeichnis, und Verweise darauf führen zum richtigen Abschnitt.
- Beginnt die Absatzzählung in einem Anhang mehrfach neu (zB GefStoffV, ArbStättV), zeigt „Absatz 2“ nur noch auf den Absatz im selben Unterabschnitt. Verweise, die sich nicht eindeutig zuordnen lassen, werden nicht mehr verlinkt.

## 1.7.1 (27.12.2026)
- Startseite: Die Features stehen jetzt kompakt mit Symbolen statt mit Beschreibungen.

## 1.7.0 (27.12.2026)
- **Übersichtsseite für jedes Gesetz** (zB gesetze-im-internet.de/bgb/): das Inhaltsverzeichnis zum Auf- und Zuklappen, mit Suche und den Downloads als PDF, XML und EPUB. Aufgeklappte Abschnitte bleiben beim Zurückkehren offen, und die Suche des Browsers (Strg+F) klappt sie von selbst auf.
- Ein Klick auf ein Gesetz (Startseite, Favoriten, Verlauf, Suche) öffnet jetzt diese Übersicht statt der ersten Norm. In der Parallelansicht öffnet sich weiterhin die erste Norm.
- **Problem melden:** über das Fähnchen an jeder Norm.
- **Feedback:** über den Knopf oben in der Leiste, für allgemeine Probleme, Wünsche und Ideen.
- Der Schalter oben rechts heißt jetzt „Neues Design“ bzw. „Altes Design“.
- Die Einführung über „?“ erklärt auch das Melden von Fehlern und den Feedback-Knopf.

**Fehlerbehebungen**
- Die Gliederung einiger Gesetze war zu tief verschachtelt (zB EStG „a)“ bis „h)“, KWG „5a.“ bis „5e.“, Abschnitt IVa GG).
- In der Einführung öffnet „/“ jetzt die Suche.

## 1.6.0 (27.12.2026)
- **Anlagen und Anhänge** erscheinen in der neuen Ansicht, zB Kostenverzeichnis (GKG), Vergütungsverzeichnis (RVG), Verkehrszeichen (StVO), Anhang 1 der 4. BImSchV und das Muster für die Widerrufsbelehrung (EGBGB). Sie stehen im Inhaltsverzeichnis; lange Anlagen mit ihrer eigenen Gliederung.
- **Verweise auf Anlagen** sind verlinkt und haben eine Vorschau, zB „Absatz 2 der Anmerkung zu Nummer 2300 des Vergütungsverzeichnisses“, „Nummer 7.8 der Anlage 1 zum UVPG“ oder „Zeichen 325.1“ (mit Bild).
- **4. BImSchV und UVPG:** Die Vorschau setzt die Beschreibung einer Anlage aus den übergeordneten Nummern zusammen.
- **Suche:** `3104 vv`, `1210 kv gkg`, `vorb 3 vv`, `zeichen 325.1` oder `anlage 1 rvg` springt direkt zur Stelle.

**Fehlerbehebungen**
- „Abschnitt 4 des Kostenverzeichnisses“ führte im GvKostG in den vierten Abschnitt des Gesetzes.
- Lange Gesetzesnamen in Klammern werden gekürzt (zB „RVG“ statt „Rechtsanwaltsvergütungsgesetz - RVG“).

## 1.5.14 (27.12.2026)
- Die Schriftart Inter ist jetzt im Skript enthalten und wird nicht mehr von Google Fonts geladen. Das Skript ruft damit nur noch Seiten von gesetze-im-internet.de ab.

## 1.5.13 (26.12.2026)

**Fehlerbehebungen**
- Der Kurztitel einer zitierten Vorschrift gilt nicht mehr als Legaldefinition (zB „Beweisaufnahme“ in § 363 ZPO, dort Teil des Namens der Verordnung (EU) 2020/1783). Innerhalb solcher Titel werden auch keine anderen Begriffe mehr markiert.

## 1.5.12 (26.12.2026)
- Weitere Gesetze und Verordnungen werden mit ihrem Kurztitel erkannt (zB Produktsicherheitsgesetz, Berufsbildungsgesetz, Makler- und Bauträgerverordnung).

**Fehlerbehebungen**
- Verweise führten ins falsche Gesetz, wenn der Gesetzesname ohne Artikel („§ 26 Abs. 2 Insolvenzordnung“), klein („§ 12 des eID-Karte-Gesetzes“) oder zweigliedrig („§ 83 des Gerichts- und Notarkostengesetzes“) geschrieben ist.
- „§ 8 der in § 1 genannten Verordnung“ und Verweise auf unbekannte Änderungsgesetze bleiben Text.
- Verweise auf Artikel, die auf der Website zusammengefasst sind (zB Art. 279 EGStGB in „Art 18 bis 287“), führen auf die richtige Seite.

## 1.5.11 (26.12.2026)
- Mehrdeutige Ketten: Nennt ein Satz erst am Ende ein anderes Gesetz („nach den §§ 9 und 10 oder nach Maßgabe des § 18 des Umweltauditgesetzes“), prüft das Skript, zu welchem Gesetz die ersten Paragraphen gehören. Es vergleicht dazu, ob es die zitierte Stelle dort gibt und ob die Norm inhaltlich passt.
- Vorschau: Werden mehrere Absätze zitiert („§ 439 Absatz 2, 3 und 6 Satz 2“), erscheinen bis zu drei davon. Bisher war es nur der erste.

**Fehlerbehebung**
- „Absatz 2, 3 und 6 Satz 2“: „Satz 2“ gehört nur zu Abs. 6. Abs. 2 und 3 werden jetzt ganz hervorgehoben.

## 1.5.10 (26.12.2026)
Ergebnis einer Prüfung von 172 Gesetzen (rund 22.800 Normen).

- Verweise auf rund 180 weitere Gesetze und Verordnungen werden mit ihrem Kurztitel erkannt (zB Infektionsschutzgesetz, Geldwäschegesetz, Umwandlungssteuergesetz).
- Vorschau: Bei langen Absätzen beginnt sie an der zitierten Stelle, zB bei „§ 53 Absatz 1 Satz 1 Nummer 5 StPO“ mit Nr. 5. Bisher war die Stelle dort oft abgeschnitten.
- „§ 226 Absatz 1 in Verbindung mit Absatz 2“: Auch der zweite Teil ist verlinkt und führt zu § 226.

**Fehlerbehebungen**
- Satzzählung: Sätze, die mit „§“ beginnen („§ 22a Absatz 2 gilt entsprechend.“), werden als eigener Satz gezählt. Abkürzungen wie „a. D.“ und „48. Lebensjahr“ trennen keinen Satz mehr.
- Sozialgesetzbücher: „§ 28p des Vierten Buches“ führt in das SGB IV und nicht mehr in das Gesetz, in dem der Verweis steht.
- Verweise auf das SGB X und die Handelsregisterverordnung führten auf eine nicht vorhandene Seite.
- Kataloge wie § 100a StPO: Verweise unter „aus dem Betäubungsmittelgesetz:“ führen in dieses Gesetz.
- „des § 14 oder des § 17 des Körperschaftsteuergesetzes“: Beide Verweise führen in das KStG.
- „Satz 1“ innerhalb einer Nummer mit mehreren Sätzen meint den Satz dieser Nummer.
- Paragraphen mit zwei Buchstaben (zB § 53ck KWG) werden verlinkt.
- Verweise, die ins Leere führen würden, bleiben Text.

## 1.5.9 (26.12.2026)
- Halbsätze: Verweise wie „Satz 1 zweiter Halbsatz“ oder „Nr. 2 Halbsatz 2“ heben nur noch den genannten Halbsatz hervor, auch „im ersten Halbsatz“ innerhalb desselben Satzes. Lässt sich der Halbsatz nicht eindeutig bestimmen, wird die ganze Stelle hervorgehoben.
- Verweise auf einen Satz innerhalb einer Nummer (zB „§ 6 Absatz 1 Nummer 4 Satz 2“ EStG) führen genau zu diesem Satz, soweit die Sätze dort amtlich nummeriert sind.

**Fehlerbehebungen**
- Tragen Unterpunkte dieselbe Zahl wie eine Nummer des Absatzes (zB § 6 Abs. 1 EStG), wird nur noch die Nummer selbst hervorgehoben.

## 1.5.8 (26.12.2026)
- Abschnitts- und Gesamtansicht: Auch nach dem Klick auf einen Verweis zu einer anderen Norm ist die gemeinte Stelle (Absatz, Satz, Nummer usw.) hervorgehoben. Ein Pfeil daneben führt zurück zum Verweis.
- Steht die andere Norm schon auf der Seite, ist die Stelle bereits beim Hovern markiert.
- Gesetze mit vielen Definitionen (zB EStG, SGB V) öffnen deutlich schneller.

**Fehlerbehebungen**
- Hat ein Absatz mehrere Aufzählungen (zB § 9 Abs. 4a EStG), wird nur noch die Nummer der gemeinten Aufzählung hervorgehoben.
- Der Pfeil zurück zum Verweis war in der Abschnitts- und Gesamtansicht teilweise nicht sichtbar.

## 1.5.7 (26.12.2026)
- Nach dem Klick auf einen internen Verweis bleibt die Stelle doppelt so lange hervorgehoben.

## 1.5.6 (26.12.2026)
- Der Nachtmodus sitzt wieder rechts. Die Reihenfolge dort ist jetzt: Nachtmodus, Optionen, „?“, „Neue Ansicht“.
- Mehr Abstand zwischen den Symbolen links, den Favoriten und dem Verlauf.

**Fehlerbehebungen**
- Legaldefinitionen: Die Vorschau zeigt den ganzen Satz. Bisher begann sie mitten im Satz, wenn darin etwa „§ 4 Abs. 3“ vorkam (zB „Deckungsregister“ in § 5 PfandBG).
- Fehlt im amtlichen Text das Leerzeichen zwischen zwei Sätzen (zB § 1 Abs. 2 PfandBG), werden die Sätze jetzt trotzdem erkannt und nummeriert.
- EStG und KStG: Die amtlichen Satzziffern werden übernommen. Bisher waren die Sätze doppelt oder verschoben nummeriert und Verweise wie „Satz 2“ zeigten auf den falschen Satz.

## 1.5.5 (24.12.2026)
**Fehlerbehebungen**
- Der Verlauf in der obersten Zeile zeigt jetzt auch das geöffnete Gesetz und Favoriten, genau wie auf der Startseite.

## 1.5.4 (24.12.2026)
**Fehlerbehebungen**
- Der Scrollbalken des Inhaltsverzeichnisses geht jetzt ebenfalls oben bis zur Linie durch.
- Die Scrollbalken haben auf Mac und Windows oben und unten Pfeile.

## 1.5.3 (24.12.2026)
**Fehlerbehebungen**
- Die Griffe zum Verschieben der Spalten sind höher und dadurch leichter zu treffen.
- Der Scrollbalken hat wieder die normale Größe und das normale Aussehen des Browsers.
- Parallelansicht: Der Gesetzesname wurde bei sichtbarem Scrollbalken unnötig gekürzt.

## 1.5.2 (24.12.2026)
**Fehlerbehebungen**
- Das Suchfeld der Einzelansicht hat eine feste Breite und bleibt am rechten Rand, egal wie breit das Fenster ist.
- Der Scrollbalken geht oben bis zur Linie durch, und sein Griff ist in langen Gesetzen größer und leichter zu fassen.

## 1.5.1 (24.12.2026)
- Startseite: Die Übersicht der Features ist kürzer und gleichmäßiger gesetzt, der Nachtmodus steht jetzt eigens darin.
- Der Hinweis nach einem Update nennt die wichtigsten Neuerungen von 1.5 übersichtlicher.

## 1.5.0 (24.12.2026)
**Neu**
- Startseite: Suche, Favoriten, die 5 zuletzt geöffneten Gesetze, wichtige Gesetze für Studium und Referendariat und ein Überblick über die Features.
- Favoriten und Verlauf stehen in der Normansicht auch in der obersten Zeile, ein Klick wechselt das Gesetz. Favoriten hinzufügen und entfernen geht auf der Startseite; das Häuschen oben links führt dorthin.
- Kurze Einführung: Das „?“ oben rechts erklärt auf der Startseite und in der Normansicht Schritt für Schritt die wichtigsten Funktionen. Bei einer Neuinstallation startet sie einmal von selbst.
- Parallelansicht: Links und rechts lassen sich Norm, Abschnitt und Gesamtansicht unabhängig voneinander einstellen. Der Knopf öffnet rechts zunächst dieselbe Norm wie links.
- Suche: Mit ⌥ + Enter (Mac) bzw. Alt + Enter (Windows) öffnet sich der Treffer rechts daneben.
- Suche: Das Feld ist kleiner und geht beim Anklicken an Ort und Stelle auf, der Rest wird abgedunkelt. In der Parallelansicht hat jede Seite ihre eigene Suche.
- Aufgeräumte obere Leiste: Startseite, Parallelansicht und Nachtmodus sind nur noch Symbole. Norm, Abschnitt und Gesamt stehen jetzt direkt über dem Gesetzestext.
- Einstellungen und Favoriten bleiben erhalten, wenn Cookies und Websitedaten gelöscht werden. Der Verlauf wird dabei mitgelöscht.
- Nachtmodus: In den Optionen lässt sich einstellen, ob er automatisch dem System folgt.
- Verweise sind vollständig verlinkt, auch in Aufzählungen: In „§§ 440, 323 und 326 Abs. 5“ gehört „Abs. 5“ jetzt zum Link. Dasselbe gilt für „Buchstabe a und b“, „zweiter Halbsatz“, „erste Alternative“ usw.

**Fehlerbehebungen**
- Spaltenbreiten lassen sich auch bei zwei großen Gesetzen in der Gesamtansicht flüssig ziehen, und zwar nur noch am Griff in der Mitte. Der Scrollbalken daneben ist dadurch gut erreichbar.
- Gesamtansicht: In langen Gesetzen landete ein Sprung manchmal neben der gesuchten Norm.
- EGBGB: Art. 1 bis 223a und weitere Artikel ohne Paragraphen (zB das IPR mit Art. 40) fehlten im Inhaltsverzeichnis, in der Gesamtansicht und in der Suche. Sie funktionieren jetzt wie jede andere Norm. Dasselbe gilt für das EGAO.
- EGBGB: Verweise auf andere Artikel des EGBGB (zB in Art. 41 auf Art. 38 bis 40) sind verlinkt. Artikel aus EU-Verordnungen und anderen Gesetzen sowie Verweise auf frühere Fassungen bleiben Text.
- Aufzählungen wie „§§ 281 Abs. 2 und 323 Abs. 2“ verlinken jetzt beide Paragraphen. Verweise auf EU-Verordnungen mit Unterabsätzen (zB im WpHG) werden nicht mehr als Stelle der eigenen Norm markiert.
- Falsche Verweise behoben, zB § 1303 in § 1305 BGB (führte ins EGBGB) und „Kapitels II dieser Verordnung“ in Art. 17 EGBGB.
- Die Suche versteht `40 egbgb`, `art 40 egbgb` und `229 § 5 egbgb`.
- Die Gesamtansicht zeigt keine redaktionellen Fußnoten („(+++ … +++)“) mehr als Normtext.
- `bpolg` öffnet das neue Bundespolizeigesetz statt des alten.

## 1.4.1 (21.12.2026)
**Fehlerbehebungen**
- Weggefallene Normbereiche (zB §§ 3 bis 6 BGB) fehlten in Abschnitts- und Gesamtansicht und ließen sich nicht öffnen. Sie erscheinen jetzt ausgegraut wie einzelne weggefallene Normen.
- Weggefallene Normen, deren Text nur aus „-“ besteht (zB § 23 BGB), werden ebenfalls ausgegraut.
- Die Breite des Inhaltsverzeichnisses lässt sich in der Gesamtansicht wieder flüssig verstellen.
- Der Hinweis nach einem Update fasst jetzt alle Neuerungen seit dem letzten Besuch zusammen.

## 1.4.0 (21.12.2026)
**Neu**
- Nach einem Update zeigt das Skript einmalig unten rechts, was neu ist (mit Link hierher). Bei einer Neuinstallation erscheint der Hinweis nicht.

## 1.3.0 (21.12.2026)
**Neu**
- `↑` `↓` springen in der Abschnitts- und Gesamtansicht genau eine Norm zurück bzw. vor.
- `←` `→` und die Pfeile über der Norm springen in der Gesamtansicht zum Beginn des vorigen bzw. nächsten Abschnitts.

## 1.2.1 (19.12.2026)
- Der neue Modus heißt jetzt „Gesamtansicht“.

## 1.2.0 (19.12.2026)
**Neu**
- Gesamtansicht: Das ganze Gesetz steht untereinander im neuen Look; das Inhaltsverzeichnis läuft beim Scrollen mit. Ersetzt den bisherigen Buch-Knopf (Original-Gesamtausgabe).

## 1.1.0 (18.12.2026)
**Neu**
- Interne Verweise sind klickbar: Ein Klick springt zur Stelle, ein Pfeil-Knopf führt zurück.
- Die Suche kennt die amtlichen Abkürzungen aller Gesetze auf gesetze-im-internet.de, unabhängig von Groß- und Kleinschreibung (zB `kwg`, `1 kwg`, `sgb 5`).

**Fehlerbehebungen**
- Satznummern: „ABl.“, „BGBl.“, „Co.“ und Ordnungszahlen („des 65. Lebensjahres“) beenden keinen Satz mehr (betraf v. a. KWG, WpHG und andere Finanzgesetze).

## 1.0.3 (18.12.2026)
- Unterstreichungen interner Verweise und Legaldefinitionen etwas kräftiger.

## 1.0.2 (18.12.2026)
- Nachtmodus: besser sichtbare Unterstreichungen.

## 1.0.1 (18.12.2026)
**Fehlerbehebungen**
- Optionsmenü: Text lief über den Rand.

## 1.0.0 (18.12.2026)
- Erste Veröffentlichung.
