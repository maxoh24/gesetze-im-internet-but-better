# Gesetze im Internet (but better)
von [u/Maxoh24](https://www.reddit.com/user/Maxoh24)

[gesetze-im-internet.de](https://www.gesetze-im-internet.de), wie ich es immer haben wollte. Die Website behält all ihre Vorzüge (insb. Werbefreiheit und praktisch keine Ladezeiten) und wird um zahlreiche praktische Funktionen erweitert, bspw.: Nachtmodus, Anzeige mehrerer Normen / Gesetze gleichzeitig, verlinkte Normverweise und Legaldefinitionen inkl. Vorschau, Suchfunktion usw.

**Es handelt sich weiterhin um die Website gesetze-im-internet.de! Das Skript ändert nur, wie sie im Browser dargestellt wird!**

> **Neu in 1.5:** Eine Startseite mit Suche, Favoriten und Verlauf, eine aufgeräumte Leiste, eine eigene Suche auf jeder Seite der Parallelansicht und eine kurze Einführung über das „?“. Alle Änderungen: [CHANGELOG](CHANGELOG.md)

## Features

#### Bessere Darstellung
- **Startseite.** Mit Suche, Favoriten, Verlauf und den wichtigsten Gesetzen im Zivilrecht, Strafrecht und Öffentlichen Recht. Favoriten werden hier hinzugefügt und entfernt; in der Normansicht stehen sie zusammen mit dem Verlauf in der obersten Zeile, sodass ein Klick das Gesetz wechselt. Das „?“ oben rechts startet eine kurze Einführung.
- **Übersicht.** Jedes Gesetz hat eine Übersichtsseite mit dem Inhaltsverzeichnis zum Auf- und Zuklappen.
- **Drei Ansichten.** Über der Norm lässt sich umschalten zwischen „Norm“ (nur die aufgerufene Norm), „Abschnitt“ (alle Normen der Gliederungseinheit) und „Gesamt“ (das ganze Gesetz untereinander, direkt an der Stelle der aktuellen Norm; das Inhaltsverzeichnis läuft beim Scrollen mit).
- Größere Schrift, angenehme Zeilenbreite, Satznummern, Nachtmodus (auf Wunsch automatisch wie das System) usw.

#### Bessere Funktionalität
- **Verlinkte §§.** Verweise auf Paragraphen sind nun verlinkt, einschließlich Absatz, Satz, Nummer usw. und auch in andere Gesetze.
- **Vorschau.** Beim Hovern mit der Maus über einen Verweis erscheint eine absatzgenaue Vorschau der Norm, auf die verwiesen wird.
- **Anlagen und Anhänge.** Auch sie erscheinen in der neuen Ansicht, zB Kosten- und Vergütungsverzeichnis oder die Verkehrszeichen der StVO. Verweise darauf (`Nummer 3104`, `Zeichen 325.1`) sind verlinkt und haben eine Vorschau.
- **Interne Verweise.** Beim Hovern über Verweise innerhalb einer Norm wird die entsprechende Stelle / werden die entsprechenden Stellen farbig hervorgehoben. Ein Klick springt zur Stelle; der Pfeil-Knopf daneben führt zurück zum Verweis. In der Abschnitts- und Gesamtansicht gilt das auch für Verweise auf andere Normen.
- **(optional) Verlinkte Legaldefinitionen.** In den Einstellungen können verlinkte Legaldefinitionen an-/ausgeschaltet werden. Standard: Aus. Sehr häufige Grundbegriffe (zB Anspruch, Erbe, Abtretung) lassen sich gesondert einblenden.
- **(optional) Punktgenaue Normzitate.** Ist die Option in den Einstellungen aktiviert, kopiert ein Klick auf eine Absatz-, Satz- oder Listennummer die genaue Fundstelle, zB `§ 356 Abs. 5 Nr. 2 lit. b BGB`. Kopiert man anschließend den Link aus der Adresszeile und ruft ihn später wieder auf, wird die ausgewählte Stelle für einen kurzen Moment farblich hervorgehoben, um das Auffinden zu erleichtern.  

#### Parallelansicht
- Zwei Gesetze können nebeneinander geöffnet werden, jedes mit eigener Suche, eigenem Inhaltsverzeichnis und eigener Ansicht (Norm, Abschnitt, Gesamt)
- Über das Buch-Symbol oben links, über die Linkvorschau („Daneben öffnen“) oder per Hotkey (⌥-Klick (Mac) bzw. Alt-Klick (Windows) auf einen Verweis)
- Aus der Suche: zB `253 zpo` eingeben und mit ⌥ + Enter (Mac) bzw. Alt + Enter (Windows) rechts daneben öffnen

#### Suchfunktion
- **Suche nach einzelnen Normen.** zB `823 bgb`, `253 zpo`, `20 gg`. Innerhalb desselben Gesetzes genügt die Zahl (zB genügt im BGB die Eingabe von `823` um sofort zu § 823 BGB zu springen).
- **Suche in Anlagen.** zB `3104 vv`, `1210 kv gkg`, `zeichen 325.1` oder `anlage 1 rvg`.
- **Suche nach ganzen Gesetzen.** Amtliches Kürzel oder Name genügt, zB `bgb`, `kwg`, `sgb 5`, `ProdHaftG` oder `produkthaft`.
- **Volltextsuche.** Suche nach ganzen Wörtern oder Teilen von Wörtern ist möglich. Mit Kürzel am Ende kann die Suche auch in einem anderen Gesetz als dem gerade geöffneten durchgeführt werden, bspw. zeigt eine Suche nach `nacherfüllung bgb` nur Fundstellen aus dem BGB an, in denen das Wort „Nacherfüllung“ vorkommt.
- **Wortlautgenaue Suche.** Mittels Anführungszeichen (`"dauerhaften Datenträger"`) können Satzteile wortlautgenau gesucht werden.

#### Tastenkürzel
| Taste | Wirkung |
|---|---|
| `/` | Suche öffnen (in der Parallelansicht auf der zuletzt benutzten Seite) |
| `←` `→` | vorige / nächste Norm (Normansicht) bzw. voriger / nächster Abschnitt |
| `↑` `↓` | vorige / nächste Norm (Abschnitts- und Gesamtansicht) |
| `↑` `↓` `Enter` | in der Trefferliste der Suche auswählen und öffnen |
| `⌥` + `Enter` (Mac) bzw. `Alt` + `Enter` (Windows) | Suchtreffer rechts daneben öffnen |
| `Esc` | Suche oder Vorschau schließen |

#### Einstellungen
Über das Zahnrad oben rechts können diverse Einstellungen vorgenommen werden. Über den Schalter **„Neue Ansicht“** kann jederzeit zwischen der originalen Darstellung von gesetze-im-internet.de und der Darstellung mittels Skript umgeschaltet werden.

## Installation in drei Schritten

Getestet mit Chrome und Tampermonkey.

**1. Tampermonkey installieren.** Das ist eine Erweiterung, die Skripte auf Webseiten ausführen kann.

| Browser | Erweiterung |
|---|---|
| Chrome | [Chrome Web Store](https://chromewebstore.google.com/detail/dhdgffkkebhmkfjojejmpbldmpobfkfo?utm_source=item-share-cb) oder unter [tampermonkey.net](https://www.tampermonkey.net) |
| Firefox | [Tampermonkey](https://www.tampermonkey.net) |
| Safari (Mac) | [Userscripts](https://github.com/quoid/userscripts) oder Tampermonkey (kostenpflichtig) |

**2. Bei Chrome: Nutzerskripte erlauben.** Rechtsklick auf das Tampermonkey-Symbol → „Erweiterung verwalten“ → den Schalter **„Nutzerskripts zulassen“** einschalten.

**3. Skript installieren.** [Diesen Link](https://raw.githubusercontent.com/maxoh24/gesetze-im-internet-but-better/main/gesetze-im-internet-but-better.user.js) öffnen und im Fenster von Tampermonkey auf „Installieren“ klicken. Fertig! Updates kommen automatisch über Tampermonkey.

Beim nächsten Aufruf einer Norm siehst du die neue Ansicht. Sofort testen: [§ 433 BGB](https://www.gesetze-im-internet.de/bgb/__433.html)

---

#### Disclaimer / Fehler, Wünsche, Anregungen
- Verweise auf Normen außerhalb von gesetze-im-internet.de (zB EU- oder Landesrecht) sind nicht verlinkt
- Die Erkennung von Verweisen und Definitionen arbeitet automatisch und kann im Einzelfall danebenliegen.
- Fehler, Wünsche und Anregungen gerne als [Issue auf GitHub](https://github.com/maxoh24/gesetze-im-internet-but-better/issues) oder per PN an [u/Maxoh24](https://www.reddit.com/user/Maxoh24) schicken. 

#### Datenschutz
Das Skript läuft vollständig in deinem Browser. Es ruft nur Seiten von gesetze-im-internet.de ab und speichert Einstellungen, Favoriten, die zuletzt geöffneten Gesetze und Zwischenergebnisse (Inhaltsverzeichnisse, Gesetzesverzeichnis, Definitionen) lokal. Einstellungen und Favoriten liegen in Tampermonkey, der Rest in den Websitedaten des Browsers. Es erhebt keine Daten, es gibt kein Tracking und keine Weitergabe an Dritte. Einzige Ausnahme: Wenn du über das Fähnchen ein Problem meldest, geht deine Meldung über Google Formulare an mich (Einzelheiten in der [Datenschutzerklärung](DATENSCHUTZ.md)). Beim Installieren und bei der automatischen Update-Prüfung lädt Tampermonkey das Skript von GitHub; dafür gelten die [Datenschutzbestimmungen von GitHub](https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement).

#### Deinstallieren
Tampermonkey öffnen → „Übersicht“ → beim Skript auf den Papierkorb klicken. Die Seite sieht danach wieder aus wie vorher.

---

## Screenshots

#### Startseite
![Startseite mit Suche, Favoriten, Verlauf und wichtigen Gesetzen](screenshots/startseite.png)

#### Abschnittsansicht
![Abschnittsansicht: §§ 677 ff. BGB auf einer Seite](screenshots/abschnittsansicht.png)

#### Absatzgenaue Vorschau
![Absatzgenaue Vorschau: § 441 Abs. 3 aus § 326 BGB](screenshots/vorschau.png)

#### Interne Verweise
![Interner Verweis auf Nummer 2 Buchstabe a und b in § 356 Abs. 5 BGB](screenshots/interne-verweise.png)

#### Parallelansicht
![Parallelansicht: § 437 BGB neben § 253 ZPO](screenshots/parallelansicht.png)

#### Volltextsuche
![Suche nach „nacherfüllung“ im BGB](screenshots/suche.png)

#### Nachtmodus
![Nachtmodus: § 323 BGB](screenshots/nachtmodus.png)

---

Kein offizielles Angebot des Bundesministeriums der Justiz oder der juris GmbH.
Lizenz: [MIT](LICENSE). Schriftart Inter: [SIL Open Font License](chrome/fonts/OFL.txt)
