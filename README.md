# Gesetze im Internet (but better)

Ein Browser-Skript, das die Normansicht von [gesetze-im-internet.de](https://www.gesetze-im-internet.de) lesbar macht. Es verändert nur die Darstellung in deinem Browser; die Seite selbst und ihre Inhalte bleiben unverändert.

## Was es kann

- **Lesbare Normen** – Absätze, Satznummern und Aufzählungen klar gesetzt, ruhige Typografie, heller und dunkler Modus
- **Verweise als Links** – „§ 280 Abs. 1“, „§§ 346 bis 348“, „Artikel 246a § 1 EGBGB“, „§ 5 TKG“, „des Abschnitts 3 Titel 2a“ usw. werden verlinkt; beim Darüberfahren erscheint eine Vorschau
- **Interne Verweise** – „Absatz 2 Satz 1 Nr. 3“ färbt beim Darüberfahren die gemeinte Stelle derselben Norm ein
- **Abschnittsansicht** – alle Normen einer Gliederungseinheit untereinander, mit Pfeilen zur nächsten Einheit
- **Parallelansicht** – ein zweites Gesetz daneben öffnen (⌥-Klick auf einen Verweis)
- **Inhaltsverzeichnis** in der Seitenleiste, Breite verstellbar
- **Normsprung und Volltextsuche** im selben Feld: „823 bgb“ springt, „nacherfüllung“ sucht im Gesetz
- **Legaldefinitionen** – in Klammern definierte Begriffe (z. B. „unverzüglich“, § 121 BGB) werden markiert und zeigen ihre Definition
- **Zitat kopieren** (optional) – Klick auf Absatz-, Satz- oder Listennummer kopiert z. B. „§ 356 Abs. 5 Nr. 2 lit. b BGB“

Einstellungen über das Zahnrad oben rechts. Über den Schalter „Neue Ansicht“ kommst du jederzeit zur Originalseite zurück.

## Installation

Du brauchst eine Erweiterung für Nutzerskripte:

| Browser | Erweiterung |
|---|---|
| Chrome, Edge, Brave, Opera | [Tampermonkey](https://www.tampermonkey.net) oder [Violentmonkey](https://violentmonkey.github.io) |
| Firefox | Tampermonkey oder Violentmonkey |
| Safari (Mac, iPhone, iPad) | [Userscripts](https://github.com/quoid/userscripts) oder Tampermonkey |

Dann hier klicken: **[➜ Skript installieren](https://raw.githubusercontent.com/maxoh24/gesetze-im-internet-but-better/main/gesetze-im-internet-but-better.user.js)** – die Erweiterung öffnet ihr Installationsfenster, dort „Installieren“ bestätigen. Updates kommen danach automatisch.

**Hinweis für Chrome und Edge:** Nutzerskripte müssen dort einmalig erlaubt werden. In den Details der Erweiterung („Erweiterungen verwalten“ → Tampermonkey → Details) den Schalter „Nutzerskripts zulassen“ einschalten; bei älteren Versionen stattdessen oben rechts den Entwicklermodus.

## Datenschutz

Das Skript läuft vollständig in deinem Browser. Es ruft ausschließlich Seiten von gesetze-im-internet.de ab und speichert Einstellungen und Zwischenergebnisse (Inhaltsverzeichnisse, Gesetzesverzeichnis, Definitionen) lokal im Browser. Es werden keine Daten an Dritte gesendet.

## Hinweise

Kein offizielles Angebot des Bundesministeriums der Justiz oder der juris GmbH. Maßgeblich ist der Normtext auf gesetze-im-internet.de; die Erkennung von Verweisen und Definitionen arbeitet automatisch und kann im Einzelfall danebenliegen.

Von [u/Maxoh24](https://www.reddit.com/user/Maxoh24) · Lizenz: MIT
