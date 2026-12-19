# GreenHouse IoT – Nhà kính thông minh ESP32 + MQTT cho giảng dạy

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![CI](https://github.com/kienbh/GreenHouse_IoT/actions/workflows/ci.yml/badge.svg)](https://github.com/kienbh/GreenHouse_IoT/actions/workflows/ci.yml)
[![Pages](https://github.com/kienbh/GreenHouse_IoT/actions/workflows/pages.yml/badge.svg)](https://kienbh.github.io/GreenHouse_IoT/)

**English: [README.md](README.md)**

Nhà kính mini để bàn với bộ điều khiển ESP32, hệ thống MQTT bảo mật, bảng điều khiển web (dashboard) và bản sao số 3D (digital twin). Đây là phần cứng cho Bài 1–10 môn IoT của chương trình BCSE, Trường Đại học Việt Nhật (ĐHQGHN): từ nháy LED đến TLS, phân quyền (access control), luật tự động (automation rules) và khôi phục khi mất mạng.

![Ảnh dựng CAD nhà kính](hardware/mechanical/greenhouse-render.jpg)

## Mô phỏng 3D trực tuyến

**Mở trên trình duyệt: https://kienbh.github.io/GreenHouse_IoT/** (không cần cài, dữ liệu mô phỏng)

| Lắp ráp từng bước (assembly) | Mô phỏng tính năng (features) | Bản sao số (digital twin) |
|---|---|---|
| ![Lắp ráp 3D](web/media-shots/assembly.gif) | ![Tính năng](web/media-shots/features-fan-pump.png) | ![Bản sao số](web/media-shots/twin.png) |
| ![Hình tách rời](web/media-shots/assembly-exploded.png) | ![Bước lắp](web/media-shots/assembly-step.png) | ![Cây cà chua lớn dần](web/media-shots/features.gif) |

Mô hình 3D trong app (`/3d.html`) tạo bằng Meshy AI; trang mô phỏng web và `nhakinh-cad.glb` dựng từ bản lắp ráp SolidWorks ([hardware/mechanical](hardware/mechanical)).

## Tính năng

- **Cảm biến**: nhiệt độ, độ ẩm (DHT11 do Arduino Uno đọc, gửi cho ESP32 qua I2C), màn hình LCD 16x2.
- **Cơ cấu chấp hành (actuators)**: LED đỏ/xanh (LED xanh đại diện quạt thông gió trong bài lab), dải LED (bật / tắt / nháy), còi phát nhạc, máy bơm 12 V điều khiển PWM.
- **Điều khiển bơm an toàn**: máy trạng thái (state machine) DỪNG / CHẠY / LỖI, giới hạn thời gian chạy và thời gian nghỉ thực thi ngay trên ESP32, kể cả khi mất mạng.
- **Chạy không cần mạng**: ESP32 tự phát WiFi (access point) và có trang web riêng (`/` điều khiển, `/data` ghi dữ liệu, `/ctrl` máy bơm).
- **MQTT qua TLS** tới Mosquitto, tài khoản riêng từng thiết bị và ACL, lệnh có `cmd_id` và xác nhận (ack).
- **Luật tự động**: bật thông gió ở 30 °C, tắt ở 28 °C (dải trễ (hysteresis), kiểm tra dữ liệu cũ, lease).
- **App Node.js**: lưu mọi bản tin vào SQLite, CSV, dashboard phân vai (viewer / operator / admin), nhật ký truy vết (audit log), bản sao số 3D.
- **Khôi phục**: bộ đệm khi mất mạng có số thứ tự (seq), kịch bản thử mất mạng, node ngủ sâu (deep sleep), sao lưu/khôi phục (backup/restore).
- **Mô phỏng**: giả lập ESP32 (`app/sim.sh`) và trang mô phỏng trên GitHub Pages: lắp ráp 3D, mô phỏng tính năng, bản sao số, cây cà chua nhỏ lớn dần, máy sưởi PTC (PTC heater) với luật nhiệt độ thấp và khung camera giám sát (luật máy sưởi và camera hiện mới có trong mô phỏng, xem [tình trạng](#tình-trạng-dự-án)).
- **Chế độ lớp học**: 12 nhóm SV gửi dữ liệu lên cùng broker, hiện trực tiếp trên dashboard lớp (`lab_nhom/`).

## Phần cứng

| Bộ phận | Chi tiết |
|---|---|
| Bộ điều khiển | ESP32-DevKitC-32E + Arduino Uno R3 trên một mạch điều khiển (control board, rev 1.0.1) |
| Nguồn (power) | Adapter 24 V → buck 12,6 V / 3 A (nhánh sạc pin) → nguồn 5 V và 3,3 V; pin Li-ion 3 cell dự phòng (tuỳ chọn) |
| Mạch công suất (drivers) | 2 driver động cơ DC A4950, 5 kênh MOSFET (dải LED, máy sưởi), RS485 |
| Khung | nhôm định hình 2020, vách mica, mái mở được, bình nước, bơm, 2 quạt, máy sưởi, thanh LED |

[![Sơ đồ chân ESP32](docs/img/wiring-overview.png)](docs/wiring.md)

Chi tiết (tiếng Anh): [mạch điện (electronics)](hardware/electronics/README.md) · [bảng nối dây (wiring)](docs/wiring.md) · [danh mục linh kiện (BOM)](docs/bom.md) · [CAD cơ khí (STEP)](hardware/mechanical/README.md)

> Mạch rev 1.0.1 và firmware bài lab khác nhau ở 2 chân (IN1 máy bơm, nút nhấn). Đọc [wiring.md](docs/wiring.md#board-vs-firmware-differences-read-first) trước khi nạp.

## Chạy nhanh (quick start)

Lần đầu trên máy mới (Bài 8, không còn mật khẩu mặc định):

```sh
mqtt_broker/tls/make-certs.sh && mqtt_broker/tls/ca-header.sh   # CA nhóm + chứng chỉ server theo IP hiện tại
mqtt_broker/setup.sh            # mật khẩu MQTT ngẫu nhiên -> accounts.local, app/.env, firmware/src/secrets.h
cd app && npm ci && node tools/user.js init && cd ..   # 3 tài khoản dashboard: xem / van-hanh / quan-tri
```

Chạy (3 terminal):

```sh
mqtt_broker/start.sh          # 1. broker, in ra IP của PC
app/start.sh                  # 2. app, mở http://localhost:3000 rồi đăng nhập
cd firmware && pio run -t upload -t monitor   # 3. nạp ESP32 (Uno: cd firmware/uno_dht && pio run -t upload)
```

**Chưa có board**: chạy `app/sim.sh` thay cho bước 3 (thiết bị giả lập `sim-01`).

**IP của PC đổi** (DHCP): chạy lại `mqtt_broker/tls/make-certs.sh`, sửa `MQTT_HOST` trong `firmware/src/secrets.h`, khởi động lại broker + app, nạp lại ESP32. CA giữ nguyên.
Điện thoại trong mạng LAN: mở `https://<IP>:3443/ca.crt`, cài và tin cậy chứng chỉ (iOS: Cài đặt → Cài đặt chung → Giới thiệu → Cài đặt tin cậy chứng nhận), rồi vào `https://<IP>:3443`.

Hướng dẫn đầy đủ: [docs/getting-started.md](docs/getting-started.md).

## Kiến trúc (architecture)

```
ESP32 (firmware/) ──MQTTS 8883──► Mosquitto (mqtt_broker/) ◄──MQTTS── App (app/) ──► http://localhost:3000 · https://<IP>:3443
```

| Topic (T = `vju/nhakinh/esp32-01`) | Hướng | Nội dung |
|---|---|---|
| `T/status` | ESP32 → | `online` / `offline` (retained, `offline` do broker gửi nhờ Last Will) |
| `T/telemetry` | ESP32 → | JSON mỗi 5 s: `t`, `h`, `code`, `ledR`, `ledG`, `ledArray`, `auto`, `th`, `pump{st,duty,out,lim,cd,el,cool,msg}`, `rssi`, `up` |
| `T/event` | ESP32 → | JSON từng dòng nhật ký: `{"lv":"E","msg":"B3 FSM CHAY -> LOI: ..."}` |
| `T/cmd` | → ESP32 | JSON, khóa giống `/api/set` và `/api/ctrl`: `{"ledR":1}` `{"ledArray":2}` `{"auto":1,"th":29}` `{"cmd":"start"}` `{"duty":60,"lim":20}`; dịch vụ thêm `cmd_id`, `src` (Bài 6–7). Khóa mới: `lock`, `period`, `testT`, `testFault`, `outage`+`mode` |
| `T/ack` | ESP32 → | `{"cmd_id","status":"applied\|rejected\|duplicate","reason","state"}` gửi sau khi đã ghi đầu ra (Bài 6) |

Lệnh máy bơm vẫn đi qua máy trạng thái Bài 3: lệnh sai khi đang CHẠY → LỖI, hết `lim` giây tự dừng kể cả khi mất mạng.

Thêm: [kiến trúc](docs/architecture.md) · [bảo mật (security)](docs/security.md) · [xử lý sự cố (troubleshooting)](docs/troubleshooting.md) · sơ đồ UML: [docs/uml/](docs/uml/)

## Tài khoản (Bài 8)

- Broker (cổng 8883, TLS): `app` (dịch vụ, bên duy nhất được gửi lệnh), `viewer` (chỉ đọc), `esp32-01`, `sim-01`, `sleep-01` (mỗi node chỉ ghi nhánh của mình). Mật khẩu ngẫu nhiên trong `mqtt_broker/accounts.local`; quyền trong `mqtt_broker/acl`. Đổi: `mqtt_broker/setup.sh <tên> <mật khẩu>`.
- Cổng 1883 không mã hóa chỉ còn cho bài tập nhóm `lab_nhom` (vô danh, nhánh `vju/iot/#`).
- Dashboard: `xem` (viewer), `van-hanh` (operator), `quan-tri` (admin), mật khẩu trong `app/data/accounts-app.local`.
- Kiểm thử phân quyền: trang đăng nhập liệt kê tài khoản, vai, quyền và nút "Dùng". Mật khẩu chỉ hiện khi `SHOW_TEST_PASSWORDS=1` trong `app/.env` **và** mở từ chính máy chạy app (qua mạng không bao giờ hiện). **Đặt `0` trước khi demo/nộp.** Thêm/đổi: `node app/tools/user.js add <tên> <viewer|operator|admin>`.
- Thử lại bảng ca TLS/ACL: `mqtt_broker/test-acl.sh`.

## Bài lab

**10 bài thực hành (10 labs)**, mỗi tuần một bài trên cùng nhà kính. Hướng dẫn từng bước: [docs/labs/](docs/labs/README.md).

| | |
|---|---|
| [TH01](docs/labs/th01-doc-mach-va-ve-he-thong.md)–[TH03](docs/labs/th03-dieu-khien-thiet-bi-an-toan.md) | Đọc mạch và vẽ hệ thống, đọc và kiểm tra cảm biến, điều khiển bơm an toàn (`vidu3/`, `firmware/`) |
| [TH04](docs/labs/th04-gui-du-lieu-qua-mqtt.md)–[TH05](docs/labs/th05-luu-va-phan-tich-du-lieu.md) | MQTT, app Node.js, dashboard, bản sao số 3D, lưu và phân tích dữ liệu SQLite |
| [TH06](docs/labs/th06-giao-dien-giam-sat-dieu-khien.md)–[TH07](docs/labs/th07-luat-tu-dong.md) | Lệnh có xác nhận (ack), luật tự động (automation rule) |
| [TH08](docs/labs/th08-phan-quyen-va-bao-ve-ket-noi.md) | TLS, ACL, phân vai (RBAC) |
| [TH09](docs/labs/th09-mat-mang-va-khoi-phuc.md)–[TH10](docs/labs/th10-hoan-thien-va-bao-ve.md) | Mất mạng và khôi phục, hoàn thiện và bảo vệ trên nhà kính thật |

Hướng dẫn bài lab: [docs/labs/](docs/labs/README.md) (lộ trình 10 tuần, ma trận kỹ năng, cách nộp bài) · mục lục ngắn: [docs/labs.md](docs/labs.md). Báo cáo và kết quả thử Bài 6–10: [docs/BAI6-10.md](docs/BAI6-10.md), [docs/ket-qua](docs/ket-qua/).

Công cụ thử Bài 6–9 (trong `app/`):

```sh
node tools/lab-tests.js bai6 sim-01        # vòng lệnh: hợp lệ, mất ack, sai quyền, lệnh trùng (esp32-01: thêm ALLOW_PUMP=1 để thử bơm thật)
node tools/lab-tests.js bai7 esp32-01      # luật 30/28 °C bằng dữ liệu thử, khóa an toàn, tự động/thủ công
node tools/outage-test.js esp32-01 20 wifi # mất mạng có chủ đích, đối chiếu theo seq; 90 wifi = vượt bộ đệm; 20 clean = ngắt chủ động
node tools/seq-report.js esp32-01 2026-11-17T08:00:00Z
node tools/backup.js backup && node tools/backup.js verify backups/<file>.sqlite
npm test                                   # 20 test cách ly (broker giả, thư mục tạm)
```

## Thư mục

| Thư mục | Nội dung |
|---|---|
| `mqtt_broker/` | Cấu hình Mosquitto + script: `setup.sh` (cài, tạo tài khoản), `start.sh` (chạy broker), `sub.sh` / `pub.sh` (thử bằng dòng lệnh) |
| `firmware/` | PlatformIO, kế thừa vidu3 (web /, /data, /ctrl giữ nguyên) + MQTT client. Thông tin WiFi/broker ở `src/secrets.h`; `uno_dht/` cho Uno |
| `firmware_sleep/` | Node đo ngủ sâu (Bài 9) |
| `app/` | Node.js: nhận dữ liệu, ghi SQLite + CSV `data/<thiết bị>/`, dashboard `/` và bản sao số 3D `/3d.html`. `sim.sh` giả lập 1 ESP32 |
| `lab_nhom/` | Bài tập nhóm: code mẫu SV, dashboard lớp, Node-RED |
| `vidu3/` | Bản gốc Bài 1–3, không sửa |
| `web/` | Trang mô phỏng 3D trên GitHub Pages |
| `hardware/` | CAD cơ khí (STEP, ảnh dựng) và mô tả mạch điện |
| `docs/` | Hướng dẫn, nối dây, BOM, bài lab, bảo mật, xử lý sự cố, UML, kết quả |
| `tools/` | Script sinh sơ đồ nối dây |

## Bản sao số 3D trong app (`http://localhost:3000/3d.html`)

Three.js (cài trong `node_modules`, không cần internet) hiển thị model Meshy, trạng thái thật lấy từ MQTT: LED đỏ/xanh sáng, dải LED bật/nháy, vòng sáng máy bơm (xám DỪNG · xanh CHẠY · đỏ LỖI) và nước nhỏ giọt khi bơm chạy, nhãn nhiệt ẩm trên cảm biến. Bấm bộ phận hoặc nhãn chỉ xem thông tin; gửi lệnh bằng các nút trong dashboard. Điều khiển tạm khóa khi mất ứng dụng/broker, thiết bị không online hoặc telemetry quá 15 giây (bảo vệ ở giao diện, không thay thế kiểm tra ở server/firmware). Bình nước và độ ẩm đất 3D là mô phỏng, không phải cảm biến thực.

Model là 1 khối liền nên các bộ phận tương tác được đặt chồng lên theo toạ độ trong bảng `SPOT` đầu file `3d.html`. Lệch thì Alt + bấm lên mô hình để lấy toạ độ (tự chép vào clipboard) rồi sửa số trong `SPOT`.

Nén lại model khi xuất bản mới từ Meshy:
```sh
npx @gltf-transform/cli optimize assess/<file>.glb app/public/models/nhakinh.glb \
  --simplify-ratio 0.1 --texture-size 2048 --texture-compress webp --compress meshopt
```

## Lưu MQTT vào SQLite

App lưu **mỗi bản tin nhận được** thuộc `vju/nhakinh/+/{status,telemetry,event,cmd}` vào `app/data/mqtt.sqlite`, bảng `mqtt_messages` (`id`, `received_at` UTC, `topic`, `payload` BLOB giữ nguyên byte, `qos`, `retain`, `dup`). Không gộp mẫu, không tự xóa lịch sử; lệnh `cmd` chỉ được quan sát để lưu, không phát lại. Đặt `DATA_DIR` để đổi thư mục lưu. Firmware phát telemetry/event ở QoS 0 nên bản tin phát trong lúc app/broker/mạng ngắt không được bảo đảm lưu bù. Đừng gửi mật khẩu, token qua các topic này.

```sh
sqlite3 -header -column app/data/mqtt.sqlite \
  'SELECT id, received_at, topic, CAST(payload AS TEXT) AS payload FROM mqtt_messages ORDER BY id DESC LIMIT 10;'
```

## Tình trạng dự án

| Hạng mục | Tình trạng |
|---|---|
| Firmware, broker, app, Bài 1–10 | chạy tốt, đã dùng trên lớp (11/2026); 20 test tự động cho app |
| Mạch điều khiển rev 1.0.1 | chạy tốt; chân bơm và nút nhấn khác firmware bài lab (đã ghi rõ) |
| Bản sao số 3D trong app | chạy với dữ liệu MQTT thật; bình nước và độ ẩm đất là mô phỏng |
| Trang mô phỏng web (GitHub Pages) | lắp ráp, tính năng, bản sao số với dữ liệu mô phỏng |
| Luật máy sưởi (bật máy sưởi PTC khi nhiệt độ thấp, có dải trễ) | **đề xuất** – có trong mô phỏng web; mạch đã có kênh máy sưởi (Uno D13) nhưng firmware/app chưa dùng |
| Camera giám sát (monitoring camera) | **đề xuất** – chỉ có trong mô phỏng web |
| Cây cà chua lớn dần | chỉ là minh hoạ trong mô phỏng |
| Cảm biến mưa, servo, RS485, đo pin | có trên mạch, bài lab chưa dùng |
| Script hỗ trợ | viết cho macOS (zsh, Homebrew); Linux/Windows cần sửa nhỏ |

Lộ trình (roadmap): luật máy sưởi trong `app/rules.js` + firmware Uno điều khiển D13, camera ESP32-CAM, cảm biến độ ẩm đất, script chạy được trên Linux.

## Mua mạch / kit (buy the board or kit)

Mạch điều khiển và bộ kit nhà kính hoàn chỉnh dành cho trường học, CLB và người làm maker. Liên hệ (chỉ qua email):

- **Bùi Huy Kiên** — buihuykien1311@gmail.com
- **Mr. Đức (MeanLab)** — meanlabvietnam@gmail.com

## Ghi công (credits)

- **Bùi Huy Kiên (kienbh) và sinh viên BCSE, Trường Đại học Việt Nhật** – bài lab, firmware, app, tài liệu.
- **Mạch điều khiển thiết kế cùng Long Hung Tech Ltd.** (không kèm file thiết kế gốc, xem [THIRD_PARTY.md](THIRD_PARTY.md)).
- Mô hình 3D nhà kính trong app tạo bằng **Meshy AI**; bản lắp ráp CAD làm trên SolidWorks.

## Giấy phép (license)

Mã nguồn, tài liệu và CAD cơ khí: [MIT](LICENSE) © 2026 Bùi Huy Kiên và cộng sự. Nội dung và thư viện bên thứ ba: [THIRD_PARTY.md](THIRD_PARTY.md). Đóng góp: [CONTRIBUTING.md](CONTRIBUTING.md).
