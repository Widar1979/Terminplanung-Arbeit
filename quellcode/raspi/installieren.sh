#!/bin/bash
# =====================================================================
#  Projekt-Plantafel – Einrichtung auf einem Raspberry Pi (Vorschlag)
#  Für Raspberry Pi OS (64-bit, "with desktop", ab Bookworm)
#
#  Aufruf im Plantafel-Ordner:   bash raspi/installieren.sh
#  Danach neu starten:           sudo reboot
# =====================================================================
set -euo pipefail

PORT="${PORT:-8080}"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
USERNAME="$(id -un)"
# Datenordner wie der Server bestimmen: "Daten" neben dem Ordner "Programm", sonst "data" im Programmordner
if [ -f "$DIR/data/plantafel.json" ] || [ "$(basename "$DIR")" != "Programm" ]; then DATA="$DIR/data"; else DATA="$(dirname "$DIR")/Daten"; fi

if [ "$USERNAME" = "root" ]; then
  echo "Bitte NICHT mit sudo starten, sondern als normaler Benutzer:  bash raspi/installieren.sh"; exit 1
fi
if [ ! -f "$DIR/server.js" ]; then
  echo "server.js nicht gefunden – das Skript muss im Plantafel-Ordner liegen (Unterordner raspi)."; exit 1
fi

echo "== 1/5  Pakete installieren (Node.js, Chromium) =="
sudo apt-get update
sudo apt-get install -y nodejs curl
if ! command -v chromium >/dev/null 2>&1 && ! command -v chromium-browser >/dev/null 2>&1; then
  sudo apt-get install -y chromium || sudo apt-get install -y chromium-browser
fi
BROWSER="$(command -v chromium || command -v chromium-browser)"
echo "Node.js: $(node --version)   Browser: $BROWSER"

echo "== 2/5  Plantafel-Server als Dienst einrichten (startet automatisch) =="
sudo tee /etc/systemd/system/plantafel.service >/dev/null <<UNIT
[Unit]
Description=Projekt-Plantafel Server
After=network-online.target
Wants=network-online.target

[Service]
User=$USERNAME
WorkingDirectory=$DIR
Environment=PORT=$PORT
Environment=DATA_DIR=$DATA
ExecStart=$(command -v node) $DIR/server.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now plantafel.service

echo "== 3/5  Vollbild-Anzeige beim Anmelden starten =="
mkdir -p "$HOME/.config/autostart" "$HOME/.local/bin"
cat > "$HOME/.local/bin/plantafel-kiosk.sh" <<KIOSK
#!/bin/bash
# wartet, bis der Server antwortet, und öffnet dann die Plantafel im Vollbild
URL="http://localhost:\$(cat "$DATA/port.txt" 2>/dev/null || echo $PORT)"
for i in \$(seq 1 60); do curl -s -o /dev/null "\$URL/api/data" && break; sleep 2; done
exec "$BROWSER" --kiosk --noerrdialogs --disable-infobars --no-first-run \\
  --password-store=basic --check-for-update-interval=31536000 "\$URL"
KIOSK
chmod +x "$HOME/.local/bin/plantafel-kiosk.sh"
cat > "$HOME/.config/autostart/plantafel-kiosk.desktop" <<DESK
[Desktop Entry]
Type=Application
Name=Projekt-Plantafel Kiosk
Exec=$HOME/.local/bin/plantafel-kiosk.sh
X-GNOME-Autostart-enabled=true
DESK

echo "== 4/5  Automatische Anmeldung + Bildschirm nie abschalten =="
if command -v raspi-config >/dev/null 2>&1; then
  sudo raspi-config nonint do_boot_behaviour B4 || true   # Desktop mit automatischer Anmeldung
  sudo raspi-config nonint do_blanking 1 || true          # Bildschirmabschaltung aus
else
  echo "raspi-config nicht gefunden – automatische Anmeldung und Bildschirmabschaltung bitte manuell einstellen."
fi

echo "== 5/5  Fertig =="
IP="$(hostname -I | awk '{print $1}')"
echo
echo "Plantafel-Server läuft:   http://localhost:$PORT"
echo "Daten:                    $DATA"
echo "Für die Arbeitsplätze:    http://$IP:$PORT   bzw.  http://$(hostname).local:$PORT"
echo "Jetzt neu starten mit:    sudo reboot"
