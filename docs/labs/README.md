# 10 bài thực hành (10 labs) – Nhà kính IoT

Học phần **CSE3069 · Phát triển ứng dụng IoT** (chương trình BCSE, Trường Đại học Việt Nhật – ĐHQGHN). Biên soạn: **TS. Bùi Huy Kiên**.

Mười bài thực hành (lab) đi theo một lộ trình 10 tuần trên **cùng một hệ nhà kính**: mỗi tuần một bài, bài sau dùng lại sản phẩm và cập nhật sơ đồ của bài trước. Mỗi bài rèn nhiều kỹ năng, có các bước làm, phép thử và minh chứng (evidence) để kiểm chứng. Repo này là **hệ tham chiếu (reference system)**: mỗi bước trong hướng dẫn chỉ tới thư mục, tệp hoặc lệnh đã làm sẵn để bạn chạy thử, đọc, so sánh rồi tự làm phiên bản của nhóm.

> Không có bo mạch? Hầu hết các bài chạy được trên PC với thiết bị mô phỏng (simulator) `app/sim.sh` (thiết bị `sim-01`). Kết quả trên thiết bị mô phỏng phải ghi rõ là mô phỏng; nó không chứng minh tải thật đã chạy.

## Lộ trình 10 tuần (10-week route)

| Tuần | Bài | Tên bài | Làm gì | Môi trường gợi ý |
|---|---|---|---|---|
| 1 | [TH01](th01-doc-mach-va-ve-he-thong.md) | Đọc mạch và vẽ hệ thống theo mẫu | Đọc sơ đồ nguyên lý (schematic) nhà kính, lập bảng chân (pin map), vẽ 5 sơ đồ UML theo mẫu | PC, tài liệu mạch |
| 2 | [TH02](th02-doc-va-kiem-tra-cam-bien.md) | Đọc và kiểm tra cảm biến | Đọc số đo, ADC, I2C, lập lịch không chặn (non-blocking), lọc dữ liệu, phân biệt `null` với 0 | Wokwi hoặc kit riêng; đo 24 giờ bằng phần cứng thật |
| 3 | [TH03](th03-dieu-khien-thiet-bi-an-toan.md) | Điều khiển thiết bị an toàn | GPIO, PWM, ngắt ngoài (interrupt), timer phần cứng, máy trạng thái (state machine) DỪNG/CHẠY/LỖI, cấu hình Wi-Fi | Wokwi hoặc kit ESP32 + LED + nút |
| 4 | [TH04](th04-gui-du-lieu-qua-mqtt.md) | Gửi dữ liệu qua MQTT | Dựng broker, thống nhất topic/payload, FreeRTOS task + queue, thử mạng chậm/mất broker | ESP32 riêng + broker trên PC/Raspberry Pi |
| 5 | [TH05](th05-luu-va-phan-tich-du-lieu.md) | Lưu và phân tích dữ liệu | Lưu bản tin vào cơ sở dữ liệu (database), kiểm dữ liệu đầu vào, truy vấn, vẽ biểu đồ, thử khởi động lại | Chỉ cần PC |
| 6 | [TH06](th06-giao-dien-giam-sat-dieu-khien.md) | Xây giao diện giám sát, điều khiển | Dashboard, API, vòng lệnh có `cmd_id` và xác nhận (ack), kiểm quyền ở server | PC + thiết bị mô phỏng hoặc kit |
| 7 | [TH07](th07-luat-tu-dong.md) | Thiết lập luật tự động | Luật ngưỡng có dải trễ (hysteresis), dữ liệu cũ, khóa an toàn (safety lock), tự động/thủ công | Dữ liệu thử trên PC hoặc kit |
| 8 | [TH08](th08-phan-quyen-va-bao-ve-ket-noi.md) | Phân quyền và bảo vệ kết nối | Vai trò (RBAC), nhật ký truy vết (audit log), TLS có kiểm chứng chỉ, ACL của broker, mô hình hóa mối đe dọa | PC |
| 9 | [TH09](th09-mat-mang-va-khoi-phuc.md) | Xử lý mất mạng và khôi phục | Bộ đệm (buffer) + gửi bù, `seq`, QoS/retained/LWT, ngủ sâu (deep sleep), sao lưu/khôi phục (backup/restore) | PC; ESP32 riêng cho ngủ sâu |
| 10 | [TH10](th10-hoan-thien-va-bao-ve.md) | Hoàn thiện và bảo vệ hệ thống | Tích hợp trên nhà kính thật, biên bản kiểm chứng, giới hạn, giải thích cá nhân | **Bắt buộc nhà kính thật** |

Bài 1–9 dùng môi trường phù hợp (PC, Wokwi, kit riêng). Đo 24 giờ (TH02, cách B) dùng cảm biến thật. TH10 bắt buộc tích hợp và kiểm chứng trên nhà kính thật.

## Các bài xây trên cùng một nhà kính như thế nào

```
TH01 đọc mạch, vẽ hệ ─► TH02 số đo đáng tin ─► TH03 đầu ra an toàn ─► TH04 MQTT
       │                                                                  │
       ▼                                                                  ▼
TH10 tích hợp + bảo vệ ◄─ TH09 mất mạng ◄─ TH08 bảo mật ◄─ TH07 luật ◄─ TH06 lệnh + ack ◄─ TH05 lưu trữ
```

| Thành phần trong repo | Xuất hiện từ bài | Dùng lại ở |
|---|---|---|
| Bảng chân và tài liệu mạch: [docs/wiring.md](../wiring.md), [hardware/electronics](../../hardware/electronics/README.md) | TH01 | mọi bài có phần cứng |
| Năm sơ đồ UML: [docs/uml/](../uml/) | TH01 (theo mẫu) | cập nhật ở TH04–TH09, hoàn thiện ở TH10 |
| Ví dụ gốc ESP32 tự phát Wi-Fi, trang `/`, `/data`, `/ctrl`: [vidu3/](../../vidu3/) | TH01–TH03 | được `firmware/` kế thừa |
| Firmware ESP32 có MQTT, ack, khóa an toàn, TLS, bộ đệm: [firmware/](../../firmware/) | TH03–TH04 | TH06–TH10 |
| Broker Mosquitto, tài khoản, ACL, TLS: [mqtt_broker/](../../mqtt_broker/) | TH04 | TH06–TH10 |
| App Node.js: lưu SQLite, dashboard, API lệnh, luật, phân quyền: [app/](../../app/) | TH05 | TH06–TH10 |
| Thiết bị mô phỏng `sim-01`: `app/sim.sh`, [app/tools/sim_esp32.js](../../app/tools/sim_esp32.js) | TH04 | mọi bài khi chưa có bo |
| Node ngủ sâu: [firmware_sleep/](../../firmware_sleep/) | TH09 | TH10 |
| Bài tập nhóm MQTT không mã hóa (ESP32 + AHT20): [lab_nhom/](../../lab_nhom/README.md) | TH04 (khởi động) | – |
| Kết quả chạy thử của hệ tham chiếu: [docs/ket-qua/](../ket-qua/), [docs/BAI6-10.md](../BAI6-10.md) | TH06 | để so sánh, **không** dùng thay kết quả của nhóm |

## Điều kiện tiên quyết (prerequisites)

**Kiến thức:** lập trình C/C++ cơ bản (Arduino), JavaScript hoặc Python cơ bản, dòng lệnh (terminal), Git cơ bản, khái niệm mạng TCP/IP.

**Phần mềm:**

| Công cụ | Dùng ở | Ghi chú |
|---|---|---|
| Git | mọi bài | nộp bài bằng repo Git |
| VS Code + PlatformIO | TH02–TH04, TH09 | nạp firmware ESP32 và Uno |
| Node.js 22 LTS | TH05–TH10 | `cd app && npm ci` |
| Mosquitto 2.x (`mosquitto`, `mosquitto_pub`, `mosquitto_sub`) | TH04–TH10 | broker và công cụ thử |
| `sqlite3` (dòng lệnh) | TH05, TH09 | truy vấn cơ sở dữ liệu |
| Python 3 + pandas + matplotlib | TH02, TH05 | phân tích, vẽ biểu đồ |
| PlantUML hoặc công cụ vẽ quen thuộc | TH01, TH10 | xuất 5 ảnh sơ đồ PNG |
| Wokwi (tùy chọn) | TH02–TH04 | mô phỏng ESP32 trên trình duyệt |

Các script `*.sh` viết cho macOS + zsh + Homebrew. Trên Linux cài Mosquitto bằng trình quản lý gói và chạy lệnh tương đương (xem [troubleshooting.md](../troubleshooting.md)); trên Windows dùng WSL. Cài đặt lần đầu: [getting-started.md](../getting-started.md).

**Phần cứng:** xem [bom.md](../bom.md). Tối thiểu cho TH02–TH03: một ESP32 DevKit, LED + điện trở, nút nhấn, biến trở, một cảm biến nhiệt độ/độ ẩm, một thiết bị I2C. TH10 cần nhà kính hoàn chỉnh.

### Chạy hệ tham chiếu trên PC (dùng ở TH04–TH09)

```sh
mqtt_broker/tls/make-certs.sh && mqtt_broker/tls/ca-header.sh   # CA của nhóm + chứng chỉ máy chủ
mqtt_broker/setup.sh                                            # mật khẩu MQTT ngẫu nhiên
cd app && npm ci && node tools/user.js init && cd ..            # 3 tài khoản dashboard: xem / van-hanh / quan-tri

mqtt_broker/start.sh      # terminal 1: broker (TLS 8883; 1883 chỉ cho lab nhóm)
app/start.sh              # terminal 2: app, mở http://localhost:3000
app/sim.sh                # terminal 3: thiết bị mô phỏng sim-01 (hoặc nạp ESP32 thật)
```

Mật khẩu dashboard nằm trong `app/data/accounts-app.local`; mật khẩu broker trong `mqtt_broker/accounts.local`. Cả hai đã nằm trong `.gitignore`: **không** đưa lên repo, **không** nộp.

## Ma trận kỹ năng × 10 bài (skills matrix)

Khung gồm 46 kỹ năng gốc (A1…E8) và 1 kỹ năng Wi-Fi bổ sung (X1).

- **●** = bài có nhiệm vụ rèn và minh chứng kỹ năng này.
- **K** = kiểm chứng trong dự án nhà kính thật (TH10).
- **·** = chưa có nhiệm vụ kiểm riêng trong bài.

Ký hiệu chỉ mô tả kế hoạch, không phải mức năng lực hay điểm. Kỹ năng được kiểm theo phạm vi và minh chứng cụ thể của từng bài; 10 bài **không** bao phủ hết 46 kỹ năng (xem cột cuối).

| Mã | Kỹ năng | 01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 10 | Phạm vi / phần cần bổ sung |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A1 | Điều khiển chân vào/ra số (digital GPIO) | · | · | ● | · | · | · | · | · | · | · | |
| A2 | Đọc tín hiệu tương tự (ADC) | · | ● | · | · | · | · | · | · | · | · | |
| A3 | Xuất tín hiệu điều chế độ rộng xung (PWM) | · | · | ● | · | · | · | · | · | · | · | |
| A4 | Giao tiếp nối tiếp bất đồng bộ (UART) | · | · | · | · | · | · | · | · | · | · | Cần kiểm UART giữa hai thiết bị; in nhật ký ra PC chưa đủ |
| A5 | Giao tiếp bus hai dây (I2C) | · | ● | · | · | · | · | · | · | · | · | |
| A6 | Giao tiếp bus đồng bộ tốc độ cao (SPI) | · | · | · | · | · | · | · | · | · | · | Cần bài bổ sung SPI với thiết bị phù hợp |
| A7 | Dùng ngắt phần cứng (hardware interrupt) | · | · | ● | · | · | · | · | · | · | · | |
| A8 | Đếm thời gian không chặn (non-blocking timing) | · | ● | ● | · | · | · | · | · | · | · | |
| A9 | Hiểu nguồn xung nhịp hệ thống (system clock) | · | · | ● | · | · | · | · | · | · | · | |
| A10 | Dùng chế độ tiết kiệm điện (low-power / deep sleep) | · | · | · | · | · | · | · | · | ● | · | Xác nhận chu kỳ ngủ/thức; chưa đo dòng thì chưa kết luận tiết kiệm điện |
| A11 | Tránh chân cấm của ESP32 (strapping / restricted pins) | ● | · | · | · | · | · | · | · | · | · | |
| A12 | Tự đọc tài liệu linh kiện (datasheet) | ● | · | · | · | · | · | · | · | · | · | |
| B1 | Đọc sơ đồ nguyên lý (schematic) | ● | · | · | · | · | · | · | · | · | · | |
| B2 | Truy vết đường tín hiệu và nguồn (signal/power tracing) | ● | · | · | · | · | · | · | · | · | · | |
| B3 | Hiểu khối nguồn (power supply) | ● | · | · | · | · | · | · | · | · | · | |
| B4 | Giải thích vì sao GPIO không lái trực tiếp tải (load driver) | · | · | ● | · | · | · | · | · | · | · | |
| B5 | Hàn và lắp ráp mạch (soldering, assembly) | · | · | · | · | · | · | · | · | · | · | Cần quan sát hàn/lắp ráp và kiểm thông mạch trên phần cứng |
| C1 | Hiệu chuẩn cảm biến (calibration) | · | · | · | · | · | · | · | · | · | · | Cần phép thử với chuẩn tham chiếu; lọc dữ liệu không thay hiệu chuẩn |
| C2 | Lọc nhiễu tín hiệu (filtering) | · | ● | · | · | ● | · | · | · | · | · | |
| C3 | Đóng gói dữ liệu có ngữ cảnh (data with context) | · | ● | · | · | ● | · | · | · | · | · | |
| C4 | Phân biệt thiếu dữ liệu và giá trị không (`null` vs 0) | · | ● | · | · | ● | · | · | · | · | · | |
| C5 | Truyền bản tin theo cơ chế xuất bản/đăng ký (publish/subscribe) | · | · | · | ● | · | · | · | · | · | · | |
| C6 | Dùng chất lượng dịch vụ và bản tin di chúc (QoS, LWT) | · | · | · | · | · | · | · | · | ● | · | |
| C7 | Thiết kế hợp đồng chủ đề (topic contract) | · | · | · | ● | · | ● | · | · | · | · | |
| D0 | Thiết kế hệ thống chức năng và vẽ sơ đồ hệ (system design, UML) | ● | · | · | ● | ● | ● | ● | ● | ● | K | Rèn xuyên suốt; bộ 5 sơ đồ không tự bao phủ mọi yêu cầu kiến trúc mở rộng |
| D1 | Lập trình firmware đa nhiệm (FreeRTOS) | · | · | · | ● | · | · | · | · | · | · | |
| D2 | Điều khiển an toàn bằng máy trạng thái (state machine, fail-safe) | · | · | ● | ● | · | · | ● | · | · | K | Đã có trạng thái, dải trễ, xử lý lỗi; watchdog cần phép thử riêng |
| D3 | Vận hành máy chủ bằng container | · | · | · | ● | · | · | · | · | · | · | Broker trên PC/Raspberry Pi được chấp nhận; container, tên miền, vận hành máy chủ cần kiểm thêm |
| D4 | Tách ba loại tải trên máy chủ (ingest / query / control) | · | · | · | · | ● | · | · | · | · | · | |
| D5 | Lưu trữ dữ liệu chuỗi thời gian (time-series storage) | · | · | · | · | ● | · | · | · | · | · | Đã lưu và truy vấn; chính sách giữ dữ liệu/giảm mẫu (retention, downsampling) cần bổ sung |
| D6 | Xây dashboard và luật tự động (automation rule) | · | · | · | · | · | ● | ● | · | · | · | |
| D7 | Thiết kế API và điều khiển ngược (command path) | · | · | · | · | · | ● | ● | · | · | · | |
| D8 | Phân quyền và ghi nhật ký kiểm toán (RBAC, audit log) | · | · | · | · | · | ● | · | ● | · | · | |
| D9 | Bảo mật đường truyền và thiết bị (TLS, device accounts) | · | · | · | · | · | · | · | ● | · | K | |
| D10 | Xử lý mất kết nối (offline handling) | · | · | · | · | · | · | · | · | ● | K | |
| D11 | Cập nhật và khôi phục hệ thống (OTA, backup/restore) | · | · | · | · | · | · | · | · | ● | · | Đã sao lưu/khôi phục; cập nhật từ xa (OTA) cần kiểm thêm |
| D12 | Tích hợp và truy vết hệ nhiều tầng (end-to-end tracing) | · | · | · | · | · | ● | · | · | · | K | |
| D13 | Mô hình hóa mối đe dọa (threat modeling) | · | · | · | · | · | · | · | ● | · | K | |
| E1 | Thiết kế mạch in hoàn chỉnh cho node (PCB) | · | · | · | · | · | · | · | · | · | · | Nhánh tự chọn theo đề tài |
| E2 | Triển khai suy luận tại biên (edge inference) | · | · | · | · | · | · | · | · | · | · | Nhánh tự chọn theo đề tài |
| E3 | Tích hợp tác tử AI có người duyệt (human-in-the-loop AI agent) | · | · | · | · | · | · | · | · | · | · | Nhánh tự chọn theo đề tài |
| E4 | Kết nối diện rộng và quản lý năng lượng (LPWAN, energy) | · | · | · | · | · | · | · | · | · | · | Nhánh tự chọn theo đề tài |
| E5 | So sánh các nền tảng IoT (IoT platforms) | · | · | · | · | · | · | · | · | · | · | Nhánh tự chọn theo đề tài |
| E6 | Thiết kế sơ đồ nguyên lý trên phần mềm (schematic capture) | · | · | · | · | · | · | · | · | · | · | Nhánh tự chọn theo đề tài |
| E7 | Bố trí mạch in hai lớp (2-layer PCB layout) | · | · | · | · | · | · | · | · | · | · | Nhánh tự chọn theo đề tài |
| E8 | Xuất file sản xuất và đặt mạch (Gerber, fabrication) | · | · | · | · | · | · | · | · | · | · | Nhánh tự chọn theo đề tài |
| X1 | Cấu hình và quản lý Wi-Fi bằng nút nhấn (Wi-Fi provisioning) – bổ sung | · | · | ● | · | · | · | · | · | · | · | Kiểm mạng đúng/sai, khởi động lại, vào lại chế độ cấu hình |

## Cách nộp bài (submission)

Mỗi nhóm dùng **một repo Git cho cả học phần**, mỗi bài một thư mục. Nộp **liên kết tới thư mục của bài tại một commit cụ thể** qua hệ thống của lớp (hoặc kênh giảng viên thông báo).

```
iot-nhom-01/
├── README.md                 Giới thiệu nhóm, danh sách các bài
├── bai-01/
│   ├── README.md             Mục tiêu, kết quả, cách xem tài liệu
│   ├── CONTRIBUTIONS.md      Phân công và đóng góp từng người
│   └── docs/
│       ├── bang-chan.md      Bảng chân, tên đường tín hiệu, nguồn tham khảo
│       └── diagrams/         chuc-nang.png, trinh-tu-du-lieu.png, trinh-tu-dieu-khien.png, hoat-dong.png, trien-khai.png
└── bai-02/ … bai-10/
    ├── README.md             Môi trường, cấu hình, cách chạy, kết quả, phần chưa kiểm chứng
    ├── CONTRIBUTIONS.md
    ├── firmware/             Chương trình chạy trên ESP32
    ├── services/             Chương trình chạy trên PC hoặc Raspberry Pi
    ├── docs/                 Sơ đồ, bảng chân, giải thích thiết kế
    ├── tests/                Ca thử: đầu vào, kết quả mong đợi, kết quả thực tế
    └── data/                 Dữ liệu mẫu (CSV, log) để kiểm tra lại
```

- **README.md của bài** ghi: môi trường đã dùng (Wokwi / kit riêng / thiết bị mô phỏng / nhà kính), thiết bị và phần mềm, các bước chạy lại, kết quả đã kiểm tra, phần chưa hoàn thành hoặc chưa kiểm chứng, nguồn dữ liệu (cảm biến thật / dữ liệu thử).
- **CONTRIBUTIONS.md** ghi phần việc thực tế của từng thành viên, liên kết tới commit, pull request (PR) hoặc issue. Mỗi người dùng tài khoản Git của mình. Số commit không thay cho đánh giá kỹ năng.
- **Liên kết nộp:** chọn commit đã chốt, mở thư mục `bai-0N/` tại commit đó rồi sao chép địa chỉ, dạng `https://github.com/<ten-nhom>/<repo>/tree/<ma-commit>/bai-04`.
- **Minh chứng (evidence):** log, CSV, ảnh chụp, video ngắn, bảng ca thử. Video dài và dữ liệu lớn đặt ở kho lưu trữ ngoài (cloud storage), ghi liên kết trong README.
- **Không** đưa mật khẩu Wi-Fi, mật khẩu MQTT, khóa bí mật TLS (`*.key`) hay token vào repo. Nếu cần cấu hình, nộp tệp mẫu với giá trị để trống (như `firmware/src/secrets.example.h`, `app/.env.example`).
- Ngoài sản phẩm nhóm, mỗi bài có phần trả lời cá nhân: mỗi người tự trả lời các câu hỏi về phần mình làm. Kết quả nhóm không tự áp cho mọi thành viên.

## Gợi ý đánh giá (assessment idea)

Đánh giá cá nhân theo khung **I/R/M** cho từng kỹ năng có ● ở bài:

| Mức | Nghĩa |
|---|---|
| **I** (Introduced) | Giải thích được kỹ năng và kết quả |
| **R** (Reinforced) | Làm được theo hướng dẫn |
| **M** (Mastered) | Tự làm và tự gỡ lỗi (debug) |

Người đánh giá xem minh chứng trong repo và hỏi/demo từng người. Kết quả chỉ có giá trị trong phạm vi môi trường đã khai báo (mô phỏng, kit riêng, PC); bài rèn kỹ năng trên kit không tự thay cho kiểm chứng trên nhà kính thật ở TH10.

## Thuật ngữ thường gặp (glossary)

| Thuật ngữ | Hiểu trong bài thực hành |
|---|---|
| node | Thiết bị trong hệ IoT, ví dụ ESP32 `esp32-01` |
| broker | Máy chủ trung gian MQTT: nhận bản tin từ bên gửi, chuyển tới bên đăng ký topic |
| topic / payload | Chủ đề để định tuyến bản tin / nội dung bản tin |
| telemetry | Dữ liệu đo gửi từ thiết bị (nhiệt độ, độ ẩm, thời điểm, trạng thái) |
| `cmd_id` / ack | Mã lệnh / bản tin xác nhận (acknowledgment). Node báo `applied` chưa chứng minh tải vật lý đã chạy |
| pending / applied / rejected / timeout | Đang chờ / đã áp dụng / bị từ chối / quá hạn chờ (chưa biết kết quả) |
| state machine / fail-safe | Máy trạng thái / đưa hệ về trạng thái an toàn đã xác định khi có lỗi (không nhất thiết là tắt nguồn) |
| ISR | Hàm phục vụ ngắt (Interrupt Service Routine): chỉ ghi cờ/bộ đếm, xử lý dài để ngoài |
| QoS / retained / LWT | Mức bảo đảm chuyển bản tin / bản tin broker giữ lại / bản tin di chúc (Last Will) khi mất kết nối bất thường |
| TLS / ACL / RBAC | Bảo mật tầng truyền tải / danh sách quyền truy cập topic / phân quyền theo vai trò |
| `null` | Không có dữ liệu. `null` **không phải** số 0 |
| lease | Thời hạn của lệnh tự động: hết hạn mà không được gia hạn thì node tự tắt tải |

Mục lục ngắn (tiếng Anh) và bảng ánh xạ cũ: [docs/labs.md](../labs.md).
