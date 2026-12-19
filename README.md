# GreenHouse IoT – ESP32 + MQTT smart greenhouse for teaching

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![CI](https://github.com/kienbh/GreenHouse_IoT/actions/workflows/ci.yml/badge.svg)](https://github.com/kienbh/GreenHouse_IoT/actions/workflows/ci.yml)
[![Pages](https://github.com/kienbh/GreenHouse_IoT/actions/workflows/pages.yml/badge.svg)](https://kienbh.github.io/GreenHouse_IoT/)

**Tiếng Việt: [README.vi.md](README.vi.md)**

A small desktop greenhouse with an ESP32 controller, a secure MQTT backend, a web dashboard and a 3D digital twin. It is the hardware for the IoT labs 1–10 of the BCSE programme at Vietnam Japan University (VNU Hanoi): from blinking an LED to TLS, access control, automation rules and recovery after network loss.

![Greenhouse CAD render](hardware/mechanical/greenhouse-render.jpg)

## Live 3D demo

**Open in the browser: https://kienbh.github.io/GreenHouse_IoT/** (no install, simulated data)

| Assembly (step by step) | Feature simulation | Digital twin |
|---|---|---|
| ![3D assembly](web/media-shots/assembly.gif) | ![Features](web/media-shots/features-fan-pump.png) | ![Digital twin](web/media-shots/twin.png) |
| ![Exploded view](web/media-shots/assembly-exploded.png) | ![Assembly step](web/media-shots/assembly-step.png) | ![Tomato plant growing](web/media-shots/features.gif) |

The 3D greenhouse in the app (`/3d.html`) uses a model generated with Meshy AI; the web simulator and `nhakinh-cad.glb` are built from our SolidWorks assembly ([hardware/mechanical](hardware/mechanical)).

## Features

- **Sensing**: temperature and humidity (DHT11 read by an Arduino Uno, sent to the ESP32 over I2C), LCD 16x2 status.
- **Actuators**: red/green LEDs (green = ventilation fan in the labs), LED array (on / off / blink), buzzer melodies, 12 V water pump with PWM.
- **Safe pump control**: STOP / RUN / FAULT state machine, run limit and cool-down enforced on the ESP32 even without network.
- **Works offline**: own Wi-Fi access point and local web pages (`/` control, `/data` logger, `/ctrl` pump).
- **MQTT over TLS** to Mosquitto, per-device accounts and ACL, commands with `cmd_id` and acknowledgement.
- **Automation rule**: ventilation on at 30 °C, off at 28 °C (hysteresis, stale-data checks, lease).
- **Node.js app**: SQLite storage of every message, CSV, dashboard with roles (viewer / operator / admin), audit log, 3D digital twin.
- **Recovery**: offline buffer with sequence numbers, outage tests, deep-sleep node, backup/restore.
- **Simulation**: ESP32 simulator (`app/sim.sh`) and a browser simulator on GitHub Pages: 3D assembly, feature simulation, digital twin, a small tomato plant that grows, a PTC heater with a low-temperature rule and a monitoring camera view (heater rule and camera are simulation-only for now, see [status](#project-status)).
- **Class mode**: 12 student groups publish to the same broker and appear live on a class dashboard (`lab_nhom/`).

## Hardware overview

| Part | Details |
|---|---|
| Controller | ESP32-DevKitC-32E + Arduino Uno R3 on one control board (rev 1.0.1) |
| Power | 24 V adapter → 12.6 V / 3 A buck (battery charge path) → 5 V and 3.3 V rails; optional 3-cell Li-ion backup |
| Drivers | 2 x A4950 DC motor drivers, 5 MOSFET channels (LED arrays, heater), RS485 |
| Frame | 2020 aluminium extrusion, acrylic walls, opening roof, water tank, pump, 2 fans, heater, LED bar |

[![ESP32 pin overview](docs/img/wiring-overview.png)](docs/wiring.md)

Details: [electronics](hardware/electronics/README.md) · [wiring tables](docs/wiring.md) · [BOM](docs/bom.md) · [mechanical CAD (STEP)](hardware/mechanical/README.md)

> Board rev 1.0.1 and the lab firmware differ on two pins (pump IN1, push button). Read [wiring.md](docs/wiring.md#board-vs-firmware-differences-read-first) before flashing.

## Quick start

**Without a board** (local stack + simulated ESP32, macOS/Linux, Node.js 22, Mosquitto 2):

```sh
mqtt_broker/tls/make-certs.sh && mqtt_broker/tls/ca-header.sh   # own CA + server certificate
mqtt_broker/setup.sh                                            # random MQTT passwords
(cd app && npm ci && node tools/user.js init)                   # dashboard accounts
mqtt_broker/start.sh      # terminal 1
app/start.sh              # terminal 2 → http://localhost:3000
app/sim.sh                # terminal 3: simulated ESP32 "sim-01"
```

**With the greenhouse**: same as above, then flash the Uno and the ESP32 instead of running `sim.sh`:

```sh
cd firmware/uno_dht && pio run -t upload
cd ../ && pio run -t upload -t monitor        # secrets.h was written by setup.sh
```

Full guide: [docs/getting-started.md](docs/getting-started.md).

## Architecture

```
ESP32 (firmware/) ──MQTTS 8883──► Mosquitto (mqtt_broker/) ◄──MQTTS── Node app (app/) ──► dashboard / 3D twin
                                        ▲ MQTT 1883 (vju/iot/# only)                       http://localhost:3000
                                  group kits (lab_nhom/)                                  https://<PC-IP>:3443
```

| Topic (`T = vju/nhakinh/<device>`) | Direction | Content |
|---|---|---|
| `T/status` | device → | `online` / `offline` (retained, Last Will) |
| `T/telemetry` | device → | JSON every 5 s: temperature, humidity, outputs, pump state, RSSI, uptime, seq |
| `T/event` | device → | log lines |
| `T/cmd` | app → device | JSON commands (`{"ledR":1}`, `{"cmd":"start"}`, ...) with `cmd_id` |
| `T/ack` | device → | `applied` / `rejected` / `duplicate` + state |

More: [docs/architecture.md](docs/architecture.md) · [docs/security.md](docs/security.md) · UML in [docs/uml](docs/uml/)

## Labs

**10 labs (10 bài thực hành)**, one per week on the same greenhouse. Step-by-step guides (Vietnamese): [docs/labs/](docs/labs/README.md).

| | |
|---|---|
| [TH01](docs/labs/th01-doc-mach-va-ve-he-thong.md)–[TH03](docs/labs/th03-dieu-khien-thiet-bi-an-toan.md) | Reading the board and drawing the system, sensors and data logging, safe pump control (`vidu3/`, `firmware/`) |
| [TH04](docs/labs/th04-gui-du-lieu-qua-mqtt.md)–[TH05](docs/labs/th05-luu-va-phan-tich-du-lieu.md) | MQTT, Node.js app, dashboard, 3D twin, SQLite storage and analysis |
| [TH06](docs/labs/th06-giao-dien-giam-sat-dieu-khien.md)–[TH07](docs/labs/th07-luat-tu-dong.md) | Acknowledged commands, automation rules |
| [TH08](docs/labs/th08-phan-quyen-va-bao-ve-ket-noi.md) | TLS, ACL, roles |
| [TH09](docs/labs/th09-mat-mang-va-khoi-phuc.md)–[TH10](docs/labs/th10-hoan-thien-va-bao-ve.md) | Network loss and recovery, final demo on the real greenhouse |

Lab guides: [docs/labs/](docs/labs/README.md) (10-week route, skills matrix, how to submit) · short index: [docs/labs.md](docs/labs.md). Reports and test results (Vietnamese): [docs/BAI6-10.md](docs/BAI6-10.md), [docs/ket-qua](docs/ket-qua/).

## Repository layout

| Folder | Content |
|---|---|
| `firmware/` | ESP32 firmware (PlatformIO); `firmware/uno_dht/` Uno DHT11 → I2C helper |
| `firmware_sleep/` | Deep-sleep measurement node (Bài 9) |
| `vidu3/` | Original Bài 1–3 example, kept unchanged |
| `mqtt_broker/` | Mosquitto config, ACL, TLS scripts, account setup, test scripts |
| `app/` | Node.js app: MQTT, SQLite, rules, dashboard, 3D twin, lab test tools, tests |
| `lab_nhom/` | Group exercise: student sketch, class dashboard, Node-RED |
| `web/` | Browser simulator deployed to GitHub Pages |
| `hardware/` | Mechanical CAD (STEP, render) and electronics description |
| `docs/` | Guides, wiring, BOM, labs, security, troubleshooting, UML, results |
| `tools/` | Generators (wiring diagram) |

## Data storage (SQLite)

The app stores **every** message on `vju/nhakinh/+/{status,telemetry,event,cmd}` in `app/data/mqtt.sqlite`, table `mqtt_messages` (`id`, `received_at`, `topic`, `payload` BLOB, `qos`, `retain`, `dup`). Nothing is down-sampled or deleted. Telemetry is QoS 0, so messages sent while the app or broker is down are only recovered through the ESP32 offline buffer.

```sh
sqlite3 -header -column app/data/mqtt.sqlite \
  'SELECT id, received_at, topic, CAST(payload AS TEXT) AS payload FROM mqtt_messages ORDER BY id DESC LIMIT 10;'
```

## Project status

| Area | Status |
|---|---|
| Firmware, broker, app, labs 1–10 | working, used in class (Nov 2026); 20 automated app tests |
| Control board rev 1.0.1 | working; pump and button pins differ from the lab firmware (documented) |
| 3D digital twin (app) | working with live MQTT data; water tank and soil moisture are simulated |
| Web simulator (GitHub Pages) | assembly, features, digital twin with simulated data |
| Heater rule (PTC heater on below a low temperature, with hysteresis) | **proposal** – shown in the web simulation; the board has the heater channel (Uno D13) but firmware/app do not use it yet |
| Monitoring camera | **proposal** – shown in the web simulation only |
| Tomato plant growth | simulation only (illustration) |
| Rain sensor, servo, RS485, battery monitoring | on the board, not used by the labs yet |
| Helper scripts | macOS (zsh, Homebrew); Linux/Windows need small changes |

Roadmap: heater rule in `app/rules.js` + Uno firmware for D13, ESP32-CAM monitoring, soil-moisture sensor, Linux-friendly scripts.

## Buy a board or kit

The control board and a complete greenhouse kit are available for schools, clubs and makers. Contact (email only):

- **Bùi Huy Kiên** — buihuykien1311@gmail.com
- **Mr. Đức (MeanLab)** — meanlabvietnam@gmail.com

## Credits

- **Bùi Huy Kiên (kienbh) and BCSE students, Vietnam Japan University** – labs, firmware, app, documentation.
- **Control board designed with Long Hung Tech Ltd.** (design files not included, see [THIRD_PARTY.md](THIRD_PARTY.md)).
- 3D greenhouse model for the app generated with **Meshy AI**; CAD assembly in SolidWorks.

## License

Code, documentation and mechanical CAD: [MIT](LICENSE) © 2026 Bùi Huy Kiên and contributors. Third-party content and libraries: [THIRD_PARTY.md](THIRD_PARTY.md). Contributions: [CONTRIBUTING.md](CONTRIBUTING.md).
