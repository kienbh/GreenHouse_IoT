# Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| ESP32 log: `MQTT loi ket noi (state -2, TLS: ...)` | PC IP changed (most common); server certificate does not contain that IP; PC and ESP32 on different networks; firewall blocks 8883; Wi-Fi client isolation | rerun `mqtt_broker/tls/make-certs.sh`, update `MQTT_HOST` in `secrets.h`, restart broker + app, re-flash; check both are on the same SSID; allow Mosquitto in the macOS firewall |
| `state 5` | wrong MQTT user/password | rerun `mqtt_broker/setup.sh` (it rewrites `secrets.h` and `app/.env`), re-flash |
| `state -4` / reconnect loop | broker not running, or Wi-Fi weak | `mqtt_broker/start.sh`; check `rssi` in telemetry |
| Temperature shows `--` or `code` ≠ 0 | Uno not answering on I2C (address 0x08), DHT11 not on Uno D8 / J19, Uno not flashed | flash `firmware/uno_dht`, open the Uno serial monitor (9600 baud, prints `T:..,H:..` or `ERR`) |
| LCD blank | wrong I2C address of the backpack, contrast pot | run an I2C scanner; turn the backpack contrast trimmer |
| Pump never runs | wrong pump pins for your board revision (see [wiring.md](wiring.md#board-vs-firmware-differences-read-first)), safety lock on, in FAULT or cool-down, run limit reached | check `/ctrl` page and the `pump.msg` field; set `PIN_PUMP_A` for your board |
| Pump runs at full speed when it should be off | IN pins swapped (control is active LOW on `PIN_PUMP_B`) | swap the two motor IN pins in `config.h` |
| Dashboard buttons disabled | app lost the broker, device offline, or telemetry older than 15 s | check broker and device status in the header; this is intentional protection |
| Commands time out (no `ack`) | device offline or subscribed with a different device name | check `MQTT_DEVICE` in `config.h` and the device picker |
| Phone cannot open `https://<IP>:3443` | CA not trusted on the phone | open `https://<IP>:3443/ca.crt`, install and trust it (iOS: Settings → General → About → Certificate Trust Settings) |
| `npm ci` fails on `better-sqlite3` | no prebuilt binary for your Node version | use Node.js 22 LTS; on Linux install `build-essential` and `python3` |
| `node: bad option: --env-file` | Node older than 20.6 | install Node.js 22 |
| `pio run -t upload` cannot find the port | `upload_port` is set for macOS | change or delete `upload_port` / `monitor_port` in `platformio.ini` |
| Scripts fail on Linux with `sed -i ''` or `ipconfig` | helper scripts target macOS | run the commands by hand, or use GNU equivalents (`sed -i`, `hostname -I`) |
| Group lab ESP32 cannot connect | wrong broker IP (DHCP), not on the same Wi-Fi, using port 8883 instead of 1883 | the lecturer's page `http://localhost:3100/huong-dan.html` shows the current IP |

Still stuck? Open an issue with the serial log (remove passwords and IPs first).
