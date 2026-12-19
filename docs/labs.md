# Labs (Bài 1–10)

IoT course labs at BCSE, Vietnam Japan University (course CSE3069). Each lab builds on the previous one on the same greenhouse. Lab sheets and detailed reports are in Vietnamese.

| Lab | Topic | Goals | Code | Docs / results |
|---|---|---|---|---|
| Bài 1 | ESP32 web control | ESP32 serves a control page over its own Wi-Fi AP; LEDs, LED array, buzzer melodies, T/H from the Uno over I2C | `vidu3/` (page `/`) | `vidu3/` |
| Bài 2 | Data logging with `millis()` | non-blocking periodic sampling, LittleFS ring log that survives power loss, event log, `/data` page with charts and CSV export | `vidu3/` (page `/data`) | |
| Bài 3 | Safe pump control | PWM pump, STOP/RUN/FAULT state machine, external interrupt button with debounce, hardware timer vs `millis()` jitter | `vidu3/`, `firmware/` (page `/ctrl`) | [timer vs millis guide](../firmware/docs/huong-dan-timer-vs-millis.md), [lab sheet PDF](../firmware/docs/TH03-de-bai_QQHXCo4.pdf) |
| Bài 4 | MQTT | Mosquitto on the PC, ESP32 MQTT client (status with Last Will, telemetry, event, cmd), Node.js app, dashboard, 3D digital twin | `firmware/`, `mqtt_broker/`, `app/` | [README](../README.md), [architecture](architecture.md) |
| Bài 5 | Storage | store every MQTT message in SQLite (raw payload BLOB), CSV, queries | `app/mqtt-store.js` | [README → SQLite](../README.md#data-storage-sqlite) |
| Bài 6 | Monitoring UI and acknowledged commands | `cmd_id`, `ack` (applied / rejected / duplicate), timeouts, de-duplication | `app/`, `firmware/` | [BAI6-10.md § Bài 6](BAI6-10.md#bài-6--giao-diện-giám-sát-điều-khiển-có-xác-nhận), `ket-qua/bai6-*` |
| Bài 7 | Automation rules | ventilation rule 30/28 °C with hysteresis, stale-data and fault checks, lease, auto/manual, safety lock | `app/rules.js` | [§ Bài 7](BAI6-10.md#bài-7--luật-tự-động-vẫn-giữ-khóa-an-toàn), `ket-qua/bai7-*` |
| Bài 8 | Security | TLS with own CA, per-device accounts, ACL, dashboard roles (RBAC), audit log | `mqtt_broker/`, `app/auth.js` | [§ Bài 8](BAI6-10.md#bài-8--phân-quyền-và-bảo-vệ-kết-nối), [security.md](security.md), `ket-qua/bai8-tls-acl.txt` |
| Bài 9 | Network loss and recovery | offline buffer + `seq`, planned outage tests, deep-sleep node, backup/restore | `firmware/`, `firmware_sleep/`, `app/tools/` | [§ Bài 9](BAI6-10.md#bài-9--mất-mạng-và-khôi-phục), `ket-qua/bai9-*` |
| Bài 10 | Finishing and defence | end-to-end demo, test evidence, limitations | all | [§ Bài 10](BAI6-10.md#bài-10--hoàn-thiện-và-bảo-vệ) |
| Group lab | Class MQTT exercise | each group: ESP32 + AHT20 → broker on the lecturer's PC → live class dashboard; Node-RED | `lab_nhom/` | [lab_nhom/README.md](../lab_nhom/README.md) |

Test results from 17 Nov 2026 are in [`docs/ket-qua/`](ket-qua/). UML diagrams: [`docs/uml/`](uml/).

## Lab test tools (in `app/`)

```sh
node tools/lab-tests.js bai6 sim-01        # command loop: valid, lost ack, wrong role, duplicate
node tools/lab-tests.js bai7 esp32-01      # 30/28 °C rule with test data, safety lock, auto/manual
node tools/outage-test.js esp32-01 20 wifi # planned outage, check by seq
node tools/seq-report.js esp32-01 2026-11-17T08:00:00Z
node tools/backup.js backup && node tools/backup.js verify backups/<file>.sqlite
npm test                                   # 20 isolated tests (fake broker, temp folder)
```

`esp32-01` is real hardware (LEDs change); `sim-01` is software only. The Bài 7 temperatures are test data (`testT`), not real measurements.
