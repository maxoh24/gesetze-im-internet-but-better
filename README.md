# Gesetze im Internet (but better)
von [u/Maxoh24](https://www.reddit.com/user/Maxoh24)

[gesetze-im-internet.de](https://www.gesetze-im-internet.de), wie ich es immer haben wollte. Die Website behält all ihre Vorzüge (insb. Werbefreiheit und praktisch keine Ladezeiten) und wird um zahlreiche praktische Funktionen erweitert, bspw.: Nachtmodus, Anzeige mehrer Normen / Gesetze gleichzeitig, verlinkte Normverweise und Legaldefinitionen inkl. Vorschau, Suchfunktion usw.

**Es handelt sich weiterhin um die Website gesetze-im-internet.de! Das Skript ändert nur, wie sie im Browser dargestellt wird!**


## Features

#### Bessere Darstellung
- Größere Schrift, angenehme Zeilenbreite, Satznummern
- Dunkler und heller Modus
- Normen einzeln anziegen oder alle Normen der nächsthöheren Gliederungsebene untereinander (z. B. Untertitel, Titel, Abschnitt)
- Inhaltsverzeichnis in der Seitenleiste

#### Bessere Funktionalität
- **Verweise sind verlinkt.** Verweise auf Paragraphen sind nun verlinkt.
- **Vorschau.** Beim Hovern mit der Maus über einen Verweis erscheint eine absatzgenaue Vorschau der Norm, auf die verwiesen wird.
- **Interne Verweise.** Beim Hovern über Verweise innerhalb einer Norm wird die entsprechende Stelle / werden die entsprechenden Stellen farbig hervorgehoben.
- **(optional) Verlinkte Legaldefinitionen.** In den Einstellungen können verlinkte Legaldefinitionen an-/ausgeschaltet werden. Standard: Aus
- **Gesamtausgabe.** Das Buch-Symbol neben dem Inhaltsverzeichnis öffnet das ganze Gesetz auf einer Seite, direkt an der Stelle der aktuellen Norm; „Zur Einzelansicht“ führt zurück

#### Parallelansicht
- Zwei Gesetze können nebeneinander geöffnet werden.
- ⌥-Klick (Mac) bzw. Alt-Klick (Windows) auf einen Verweis öffnet ihn direkt daneben.

#### Suchfunktion
- **Suche nach einzelnen Normen.** z. B. `823 bgb`, `253 zpo`, `20 gg`. Innerhalb desselben Gesetzes genügt die Zahl (zB genügt im BGB die Eingabe von `823` um sofort zu § 823 BGB zu springen).
- **Suche nach ganzen Gesetzen.** Kürzel oder Name genügt, z. B. `bgb`, `ProdHaftG` oder `produkthaft` springt sofort zu § 1 des Gesetzes.
- **Volltextsuche.** Suche nach ganzen Wörtern oder Teilen von Wörtern ist möglich. 
- **Wortlautgenaue Suche.** Mittels Anführungszeichen (`"dauerhaften Datenträger"`) können Satzteile wortlautgenau gesucht werden. Mit Kürzel am Ende kann die Suche auch in einem anderen Gesetz als dem gerade geöffneten durchgeführt werden, bspw. führt zeigt eine Suche nach `nacherfüllung bgb` nur Fundstellen aus dem BGB an, in denen das Wort „Nacherfüllung“ vorkommt.

#### (optional) Punktgenaue Normzitate
Ist die Option in den Einstellungen aktiviert, kopiert ein Klick auf eine Absatz-, Satz- oder Listennummer die genaue Fundstelle, z. B. `§ 356 Abs. 5 Nr. 2 lit. b BGB`. Kopiert man anschließend den Link aus der Adresszeile und ruft ihn später wieder auf, wird die ausgewählte Stelle für einen kurzen Moment farblich hervorgehoben, um das Auffinden zu erleichtern. 

#### Tastenkürzel
| Taste | Wirkung |
|---|---|
| `/` | Suchfeld |
| `←` `→` | vorige / nächste Norm bzw. Gliederungseinheit |
| `↑` `↓` `Enter` | in der Trefferliste der Suche auswählen und öffnen |
| `Esc` | Suche oder Vorschau schließen |

#### Einstellungen
Über das Zahnrad oben rechts können diverse Einstellungen vorgenommen werden. Über den Schalter **„Neue Ansicht“** kann jederzeit zwischen der originalen Darstellung von gesetze-im-internet.de und der Darstellung mittels Skript umgeschaltet werden.


## Installation in drei Schritten

**1. Tampermonkey installieren.** Das ist eine Erweiterung, die Skripte auf Webseiten ausführen kann.

| Browser | Erweiterung |
|---|---|
| Chrome | [Chrome Web Store](https://chromewebstore.google.com/detail/dhdgffkkebhmkfjojejmpbldmpobfkfo?utm_source=item-share-cb) oder unter [tampermonkey.net](https://www.tampermonkey.net) |
| Firefox | [Tampermonkey](https://www.tampermonkey.net) |
| Safari (Mac) | [Userscripts](https://github.com/quoid/userscripts) oder Tampermonkey (kostenpflichtig) |

**2. Bei Chrome: Nutzerskripte erlauben.** Rechtsklick auf das Tampermonkey-Symbol → „Erweiterung verwalten“ → den Schalter **„Nutzerskripts zulassen“** einschalten.

**3. Skript installieren.** [Diesen Link](https://raw.githubusercontent.com/maxoh24/gesetze-im-internet-but-better/main/gesetze-im-internet-but-better.user.js) öffnen und im Fenster von Tampermonkey auf „Installieren“ klicken. Fertig! 
Beim nächsten Aufruf einer Norm siehst du die neue Ansicht. Sofort testen: [§ 433 BGB](https://www.gesetze-im-internet.de/bgb/__433.html)

Updates kommen automatisch über Tampermonkey.

---

#### Disclaimer / Fehler, Wünsche, Anregungen
- Verweise auf Normen außerhalb von gesetze-im-internet.de (zB EU- oder Landesrecht) sind nicht verlinkt
- Die Erkennung von Verweisen und Definitionen arbeitet automatisch und kann im Einzelfall danebenliegen.
- Fehler, Wünsche und Anregungen gerne als [Issue auf GitHub](https://github.com/maxoh24/gesetze-im-internet-but-better/issues) oder per PN an [u/Maxoh24](https://www.reddit.com/user/Maxoh24) schicken. 

#### Datenschutz
Das Skript läuft vollständig in deinem Browser. Es ruft ausschließlich Seiten von gesetze-im-internet.de ab und speichert Einstellungen und Zwischenergebnisse (Inhaltsverzeichnisse, Gesetzesverzeichnis, Definitionen) lokal. Es erhebt keine Daten, es gibt kein Tracking und keine Weitergabe an Dritte. Beim Installieren und bei der automatischen Update-Prüfung lädt Tampermonkey das Skript von GitHub; dafür gelten die [Datenschutzbestimmungen von GitHub](https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement).

#### Deinstallieren
Tampermonkey öffnen → „Übersicht“ → beim Skript auf den Papierkorb klicken. Die Seite sieht danach wieder aus wie vorher.

---

Kein offizielles Angebot des Bundesministeriums der Justiz oder der juris GmbH.
Lizenz: [MIT](LICENSE)
