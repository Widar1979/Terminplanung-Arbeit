# Terminplanung Arbeit – Projekt-Plantafel

Zeitstrahl-Tafel im Dark Theme für einen großen Wandbildschirm: Projekte, Außeneinsätze (Service-Termine), Urlaube/Abwesenheiten, Feiertage für ganz Deutschland. Bedienung mit Maus, Tastatur und Touch; Bearbeitung zusätzlich von Arbeitsplatz-PCs im Browser.

## Ordner
| Ordner | Inhalt |
|---|---|
| `quellcode/` | Programm: `server.js` (Node.js ohne Zusatzpakete), `public/` (Oberfläche: `index.html`, `style.css`, `app.js`, `lokal.js`), `windows/` (Installer, Wächter, Symbole), `raspi/` (Pi-Einrichtung, Vorschlag), `tools/build-lokal.js`, Start-/Stopp-Skripte, `einstellungen.txt`, `GEPLANT.md` |
| `verteilung/` | **`Plantafel-Zentral/` + `.zip`** (empfohlen: eine HTML-Datei fürs zentrale Laufwerk + Anleitung), `Plantafel.zip` (Server-Variante), Anleitungen als PDF |
| `anleitungen/` | PDFs; `quelle/` = HTML-Vorlagen + Bilder, aus denen die PDFs erzeugt werden |
| `entwuerfe/` | Die drei ursprünglichen GUI-Entwürfe (A Zeitstrahl = umgesetzt, B Projektspalten, C Team-Plantafel) |
| `tests/` | Playwright-Testskripte; `zentral-test.js` / `zentral-stress.js` für die zentrale Variante (Aufrufe im Dateikopf) |
| `screenshots/` | Bildschirmfotos der Entwicklung |

## Varianten
- **Zentral, ohne Installation (empfohlen)** – `verteilung/Plantafel-Zentral/`: `Plantafel.html` liegt auf einem Netzlaufwerk, jeder öffnet sie per Verknüpfung (Edge/Chrome). Daten `plantafel.json` im selben Ordner. Automatisches Speichern, Zusammenführen bei gleichzeitigem Bearbeiten (inkl. Nachkontrolle gegen Überschreiben), Nachladen alle 5 s, 31 Tagessicherungen, optionaler **Passwortschutz** (ansehen jeder, ändern nur mit Passwort; Abschalten/Ändern nur mit Passwort; PBKDF2-Prüfwert, kein Klartext). Erzeugt mit `node quellcode/tools/build-lokal.js` aus `quellcode/public/` (`lokal.js` = Speicherschicht). Anleitung: `anleitungen/Anleitung-Plantafel.pdf`.
- **Mit Server** (`Plantafel.zip`, `INSTALLIEREN.bat`): Node.js-Server, live verbunden, Wächter. Nicht mehr weiterentwickelt, aber funktionsfähig.

## Paket neu bauen (Kurzfassung)
1. Zentrale Variante: `node quellcode/tools/build-lokal.js "<Ziel>/Plantafel.html"`, PDF aus `anleitungen/quelle/zentral.html` drucken.
2. Paketordner `Plantafel/` zusammenstellen: Start-Skripte + `einstellungen.txt` + `LIES MICH ZUERST.txt` + PDFs + `Plantafel ohne Installation.html` im Hauptordner, Programmdateien (`server.js`, `seed.js`, `package.json`, `public/`, `raspi/`, `windows/`, `tools/`) in `Programm/`. Zippen.
3. PDFs: HTML aus `anleitungen/quelle/` mit Chromium/Playwright als A4-PDF drucken.

## Offene Punkte / Ideen
- Siehe `quellcode/GEPLANT.md` – vorgemerkt: **Raspberry Pi ohne Tastatur/Maus** (nur HDMI + WLAN): Anzeige-Adresse mit `?wand=1&sperre=1`, Mauszeiger ausblenden, Kapitel „Einrichtung per WLAN/SSH“.
- Windows-Installer/Wächter und Raspberry-Pi-Skript sind noch nicht auf echter Hardware getestet.
- Zentrale Variante: Ordnerauswahl per Klick und Betrieb auf einem echten Netzlaufwerk (SMB) noch nicht getestet – automatische Tests nutzen den browsereigenen Ordnerspeicher.
- Passwortschutz ist ein Bedienschutz, kein Zugriffsschutz: Wer im Ordner schreiben darf, kann `plantafel.json` direkt ändern. Echter Schutz = Ordnerrechte.
