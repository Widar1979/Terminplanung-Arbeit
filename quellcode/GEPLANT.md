# Geplante Erweiterungen (noch NICHT umgesetzt)

## Variante „Raspberry Pi ohne Tastatur/Maus“ (nur HDMI + WLAN)

Stand: 11.11.2026 – vom Auftraggeber vorgemerkt, Umsetzung erst auf Zuruf.

**Hardware-Empfehlung**
- Kleinste sinnvolle Wahl: Raspberry Pi 4 mit 2 GB; empfohlen: Raspberry Pi 5 mit 2 GB
- Nicht geeignet: Pi Zero 2 W (512 MB reicht nicht für Chromium + Server, nur 2,4-GHz-WLAN)
- 1-GB-Modelle: möglich, aber ohne Reserve
- Zubehör: offizielles Netzteil, gute microSD (32 GB, „High Endurance“) oder SSD, Micro-HDMI→HDMI-Kabel, Gehäuse mit Kühlung/VESA

**Betriebskonzept**
- Pi ist Server UND Wandanzeige; Wand = reine Anzeige, bearbeitet wird von den Arbeitsplätzen im Browser
- Einrichtung „headless“: Raspberry Pi Imager mit WLAN, Benutzer, SSH vorkonfigurieren; Dateien per WinSCP/scp kopieren; `raspi/installieren.sh` per SSH ausführen
- Bei Hängern: Strom aus/ein oder `sudo reboot` per SSH (Daten bleiben erhalten)

**Umzusetzen**
1. URL-Parameter für die Anzeige, z. B. `http://localhost:8080/?wand=1&sperre=1`
   → startet automatisch im Wandmodus (große Schrift) und gesperrt, ohne Taste F/L
2. `raspi/installieren.sh`: Kiosk-URL mit diesen Parametern starten, Mauszeiger ausblenden
3. Anleitung: neues Kapitel „Einrichtung ohne Tastatur/Maus (per WLAN und SSH)“ inkl. WinSCP/SSH-Schritten
4. Optional: dieselben Parameter auch für `wand-kiosk`/Wächter unter Windows nutzbar machen
