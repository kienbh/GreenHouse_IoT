# TH01 · Đọc mạch và vẽ hệ thống theo mẫu

Tuần 1 · Nhóm chuẩn bị hồ sơ, từng người tự trả lời về chân nối và đường điều khiển · Môi trường: PC + tài liệu mạch (không cần cấp điện cho nhà kính).

[← Danh sách 10 bài](README.md) · [TH02 →](th02-doc-va-kiem-tra-cam-bien.md)

## Mục tiêu

- Đọc mạch điều khiển nhà kính **Farm House rev 1.0.1**: nhận diện vi điều khiển (MCU), module, cảm biến, LED và các mạch điều khiển động cơ.
- Lập bảng chân (pin map) có tên đường tín hiệu (net), số GPIO, linh kiện trung gian và đầu nối.
- Giải thích được đường đi của **một số đo** (cảm biến → màn hình) và **một lệnh** (giao diện → cơ cấu chấp hành), có đường xác nhận.
- Làm 5 sơ đồ UML theo mẫu, đổi theo cấu hình của nhóm.

## Kỹ năng

| Mã | Kỹ năng | Kiểm thế nào | Minh chứng |
|---|---|---|---|
| D0 | Vẽ sơ đồ chức năng theo mẫu | Làm theo mẫu UML, đổi cấu hình nhóm, giải thích nhiệm vụ của cảm biến, node, broker, dịch vụ, cơ sở dữ liệu (DB) và giao diện | 5 ảnh PNG theo mẫu (mức làm có hướng dẫn) |
| D0 | Vẽ luồng dữ liệu và luồng lệnh | Theo được một số đo lên màn hình và một lệnh xuống cơ cấu, có đường xác nhận | Hai luồng có mũi tên, chiều truyền, nội dung trao đổi |
| B1 | Đọc sơ đồ nguyên lý (schematic) | Nhận diện đúng MCU, module, cảm biến, mạch điều khiển công suất | Phiếu trả lời có ký hiệu linh kiện |
| B2, B3 | Truy vết tín hiệu và nguồn | Theo được DATA_RH, SDA/SCL, MOTOR1; phân biệt nguồn tải với nguồn/tín hiệu điều khiển | Bảng chân và đường truy vết |
| A11, A12 | Đối chiếu chân và tài liệu linh kiện (datasheet) | Ghi đúng bo của nhóm; tra chức năng chân, mức điện áp, hạn chế lúc khởi động (strapping pin) | Pin map có nguồn tham khảo; nêu ít nhất một điểm cần kiểm |

## Chuẩn bị

**Tài liệu trong repo**

- Bảng chân và khác biệt bo/firmware: [docs/wiring.md](../wiring.md) (đọc mục *Board vs firmware differences* trước).
- Mô tả khối nguồn, các phần của bo: [hardware/electronics/README.md](../../hardware/electronics/README.md).
- Hình tổng quan chân ESP32: [docs/img/wiring-overview.png](../img/wiring-overview.png).
- Bảng chân rút gọn của ví dụ gốc: [vidu3/sodo.md](../../vidu3/sodo.md), [firmware/sodo.md](../../firmware/sodo.md).
- 5 sơ đồ UML mẫu (PlantUML): [docs/uml/](../uml/).
- Nếu lớp có bản sơ đồ nguyên lý gốc của bo: dùng trang tổng (root), trang phần Uno và trang phần ESP32. Bản gốc **không** nằm trong repo (xem [THIRD_PARTY.md](../../THIRD_PARTY.md)).

**Phần mềm:** PlantUML (`brew install plantuml` hoặc gói tương đương) hoặc công cụ vẽ quen thuộc (draw.io, Visio…).

**Tùy chọn:** một nhà kính đã nạp [vidu3/](../../vidu3/) để quan sát trực tiếp một số đo và một lệnh qua trang web của ESP32.

## Kiến thức cần nắm

- **Net và chân:** tên như `DATA_RH`, `LED_R` là tên đường tín hiệu trên bản vẽ, không phải tên chân ESP32. Tra theo net, không đoán theo vị trí dây hay vị trí chân trên header (ví dụ vị trí header `J2_12` khác GPIO12).
- **Ký hiệu linh kiện:** `U` thường là IC/module, `Q` transistor, `R` điện trở, `J` đầu nối, `D` diode/LED.
- **GPIO không lái trực tiếp tải:** GPIO chỉ tạo tín hiệu điều khiển. LED báo đi qua transistor, động cơ đi qua IC cầu H (H-bridge) A4950, dải LED qua MOSFET. Nguồn công suất (`VDC`) khác nguồn logic (`+5V`, `+3V3`).
- **Chân cần cẩn thận trên ESP32:** chân strapping (GPIO0, 2, 12, 15) ảnh hưởng chế độ khởi động; GPIO34–39 chỉ là đầu vào, không có điện trở kéo lên nội.
- **Năm loại sơ đồ:** chức năng (Use Case) – actor nằm ngoài ranh giới hệ, đường nối không phải luồng dữ liệu; trình tự (Sequence) cho luồng dữ liệu và luồng lệnh; hoạt động (Activity); triển khai (Deployment) – phần mềm nào chạy trên máy nào. Broker chỉ **chuyển** bản tin; dịch vụ (service) mới **xử lý và lưu**.

## Các bước thực hiện

1. **Tìm các khối chính.** Mở [hardware/electronics/README.md](../../hardware/electronics/README.md) (sơ đồ khối, cây nguồn) và [docs/wiring.md](../wiring.md). Xác định hai họ vi điều khiển trên bo, module ESP32 (ký hiệu `U1`), cảm biến nhiệt độ/độ ẩm phía ESP32, LED đỏ/xanh, hai mạch động cơ, bus I2C.
2. **Lập bảng chân.** Tạo `bai-01/docs/bang-chan.md` theo mẫu:

   | Net | GPIO | Linh kiện trung gian | Đầu nối / tải | Nguồn tải | Nguồn tham khảo |
   |---|---|---|---|---|---|
   | DATA_RH | … | … | DHT11 (J1) | +5V | wiring.md, mục Inputs |
   | LED_R | … | … | LED đỏ | +5V | … |
   | MOTOR1_IN1 / IN2 | … / … | … | J9 (máy bơm) | VDC | … |

   Điền đủ: `DATA_RH`, `SDA`, `SCL`, `LED_R`, `LED_G`, `MOTOR1_IN1/IN2`, `MOTOR2_IN1/IN2`, `ARRAY_LED3/4`, `BUZZ`, `ADC_IN`, `FUNC_BUT`.
3. **Truy vết hai đường công suất.** Viết lại bằng chữ một nhánh LED (GPIO → điện trở → transistor → LED → nguồn) và một nhánh động cơ (hai GPIO → IC cầu H → đầu nối; nguồn `VDC` vào chân công suất). Giải thích vì sao không nối tải trực tiếp vào GPIO.
4. **Đối chiếu với firmware.** So bảng chân của nhóm với [firmware/src/config.h](../../firmware/src/config.h). Ghi lại các chỗ khác (ví dụ chân IN1 của máy bơm và nút nhấn khác giữa bo rev 1.0.1 và firmware bài lab, xem [wiring.md](../wiring.md#board-vs-firmware-differences-read-first)). Với mỗi chân dự định dùng, tra datasheet ESP32: mức điện áp, có phải chân strapping hay chỉ-vào không. `DATA_RH` được kéo lên +5V: ghi đây là điểm cần kiểm mức logic trước khi nối thiết bị thật.
5. **Đọc 5 sơ đồ mẫu.** Xuất ảnh:
   ```sh
   plantuml -tpng docs/uml/*.puml    # tạo 01-chuc-nang.png … 05-trien-khai.png cạnh tệp .puml
   ```
   Đọc lần lượt: `01-chuc-nang` (Use Case), `02-luong-so-do` (Sequence dữ liệu), `03-luong-lenh` (Sequence lệnh), `04-hoat-dong` (Activity), `05-trien-khai` (Deployment). Lưu ý: bộ sơ đồ trong repo vẽ hệ **đã hoàn thiện** (có ack, TLS, vai người dùng, bộ đệm…). Ở TH01 chỉ giữ phần nhóm hiểu và dự kiến làm; đánh dấu rõ phần "dự kiến".
6. **Sửa theo nhóm.** Đổi tên nhóm (ví dụ `nhom01` → mã nhóm), tên thiết bị (`esp32-01` → mã node của nhóm), chọn máy chạy broker (PC hoặc Raspberry Pi). Tên nhóm/node/máy phải **nhất quán trên cả 5 hình**. Xuất 5 PNG, kiểm chữ và mũi tên đọc rõ.
7. **Vẽ hai luồng.** Trên sơ đồ trình tự, theo **một số đo**: DHT11 → (Uno đọc, gửi qua I2C) → ESP32 → broker → dịch vụ → DB → giao diện. Theo **một lệnh**: giao diện → dịch vụ (kiểm quyền) → broker → ESP32 → GPIO → mạch công suất → tải, và đường **ack** quay lại. Ghi nội dung trao đổi ở mỗi mũi tên.
8. **(Tùy chọn) Quan sát trên bo thật.** Nạp [vidu3/](../../vidu3/) (`cd vidu3 && pio run -t upload`), kết nối Wi-Fi do ESP32 phát (tên và mật khẩu trong `vidu3/src/config.h`), mở `http://192.168.4.1/`: xem nhiệt độ/độ ẩm và bật/tắt LED. Đối chiếu với luồng ở bước 7. Phần MQTT/dịch vụ là phần mềm **sẽ xây** ở các bài sau, không kết luận đã có chỉ từ sơ đồ mạch.
9. **Hoàn thiện hồ sơ.** Nhóm trưởng tập hợp sơ đồ, bảng chân, phân công vào `bai-01/`. Mỗi thành viên tự trả lời các câu hỏi bên dưới.

## Kiểm tra / minh chứng

- [ ] 5 ảnh PNG đọc rõ, thống nhất tên nhóm, thiết bị, máy chạy broker.
- [ ] Bảng chân có tên net, GPIO, linh kiện trung gian, đầu nối, nguồn tải và nguồn tham khảo.
- [ ] Hai luồng (số đo, lệnh + ack) có mũi tên, chiều và nội dung.
- [ ] Danh sách chỗ khác nhau giữa bo của nhóm và firmware, ít nhất một điểm cần kiểm trước khi cấp điện.
- [ ] Nêu được kit riêng/Wokwi khác nhà kính chung ở đâu.

**Câu hỏi trả lời cá nhân** (ghi trang/mục tài liệu đã tra):

1. Hai họ vi điều khiển trên bo là gì? Module ESP32 có ký hiệu gì?
2. Cảm biến nhiệt độ/độ ẩm phía ESP32 tên gì, dùng kiểu giao tiếp nào? (Gợi ý: không phải I2C.)
3. `DATA_RH`, `SDA`, `SCL` nối GPIO nào?
4. `MOTOR1_IN1`, `MOTOR1_IN2` nối GPIO nào, qua IC nào, ra đầu nối nào? Vì sao không nối tải trực tiếp vào GPIO?
5. `LED_R`, `LED_G` nối GPIO nào? LED được điều khiển trực tiếp từ GPIO hay qua linh kiện nào? Truy vết một nhánh.
6. MOTOR2 đi qua IC nào, ra đầu nối nào? Làm sao để không nhầm với MOTOR1 (gợi ý: truy theo net và IC, không chỉ nhìn nhãn in trên đầu nối)?
7. Phân biệt LED báo đỏ/xanh với hai nhánh `ARRAY_LED`. `ARRAY_LED3/4` nối GPIO nào, nguồn tải là gì?
8. Số đo DHT11 được đọc ở đâu trong firmware hiện tại (ESP32 trực tiếp hay qua Uno)? Nếu điều khiển MOTOR1 qua MQTT, lệnh phải tới hai GPIO nào, qua mạch nào?
9. Em trực tiếp làm phần nào? Điều em giải thích được và phần còn cần hỗ trợ?

## Sản phẩm nộp

Thư mục `bai-01/` trong repo nhóm (xem [cách nộp](README.md#cách-nộp-bài-submission)):

- `docs/diagrams/*.png` – 5 ảnh sơ đồ (không bắt buộc nộp tệp nguồn vẽ).
- `docs/bang-chan.md` – bảng chân có nguồn tham khảo.
- `README.md` – môi trường, cấu hình nhóm, phần đã kiểm/chưa kiểm.
- `CONTRIBUTIONS.md` – phân công và đóng góp.
- Câu trả lời cá nhân của từng thành viên.

## Câu hỏi mở rộng

- Bo có cảm biến DHT11 ở cả phía ESP32 (`J1`) và phía Uno (`J19`). Ưu/nhược điểm của việc để Uno đọc DHT11 rồi gửi qua I2C so với ESP32 đọc trực tiếp?
- Nếu muốn dùng thêm cảm biến mưa, servo hoặc RS485 (có trên bo, chưa dùng trong bài), cần sửa sơ đồ nào trong 5 sơ đồ?
- Đọc mục "Open question" về khối nguồn 5 V trong [hardware/electronics/README.md](../../hardware/electronics/README.md). Em sẽ đo kiểm thế nào trước khi cắm module?

## Lỗi thường gặp

- Nhầm vị trí chân trên header (`J2_12`) với số GPIO (GPIO12).
- Lấy chân từ Wokwi hoặc kit tự chọn để trả lời câu hỏi về nhà kính. Câu hỏi về nhà kính phải lấy từ tài liệu của đúng bo.
- Vẽ broker như nơi lưu và xử lý dữ liệu. Broker chỉ chuyển bản tin.
- Vẽ đường nối trong sơ đồ Use Case như luồng dữ liệu.
- Tên nhóm/node khác nhau giữa các hình; quên đổi `esp32-01`/`nhom01` của mẫu.
- Coi ack là bằng chứng động cơ đã chạy. Ack chỉ nói firmware đã ghi đầu ra.
- Chép bảng chân của firmware mà không kiểm bo thật: bo rev 1.0.1 và firmware bài lab khác nhau ở chân máy bơm và nút nhấn.
