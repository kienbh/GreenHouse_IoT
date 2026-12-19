# Getting started

Three ways to try the project, from zero hardware to the full greenhouse.

| Path | You need | Time |
|---|---|---|
| A. Web simulator | a browser | 1 min |
| B. Local stack with a simulated ESP32 | PC/Mac with Node.js 22+ and Mosquitto 2.x | 15 min |
| C. Full hardware | path B + the greenhouse (control board, ESP32, Uno) + USB cable + PlatformIO | 1 h |

The helper scripts (`*.sh`) are written for **macOS + zsh + Homebrew** (the teaching PC). On Linux install Mosquitto with your package manager and run the same commands; on Windows use WSL.

## A. Web simulator (no install)

Open **https://kienbh.github.io/GreenHouse_IoT/** – 3D assembly, feature simulation and digital twin run entirely in the browser. Source: [`web/`](../web/).

## B. Local stack with a simulated ESP32

```sh
git clone https://github.com/kienbh/GreenHouse_IoT.git && cd GreenHouse_IoT

# 1. TLS certificates for the broker (own CA + server certificate for this PC's IP)
mqtt_broker/tls/make-certs.sh && mqtt_broker/tls/ca-header.sh

# 2. MQTT accounts with random passwords -> mqtt_broker/accounts.local, app/.env, firmware/src/secrets.h
mqtt_broker/setup.sh

# 3. Dashboard accounts (viewer / operator / admin) -> app/data/accounts-app.local
cd app && npm ci && node tools/user.js init && cd ..
```

Then run, each in its own terminal:

```sh
mqtt_broker/start.sh     # broker: TLS 8883 (greenhouse), 1883 (group lab only)
app/start.sh             # app: http://localhost:3000 , LAN: https://<PC-IP>:3443
app/sim.sh               # simulated ESP32 "sim-01"
```

Open http://localhost:3000, log in with an account from `app/data/accounts-app.local`, pick device `sim-01`. The 3D digital twin is at http://localhost:3000/3d.html.

## C. Full hardware

1. **Wiring and power** – read [wiring.md](wiring.md) (note the pump and button pin differences) and the safety notes in [hardware/electronics](../hardware/electronics/README.md). Power the board from the 24 V adapter.
2. **Uno helper** – flash the DHT11 reader (I2C slave 0x08):
   ```sh
   cd firmware/uno_dht && pio run -t upload
   ```
3. **ESP32 secrets** – `mqtt_broker/setup.sh` already wrote `firmware/src/secrets.h`. Otherwise copy `firmware/src/secrets.example.h` to `secrets.h` and fill in Wi-Fi (`STA_SSID`, `STA_PASS`), `MQTT_HOST` (the PC's IP printed by `start.sh`) and the `esp32-01` password.
4. **Flash the ESP32**:
   ```sh
   cd firmware && pio run -t upload -t monitor
   ```
   `upload_port` in `platformio.ini` is set for macOS (`/dev/cu.usbserial-*`); change it on Linux (`/dev/ttyUSB*`) or Windows (`COMx`), or delete the line to auto-detect.
5. **Check** – the serial monitor and event log show `MQTT TLS da ket noi ...`; the dashboard shows `esp32-01 online` with temperature and humidity.
6. **Without the broker** – the ESP32 also runs its own access point `NhaKinh-ESP32`; open `http://192.168.4.1/` (control), `/data` (logger) and `/ctrl` (pump, Bài 3). Change `AP_PASS` in `firmware/src/config.h` before using it outside the lab.

When the PC's IP changes (DHCP): rerun `mqtt_broker/tls/make-certs.sh`, update `MQTT_HOST` in `firmware/src/secrets.h`, restart broker and app, re-flash the ESP32. The CA stays the same.

Next: [architecture.md](architecture.md) · [the 10 labs (10 bài thực hành)](labs/README.md) · [troubleshooting.md](troubleshooting.md)
