# Terminplanung Arbeit – Projekt-Plantafel

Zeitstrahl-Tafel im Dark Theme für einen großen Wandbildschirm: Projekte, Außeneinsätze (Service-Termine), Urlaube/Abwesenheiten, Feiertage für ganz Deutschland. Bedienung mit Maus, Tastatur und Touch; Bearbeitung zusätzlich von Arbeitsplatz-PCs im Browser.

## Ordner
| Ordner | Inhalt |
|---|---|
| `quellcode/` | Programm: `server.js` (Node.js ohne Zusatzpakete), `public/` (Oberfläche: `index.html`, `style.css`, `app.js`, `lokal.js`), `windows/` (Installer, Wächter, Symbole), `raspi/` (Pi-Einrichtung, Vorschlag), `tools/build-lokal.js`, Start-/Stopp-Skripte, `einstellungen.txt`, `GEPLANT.md` |
| `verteilung/` | **`Plantafel-Zentral/` + `Plantafel-Zentral-v2.0.0.zip`** (empfohlen: `Plantafel.html`, `Plantafel.ico`, Anleitung), `Plantafel.zip` (Server-Variante) |
| `anleitungen/` | PDFs; `quelle/` = HTML-Vorlagen + Bilder, aus denen die PDFs erzeugt werden |
| `entwuerfe/` | Die drei ursprünglichen GUI-Entwürfe (A Zeitstrahl = umgesetzt, B Projektspalten, C Team-Plantafel) |
| `tests/` | Playwright-Testskripte; `zentral-test.js` für die zentrale Variante (Aufruf im Dateikopf) |
| `screenshots/` | Bildschirmfotos der Entwicklung |

## Varianten
- **Zentral, ohne Installation (empfohlen, aktuell Version 2.0.0)** – `verteilung/Plantafel-Zentral/`: `Plantafel.html` liegt auf einem Netzlaufwerk, jeder öffnet sie per Verknüpfung (Edge/Chrome, Symbol `Plantafel.ico`). Daten `plantafel.json` im selben Ordner. **Immer nur eine Person bearbeitet** (Sperrdatei `bearbeitung.json` mit Lebenszeichen; ✏️ beginnen / ✅ beenden, automatisch nach 15 Min. ohne Bedienung oder ~35 s nach PC-Ausfall; Übernahme mit Rückfrage), alle anderen sehen zu (Nachladen alle 5 s). Automatisches Speichern, 31 Tagessicherungen, optionaler **Passwortschutz** (PBKDF2-Prüfwert). Versionsprüfung: Daten einer neueren Version sperren das Bearbeiten mit älteren Kopien. Erzeugt mit `node quellcode/tools/build-lokal.js` aus `quellcode/public/` (`lokal.js` = Speicherschicht). Symbol-Quellen: `quellcode/icon/`.
- **Mit Server** (`Plantafel.zip`, `INSTALLIEREN.bat`): Node.js-Server, live verbunden, Wächter. Nicht mehr weiterentwickelt, aber funktionsfähig.

## Versionsnummer
`VERSION` in `quellcode/public/app.js` bei jeder ausgelieferten Änderung erhöhen (Format Haupt.Neben.Korrektur), Eintrag unten und in `anleitungen/quelle/zentral.html` (Kapitel „Versionen“) ergänzen, Paket als `Plantafel-Zentral-vX.Y.Z.zip` bauen.

| Version | Datum | Neu |
|---|---|---|
| 2.0.0 | 07.12.2026 | Immer nur eine Person bearbeitet, andere sehen zu · Symbol für Verknüpfungen · Versionsnummer + Versionsprüfung |
| 1.5 | 07.12.2026 | Zentrale HTML-Variante ohne Installation, Passwortschutz, Zusammenführen |
| 1.0–1.4 | Nov. 2026 | Server-Variante, Feiertage, Urlaube, Datensicherung, Installer/Wächter, Variante ohne Installation |

## Paket neu bauen (Kurzfassung)
1. Zentrale Variante: `node quellcode/tools/build-lokal.js "<Ziel>/Plantafel.html"`, PDF aus `anleitungen/quelle/zentral.html` drucken.
2. Paketordner `Plantafel/` zusammenstellen: Start-Skripte + `einstellungen.txt` + `LIES MICH ZUERST.txt` + PDFs + `Plantafel ohne Installation.html` im Hauptordner, Programmdateien (`server.js`, `seed.js`, `package.json`, `public/`, `raspi/`, `windows/`, `tools/`) in `Programm/`. Zippen.
3. PDFs: HTML aus `anleitungen/quelle/` mit Chromium/Playwright als A4-PDF drucken.

## Offene Punkte / Ideen
- Siehe `quellcode/GEPLANT.md` – vorgemerkt: **Raspberry Pi ohne Tastatur/Maus** (nur HDMI + WLAN): Anzeige-Adresse mit `?wand=1&sperre=1`, Mauszeiger ausblenden, Kapitel „Einrichtung per WLAN/SSH“.
- Windows-Installer/Wächter und Raspberry-Pi-Skript sind noch nicht auf echter Hardware getestet.
- Zentrale Variante: Ordnerauswahl per Klick und Betrieb auf einem echten Netzlaufwerk (SMB) noch nicht getestet – automatische Tests nutzen den browsereigenen Ordnerspeicher.
- Passwortschutz ist ein Bedienschutz, kein Zugriffsschutz: Wer im Ordner schreiben darf, kann `plantafel.json` direkt ändern. Echter Schutz = Ordnerrechte.
