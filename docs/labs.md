# Labs (Bài 1–10)

**10 bài thực hành (10 labs)** of the IoT course CSE3069 at BCSE, Vietnam Japan University. One lab per week, all on the same greenhouse; each lab reuses the previous one's product.

**Full lab guides (Vietnamese): [docs/labs/](labs/README.md)** – 10-week route, skills matrix, prerequisites, how to submit, and one guide per lab (objectives, skills, preparation, steps that point to the code in this repo, evidence, deliverables, extension questions, common mistakes).

| Lab | Guide | Reference implementation in this repo | Code | Docs / results |
|---|---|---|---|---|
| Bài 1 | [TH01 · Đọc mạch và vẽ hệ thống theo mẫu](labs/th01-doc-mach-va-ve-he-thong.md) | read the control board, pin map, 5 UML diagrams; ESP32 web control as a live example: ESP32 serves a control page over its own Wi-Fi AP; LEDs, LED array, buzzer melodies, T/H from the Uno over I2C | `vidu3/` (page `/`), `docs/uml/` | [wiring](wiring.md), [electronics](../hardware/electronics/README.md) |
| Bài 2 | [TH02 · Đọc và kiểm tra cảm biến](labs/th02-doc-va-kiem-tra-cam-bien.md) | data logging with `millis()`: non-blocking periodic sampling, LittleFS ring log that survives power loss, event log, `/data` page with charts, filters and CSV export | `vidu3/` (page `/data`) | |
| Bài 3 | [TH03 · Điều khiển thiết bị an toàn](labs/th03-dieu-khien-thiet-bi-an-toan.md) | safe pump control: PWM pump, STOP/RUN/FAULT state machine, external interrupt button with debounce, hardware timer vs `millis()` jitter | `vidu3/`, `firmware/` (page `/ctrl`) | [timer vs millis guide](../firmware/docs/huong-dan-timer-vs-millis.md), [lab sheet PDF](../firmware/docs/TH03-de-bai_QQHXCo4.pdf) |
| Bài 4 | [TH04 · Gửi dữ liệu qua MQTT](labs/th04-gui-du-lieu-qua-mqtt.md) | Mosquitto on the PC, ESP32 MQTT client (status with Last Will, telemetry, event, cmd), Node.js app, dashboard, 3D digital twin | `firmware/`, `mqtt_broker/`, `app/` | [README](../README.md), [architecture](architecture.md) |
| Bài 5 | [TH05 · Lưu và phân tích dữ liệu](labs/th05-luu-va-phan-tich-du-lieu.md) | store every MQTT message in SQLite (raw payload BLOB), CSV, queries | `app/mqtt-store.js` | [README → SQLite](../README.md#data-storage-sqlite) |
| Bài 6 | [TH06 · Xây giao diện giám sát, điều khiển](labs/th06-giao-dien-giam-sat-dieu-khien.md) | monitoring UI and acknowledged commands: `cmd_id`, `ack` (applied / rejected / duplicate), timeouts, de-duplication | `app/`, `firmware/` | [BAI6-10.md § Bài 6](BAI6-10.md#bài-6--giao-diện-giám-sát-điều-khiển-có-xác-nhận), `ket-qua/bai6-*` |
| Bài 7 | [TH07 · Thiết lập luật tự động](labs/th07-luat-tu-dong.md) | ventilation rule 30/28 °C with hysteresis, stale-data and fault checks, lease, auto/manual, safety lock | `app/rules.js` | [§ Bài 7](BAI6-10.md#bài-7--luật-tự-động-vẫn-giữ-khóa-an-toàn), `ket-qua/bai7-*` |
| Bài 8 | [TH08 · Phân quyền và bảo vệ kết nối](labs/th08-phan-quyen-va-bao-ve-ket-noi.md) | TLS with own CA, per-device accounts, ACL, dashboard roles (RBAC), audit log | `mqtt_broker/`, `app/auth.js` | [§ Bài 8](BAI6-10.md#bài-8--phân-quyền-và-bảo-vệ-kết-nối), [security.md](security.md), `ket-qua/bai8-tls-acl.txt` |
| Bài 9 | [TH09 · Xử lý mất mạng và khôi phục](labs/th09-mat-mang-va-khoi-phuc.md) | offline buffer + `seq`, planned outage tests, deep-sleep node, backup/restore | `firmware/`, `firmware_sleep/`, `app/tools/` | [§ Bài 9](BAI6-10.md#bài-9--mất-mạng-và-khôi-phục), `ket-qua/bai9-*` |
| Bài 10 | [TH10 · Hoàn thiện và bảo vệ hệ thống](labs/th10-hoan-thien-va-bao-ve.md) | end-to-end demo on the real greenhouse, verification record, test evidence, limitations | all | [§ Bài 10](BAI6-10.md#bài-10--hoàn-thiện-và-bảo-vệ) |
| Group lab | [lab_nhom/README.md](../lab_nhom/README.md) | class MQTT exercise: each group: ESP32 + AHT20 → broker on the lecturer's PC → live class dashboard; Node-RED (a quick start before TH04) | `lab_nhom/` | |

Test results of the reference system (17 Nov 2026) are in [`docs/ket-qua/`](ket-qua/). UML diagrams: [`docs/uml/`](uml/). The skills matrix (46 skills + 1 Wi-Fi skill × 10 labs) is in [docs/labs/README.md](labs/README.md#ma-trận-kỹ-năng--10-bài-skills-matrix).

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
