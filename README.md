# Gesetze im Internet (but better)

von [u/Maxoh24](https://www.reddit.com/user/Maxoh24)

Ein kostenloses Browser-Skript, das [gesetze-im-internet.de](https://www.gesetze-im-internet.de) lesbar macht: klare Absätze und Satznummern, Verweise als Links mit Vorschau, Volltextsuche, Legaldefinitionen und ein angenehmer Nachtmodus. Gemacht für das Arbeiten mit Gesetzen im Studium, im Referendariat und in der Praxis.

Das Skript ändert nur, wie gesetze-im-internet.de in deinem Browser dargestellt wird. Es handelt sich weiterhin um die Website gesetze-im-internet.de; Inhalte und Normtexte kommen unverändert von dort.

**[➜ Skript installieren](https://raw.githubusercontent.com/maxoh24/gesetze-im-internet-but-better/main/gesetze-im-internet-but-better.user.js)** (vorher Schritt 1 und 2 der Installation erledigen)

---

## Installation in drei Schritten

**1. Tampermonkey installieren.** Das ist eine Erweiterung, die kleine Skripte auf Webseiten ausführt.

| Browser | Erweiterung |
|---|---|
| Chrome, Edge, Brave, Opera | [Tampermonkey](https://www.tampermonkey.net) |
| Firefox | [Tampermonkey](https://www.tampermonkey.net) |
| Safari (Mac, iPhone, iPad) | [Userscripts](https://github.com/quoid/userscripts) oder Tampermonkey |

**2. Nur Chrome und Edge: Nutzerskripte erlauben.** Rechtsklick auf das Tampermonkey-Symbol → „Erweiterung verwalten“ → den Schalter **„Nutzerskripts zulassen“** einschalten. Bei älteren Chrome-Versionen stattdessen auf der Seite `chrome://extensions` oben rechts den **Entwicklermodus** aktivieren. Ohne diesen Schritt bleibt die Seite unverändert.

**3. Skript installieren.** [Diesen Link](https://raw.githubusercontent.com/maxoh24/gesetze-im-internet-but-better/main/gesetze-im-internet-but-better.user.js) öffnen und im Fenster von Tampermonkey auf „Installieren“ klicken. Fertig – beim nächsten Aufruf einer Norm, etwa [§ 433 BGB](https://www.gesetze-im-internet.de/bgb/__433.html), siehst du die neue Ansicht.

Updates kommen automatisch über Tampermonkey.

---

## Features

### Bessere Darstellung
- Besser lesbare Darstellung: größere Schrift, angenehme Zeilenbreite, klar abgesetzte Absätze und Aufzählungen
- Satznummern
- Normen einzeln oder alle Normen der nächsthöheren Gliederungsebene (z. B. Untertitel, Titel, Abschnitt) untereinander
- Inhaltsverzeichnis in der Seitenleiste
- Dunkler und heller Modus

### Bessere Funktionalität
- **Verlinkte Verweise**: Verweise auf Paragraphen, Artikel, Abschnitte, Titel, Untertitel usw. sind verlinkt – auch in andere Bundesgesetze
- **Vorschau**: Beim Hovern mit der Maus über einen Verweis erscheint eine abschnittsgenaue Vorschau der Norm
- **Interne Verweise**: Beim Hovern über Verweise wie „Absatz 2 Satz 1 Nr. 3 Buchstabe b“ wird die gemeinte Stelle derselben Norm farbig markiert
- **Legaldefinitionen**: Begriffe wie „unverzüglich“ (§ 121 BGB), „verbotene Eigenmacht“ (§ 858 BGB), „Mittäter“ (§ 25 StGB), „Fluchtgefahr“ (§ 112 StPO) oder „Anfechtungsklage“ (§ 42 VwGO) werden markiert; beim Hovern erscheint die Definition, ein Klick öffnet die definierende Norm. Bei sehr häufigen und allgemein bekannten Grundbegriffen wie Anspruch, Erbe oder Erbschaft ist die Markierung standardmäßig ausgeblendet, kann aber in den Einstellungen eingeblendet werden
- **Gesamtausgabe**: Das Buch-Symbol neben dem Inhaltsverzeichnis öffnet das ganze Gesetz auf einer Seite, direkt an der Stelle der aktuellen Norm; „Zur Einzelansicht“ führt zurück

### Parallelansicht
- Ein zweites Gesetz rechts daneben öffnen – dasselbe oder ein anderes Gesetz nebeneinander
- ⌥-Klick (Mac) bzw. Alt-Klick (Windows) auf einen Verweis öffnet ihn direkt daneben

### Suche
- **Suche nach einzelnen Normen**: z. B. `823 bgb`, `253 zpo`, `20 gg`. Innerhalb desselben Gesetzes genügt die Zahl (z. B. im BGB `823`)
- **Gesetz öffnen**: Kürzel oder Name genügt, z. B. `bgb`, `ProdHaftG` oder `produkthaft`
- **Volltextsuche**: Suche nach Wortteilen und wortlautgenaue Suche durch Anführungszeichen (z. B. `"dauerhaften Datenträger"`). Mit Kürzel am Ende kann die Suche auch in einem anderen Gesetz als dem gerade geöffneten durchgeführt werden: `nacherfüllung bgb` zeigt nur Fundstellen aus dem BGB, in denen „Nacherfüllung“ vorkommt

### Punktgenaue Normzitate (optional)
Ist die Option in den Einstellungen aktiviert, kopiert ein Klick auf eine Absatz-, Satz- oder Listennummer die genaue Fundstelle, z. B. `§ 356 Abs. 5 Nr. 2 lit. b BGB`. Wird danach der Link aus der Adresszeile kopiert, ist diese Fundstelle beim Öffnen außerdem für einen kurzen Moment hervorgehoben.

### Tastenkürzel
| Taste | Wirkung |
|---|---|
| `/` | Suchfeld |
| `←` `→` | vorige / nächste Norm bzw. Gliederungseinheit |
| `↑` `↓` `Enter` | in der Trefferliste der Suche auswählen und öffnen |
| `Esc` | Suche oder Vorschau schließen |

### Einstellungen
Über das Zahnrad oben rechts können diverse Einstellungen vorgenommen werden. Über den Schalter **„Neue Ansicht“** kann jederzeit zwischen der originalen Darstellung von gesetze-im-internet.de und der Darstellung mittels Skript umgeschaltet werden.

---

## Disclaimer
- Verweise auf Normen außerhalb von gesetze-im-internet.de (etwa EU-Recht oder Landesrecht) sind nicht verlinkt
- Die Erkennung von Verweisen und Definitionen arbeitet automatisch und kann im Einzelfall danebenliegen. Fehler gern melden – siehe [Fehler und Ideen](#fehler-und-ideen)
- Legaldefinitionen umfassen derzeit nur Begriffe, die im Gesetz in Klammern gesetzt sind. Begriffe wie Verbraucher oder Unternehmer zählen nicht dazu

## Datenschutz
Das Skript läuft vollständig in deinem Browser. Es ruft ausschließlich Seiten von gesetze-im-internet.de ab und speichert Einstellungen und Zwischenergebnisse (Inhaltsverzeichnisse, Gesetzesverzeichnis, Definitionen) lokal. Es erhebt keine Daten, es gibt kein Tracking und keine Weitergabe an Dritte. Beim Installieren und bei der automatischen Update-Prüfung lädt Tampermonkey das Skript von GitHub; dafür gelten die [Datenschutzbestimmungen von GitHub](https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement).

## Fehler und Ideen
Fehler oder Wünsche gern als [Issue auf GitHub](https://github.com/maxoh24/gesetze-im-internet-but-better/issues) (Knopf „New issue“, dafür ist ein kostenloses GitHub-Konto nötig) oder per Nachricht an [u/Maxoh24](https://www.reddit.com/user/Maxoh24) auf Reddit – am besten mit Screenshot und einer kurzen Beschreibung.

## Deinstallieren
Tampermonkey öffnen → „Übersicht“ → beim Skript auf den Papierkorb klicken. Die Seite sieht danach wieder aus wie vorher.

---

Kein offizielles Angebot des Bundesministeriums der Justiz oder der juris GmbH.
Lizenz: [MIT](LICENSE)
