# Architecture

```
 ┌──────────────── Greenhouse ────────────────┐
 │ DHT11 ─► Arduino Uno ──I2C 0x08──┐         │
 │ LEDs, LED array, buzzer, pump ◄─ ESP32 ─── LCD 16x2 │
 │        (firmware/)        local web /, /data, /ctrl │
 └──────────────────────────────┬─────────────┘
                                │ MQTTS 8883 (TLS, user/password, ACL)
                                ▼
                   Mosquitto broker on the lab PC (mqtt_broker/)
                    ▲            ▲                    ▲  MQTT 1883, anonymous, vju/iot/# only
       MQTTS 8883   │            │ MQTTS 8883         │
     app/ (Node.js) │      app/sim.sh (sim-01)        lab_nhom/ group ESP32s + class dashboard
  rules, SQLite,    │
  CSV, RBAC login   │
        │ HTTP 3000 (localhost) / HTTPS 3443 (LAN), SSE
        ▼
  Dashboard  /   ·   3D digital twin  /3d.html          web/ (GitHub Pages): offline 3D simulator
```

UML diagrams (PlantUML sources, Vietnamese labels): [uml/01-chuc-nang.puml](uml/01-chuc-nang.puml) (use cases), [02-luong-so-do.puml](uml/02-luong-so-do.puml) (telemetry flow), [03-luong-lenh.puml](uml/03-luong-lenh.puml) (command flow), [04-hoat-dong.puml](uml/04-hoat-dong.puml) (activity), [05-trien-khai.puml](uml/05-trien-khai.puml) (deployment). Render them with any PlantUML viewer (e.g. the VS Code PlantUML extension or plantuml.com).

## Components

| Component | Folder | Role |
|---|---|---|
| ESP32 firmware | `firmware/` | Reads T/H from the Uno, drives LEDs/buzzer/pump, safety state machine, LittleFS logger, local web UI, MQTT client with TLS, command de-duplication, offline buffer (30 records) |
| Uno helper | `firmware/uno_dht/` | Reads DHT11, answers 4 bytes over I2C |
| Broker | `mqtt_broker/` | Mosquitto 2.x: TLS listener 8883 with password file + ACL; plain 1883 only for the group lab |
| App | `app/` | Node.js service: subscribes to all devices, stores every message in SQLite (`app/data/mqtt.sqlite`) and CSV, runs the ventilation rule, sends commands with `cmd_id` and waits for `ack`, serves dashboard + 3D twin, role-based login |
| Simulator | `app/tools/sim_esp32.js` | Behaves like one ESP32 (`sim-01`) for tests without hardware |
| Deep-sleep node | `firmware_sleep/` | Bài 9 measurement node (`sleep-01`), publishes and sleeps |
| Group lab | `lab_nhom/` | Students' ESP32 + AHT20 kits, class dashboard (port 3100), Node-RED flows |
| Web simulator | `web/` | Static three.js site on GitHub Pages: assembly, features, digital twin (simulated data) |

## MQTT topics

Base `T = vju/nhakinh/<device>` (`esp32-01`, `sim-01`, `sleep-01`).

| Topic | Direction | QoS / retain | Payload |
|---|---|---|---|
| `T/status` | device → | retained | `online` / `offline` (offline is the broker's Last Will) |
| `T/telemetry` | device → | QoS 0, every 5 s | JSON: `t`, `h`, `code`, `ledR`, `ledG`, `ledArray`, `auto`, `th`, `pump{st,duty,out,lim,cd,el,cool,msg}`, `rssi`, `up`, `seq` |
| `T/event` | device → | QoS 0 | one log line, e.g. `{"lv":"E","msg":"B3 FSM CHAY -> LOI: ..."}` |
| `T/cmd` | app → device | QoS 1 | JSON, same keys as the local `/api/set` and `/api/ctrl`: `{"ledR":1}`, `{"ledArray":2}`, `{"auto":1,"th":29}`, `{"cmd":"start"}`, `{"duty":60,"lim":20}`, plus `cmd_id`, `src`; also `lock`, `period`, `testT`, `testFault`, `outage`+`mode` |
| `T/ack` | device → | QoS 0 | `{"cmd_id","status":"applied\|rejected\|duplicate","reason","state"}`, sent after outputs were written |
| `vju/iot/<group>` | group kits → | plain 1883 | group lab data (see `lab_nhom/README.md`) |

## Control rules and safety

- **Pump** (Bài 3): every pump command goes through the ESP32 state machine STOP → RUN → FAULT. A wrong command while running → FAULT; the run limit (`lim`, default 15 s) stops the pump even if the network is lost; cool-down 10 s; FAULT held at least 3 s.
- **Ventilation rule** (Bài 7, `app/rules.js`): in auto mode the app turns the green LED (stands for the fan) on at `t ≥ 30 °C` and off at `t ≤ 28 °C` (2 °C hysteresis). It skips when data is older than 15 s, the sensor reports an error, the node is locked or the pump is in FAULT. Minimum 10 s between commands. The ON command is a 90 s **lease**; the app renews it every 30 s, otherwise the ESP32 turns the fan off by itself. Thresholds illustrate the algorithm, they are not agronomic advice.
- **Priority**: safety lock / fault at the node > invalid or stale data > selected mode (auto / manual).
- **Roles** (`app/auth.js`): `viewer` (view), `operator` (control, may set the safety lock), `admin` (configure, unlock, audit log).
- **Offline** (Bài 9): the ESP32 buffers 30 records and re-sends them with `seq`; the app reports gaps with `tools/seq-report.js`.

Proposed (shown in the web simulation only, not yet in firmware/app): heater rule (turn the PTC heater on below a low temperature with hysteresis) and a monitoring camera. See the roadmap in the [README](../README.md#project-status).
