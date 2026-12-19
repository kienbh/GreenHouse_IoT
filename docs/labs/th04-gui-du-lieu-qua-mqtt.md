# TH04 · Gửi dữ liệu qua MQTT

Tuần 4 · Dựng broker và nhận số đo từ ESP32 · Môi trường: ESP32 riêng (hoặc mô phỏng ESP32 có kết nối tới broker của nhóm) + broker trên PC/Raspberry Pi. Chưa cần nhà kính.

[← TH03](th03-dieu-khien-thiet-bi-an-toan.md) · [Danh sách 10 bài](README.md) · [TH05 →](th05-luu-va-phan-tich-du-lieu.md)

## Mục tiêu

- Dựng lại được broker MQTT từ cấu hình trong repo; máy khác nhận được bản tin đúng topic.
- Thống nhất **hợp đồng topic/payload (topic contract)**: tên thiết bị, mã bản ghi, thời gian, số đo, trạng thái hợp lệ.
- Tách firmware thành các tác vụ FreeRTOS (task) lấy mẫu – gửi MQTT – điều khiển, trao đổi qua hàng đợi (queue) có giới hạn.
- Chứng minh lỗi mạng/broker **không chặn** vòng điều khiển an toàn của TH03.

## Kỹ năng

| Mã | Kỹ năng | Kiểm thế nào | Minh chứng |
|---|---|---|---|
| D0 | Thiết kế nơi triển khai và giao tiếp | Vẽ node, broker, dịch vụ chạy trên ESP32/PC/RPi/VPS; thống nhất topic/payload | Sơ đồ triển khai, hợp đồng dữ liệu bản đầu |
| D3 | Dựng broker | Dựng lại broker từ cấu hình repo trên PC, RPi hoặc VPS | Cấu hình broker, hướng dẫn chạy lại |
| C5, C7 | MQTT và thiết kế topic | Máy khác nhận telemetry đúng topic, cấu trúc thống nhất | Mẫu payload, log publisher/subscriber |
| D1 | FreeRTOS task và queue | Tách lấy mẫu, gửi MQTT, điều khiển; trao đổi qua queue có giới hạn | Sơ đồ task/queue, firmware |
| D2 | Thử queue đầy và mạng chậm | Cố tình làm bên gửi chậm; đếm bản ghi bỏ/giữ; vòng điều khiển không bị chặn | Log thí nghiệm, chính sách khi queue đầy |

## Chuẩn bị

**Phần mềm:** Mosquitto 2.x (`mosquitto`, `mosquitto_sub`, `mosquitto_pub`), PlatformIO, Node.js 22 (để chạy thiết bị mô phỏng). Tùy chọn: Python 3 + `paho-mqtt`, MQTT Explorer, Docker.

**Phần cứng:** ESP32 DevKit (+ cảm biến của TH02, LED/nút của TH03). Máy chạy broker và ESP32 cùng mạng Wi-Fi.

**Trong repo:**

- [mqtt_broker/](../../mqtt_broker/) – `mosquitto.conf` (8883 TLS có tài khoản; 1883 không mã hóa chỉ cho nhánh `vju/iot/#`), `setup.sh` (tạo tài khoản), `start.sh`, `sub.sh`, `pub.sh`.
- [firmware/](../../firmware/) – ESP32 làm MQTT client: topic `vju/nhakinh/<thiết-bị>/{status,telemetry,event,cmd,ack}`, Last Will `offline`, thử lại kết nối mỗi 5 s (`MQTT_RETRY_MS`), telemetry có `boot`, `seq`, `up_ms` (hàm `telemetryJson()` trong `firmware/src/main.cpp`).
- [lab_nhom/](../../lab_nhom/README.md) – phiên bản tối giản để khởi động: ESP32 + AHT20 gửi JSON lên `vju/iot/nhomXX` cổng 1883, dashboard lớp hiển thị trực tiếp, code mẫu Arduino.
- `app/sim.sh` – thiết bị mô phỏng `sim-01` gửi đúng định dạng của firmware, dùng để kiểm bên nhận khi chưa có ESP32.
- Sơ đồ triển khai mẫu: [docs/uml/05-trien-khai.puml](../uml/05-trien-khai.puml). Bảng topic: [docs/architecture.md](../architecture.md).

## Kiến thức cần nắm

- **Publish/subscribe:** bên gửi (publisher) gửi vào topic; broker chuyển cho mọi bên đã đăng ký (subscriber) topic khớp. Broker chỉ chuyển, không lưu lịch sử (trừ bản tin retained).
- **Topic** dùng để định tuyến (ví dụ `farm/nhom01/node01/telemetry`), **payload** là nội dung. Ký tự đại diện: `+` một cấp, `#` nhiều cấp.
- **Payload tốt** có: định danh thiết bị, mã lần khởi động (`boot`), số thứ tự bản ghi (`seq`), thời gian (`up_ms` là thời gian từ lúc khởi động, **không** phải giờ lịch), số đo kèm đơn vị trong tên trường, cờ hợp lệ; thiếu giá trị là `null`.
- **FreeRTOS:** mỗi task có vòng riêng và độ ưu tiên; queue chứa số phần tử cố định. Khi queue đầy phải chọn: chờ (có giới hạn), bỏ bản mới, hay bỏ bản cũ nhất. Thư viện MQTT (PubSubClient) không an toàn đa luồng: chỉ một task được gọi nó.
- **Giới hạn của hệ tham chiếu:** firmware trong repo chạy MQTT trong `loop()` chung với máy trạng thái, nên lúc bắt tay TLS (~0,7 s) và lúc thử kết nối lại, vòng điều khiển bị chậm tương ứng (xem [BAI6-10.md § Bài 10](../BAI6-10.md#bài-10--hoàn-thiện-và-bảo-vệ)). Tách task trong bài này chính là cách khắc phục.

## Các bước thực hiện

1. **Dựng broker và thử bằng dòng lệnh.** `mosquitto.conf` mở cả cổng 8883 (TLS) nên phải có chứng chỉ trước khi chạy broker:
   ```sh
   mqtt_broker/tls/make-certs.sh && mqtt_broker/tls/ca-header.sh   # CA + chứng chỉ máy chủ theo IP hiện tại
   mqtt_broker/setup.sh                                            # tài khoản, mật khẩu ngẫu nhiên
   mqtt_broker/start.sh                                            # in IP của PC; Ctrl+C để dừng
   ```
   (Script viết cho macOS + zsh; trên Linux chạy `mosquitto -c mosquitto.conf` trong thư mục `mqtt_broker/` và xem [troubleshooting.md](../troubleshooting.md).) Thử nhanh nhất bằng cổng 1883 của lab nhóm (không tài khoản, chỉ nhánh `vju/iot/#`):
   ```sh
   mosquitto_sub -h <IP-broker> -p 1883 -t 'vju/iot/#' -v  # terminal khác hoặc máy khác
   mosquitto_pub -h <IP-broker> -p 1883 -t vju/iot/nhom01 -m '{"nhom":"nhom01","temp":26.4,"hum":61}'
   ```
   Cổng 8883 cần tài khoản và CA: xem bằng `mqtt_broker/sub.sh` (chi tiết ở TH08). Ghi địa chỉ, cổng, tài khoản thử (không ghi mật khẩu vào repo). Tùy chọn: chạy broker trong container (`eclipse-mosquitto`) với cùng tệp cấu hình.
2. **Thống nhất hợp đồng topic/payload.** Viết `bai-04/docs/hop-dong-du-lieu.md`. Ví dụ của bài và trường tương ứng trong firmware tham chiếu:

   | Trường (ví dụ của bài) | Trường trong `firmware/` | Ý nghĩa |
   |---|---|---|
   | `device_id` | `dev` | tên thiết bị, trùng với cấp topic |
   | `boot_id` | `boot` | mã lần khởi động (tăng mỗi lần reset, lưu trong `Preferences`) |
   | `seq` | `seq` | số thứ tự bản ghi; cặp (`boot`, `seq`) là duy nhất |
   | `uptime_ms` | `up_ms` | ms từ lúc khởi động |
   | `temperature_c`, `humidity_pct` | `t`, `h` | số đo; lỗi thì `null` |
   | `valid` | `valid`, `code` | cờ hợp lệ, mã lỗi cảm biến |

   ```json
   {"device_id":"node01","boot_id":3,"seq":41,"uptime_ms":82011,"temperature_c":27.4,"humidity_pct":61,"valid":true}
   ```
   Đây là ví dụ minh họa; minh chứng nộp phải là bản tin thật đã nhận.
3. **Kiểm bên nhận trước khi ghép ESP32.** Chạy thiết bị mô phỏng và xem bản tin (cần broker 8883 và `app/.env` do `setup.sh` tạo):
   ```sh
   app/sim.sh                                   # gửi vju/nhakinh/sim-01/... mỗi 5 s
   mqtt_broker/sub.sh 'vju/nhakinh/sim-01/#'    # tài khoản chỉ đọc viewer
   ```
4. **ESP32 gửi telemetry.** Bắt đầu từ code mẫu của [lab_nhom](../../lab_nhom/README.md) (1883) hoặc từ `firmware/` (8883 TLS). Kết nối với Client ID riêng và Last Will `offline` (retained) vào topic `status`; gửi `online` khi nối xong.
5. **Tách task FreeRTOS.** Ba task: `taskSample` (đọc cảm biến theo chu kỳ, `xQueueSend` vào queue 10 phần tử, timeout 0), `taskMqtt` (duy nhất gọi thư viện MQTT: kết nối lại, `xQueueReceive`, publish), `taskControl` (máy trạng thái TH03, đọc nút dừng, **không bao giờ** chờ queue hay mạng). Khung gợi ý:
   ```cpp
   QueueHandle_t q = xQueueCreate(10, sizeof(Sample));
   void taskSample(void*) { for (;;) { Sample s = readSensor(); if (xQueueSend(q, &s, 0) != pdTRUE) { Sample old; xQueueReceive(q, &old, 0); dropped++; xQueueSend(q, &s, 0); } vTaskDelay(pdMS_TO_TICKS(2000)); } }
   void taskMqtt(void*)   { for (;;) { ensureConnected(); Sample s; if (xQueueReceive(q, &s, pdMS_TO_TICKS(100)) == pdTRUE) publish(s); mqtt.loop(); } }
   void taskControl(void*){ for (;;) { updateState(); heartbeat++; vTaskDelay(pdMS_TO_TICKS(10)); } }
   ```
   (Ở đây chính sách khi đầy là **bỏ bản cũ nhất**; nhóm có thể chọn khác nhưng phải ghi rõ.) Vẽ sơ đồ task/queue: tên task, chu kỳ, độ ưu tiên, core, kích thước queue, timeout của từng lời gọi chờ.
6. **Nhận liên tục ít nhất 10 phút.** Ghi log bên nhận (`mosquitto_sub -v | tee log/nhan.txt` hoặc script Python có giờ nhận), đối chiếu `seq` liên tục.
7. **Thí nghiệm mạng chậm và mất broker.**
   - Làm bên gửi chậm (thêm `vTaskDelay` trong `taskMqtt` lâu hơn chu kỳ lấy mẫu): ghi độ đầy queue, số bản bỏ/giữ.
   - Dừng broker (Ctrl+C ở `start.sh`) 30–60 s rồi chạy lại: ghi thời điểm ngắt, thời điểm kết nối lại, bản ghi mất.
   - Trong lúc mất broker, nhấn nút dừng/chạy: `taskControl` vẫn phản hồi? Ghi `heartbeat` hoặc chu kỳ vòng điều khiển trước, trong, sau sự cố.

## Kiểm tra / minh chứng

- [ ] Cấu hình broker và các lệnh chạy lại được trên máy khác.
- [ ] Bảng topic và mẫu payload; log publisher và subscriber cùng `seq`.
- [ ] Sơ đồ triển khai (máy nào chạy gì) và sơ đồ task/queue (trong ESP32) – hai sơ đồ khác nhau.
- [ ] Log 10 phút nhận liên tục.
- [ ] Log thí nghiệm bên gửi chậm và mất broker: số bản bỏ/giữ, thời điểm nối lại, bằng chứng vòng điều khiển không bị chặn.

**Câu hỏi trả lời cá nhân**

1. Topic thử nghiệm, payload, lệnh/cách gửi–nhận nhóm đã dùng (kèm log nhận, không chỉ ghi "kết nối được").
2. Dán một payload đã gửi/nhận, giải thích các trường, ghi nguồn: cảm biến thật, mô phỏng hay dữ liệu thử.
3. Thời điểm ngắt broker, bằng chứng vòng an toàn vẫn chạy, kết quả phục hồi.
4. Sơ đồ task/queue và log queue đầy. Chính sách khi đầy là gì, hệ quả ra sao?
5. Em trực tiếp làm phần nào?

## Sản phẩm nộp

`bai-04/`: `firmware/` (FreeRTOS + MQTT), `services/` hoặc `broker/` (cấu hình broker, script nhận), `docs/` (sơ đồ triển khai, sơ đồ task/queue, hợp đồng dữ liệu), `tests/` (log 10 phút, log thí nghiệm), `README.md`, `CONTRIBUTIONS.md`. Không nộp tệp `passwd`, `accounts.local`, `secrets.h`.

## Câu hỏi mở rộng

- PubSubClient chỉ gửi QoS 0. Nếu cần QoS 1 cho telemetry, em đổi gì và được gì?
- Nên đặt queue chứa bản ghi đã đóng gói JSON hay struct số đo? So sánh bộ nhớ và thời gian.
- Ghim `taskMqtt` và `taskControl` vào hai core khác nhau có lợi gì? Thử đo.
- Broker trên VPS có địa chỉ công khai cần thêm những gì so với broker trong mạng LAN?

## Lỗi thường gặp

- Hai thiết bị dùng cùng Client ID, broker ngắt luân phiên từng bên.
- Gọi `mqtt.publish()` từ nhiều task cùng lúc; lỗi ngẫu nhiên khó lặp lại.
- `xQueueSend(q, &s, portMAX_DELAY)` trong task lấy mẫu hoặc điều khiển: mất mạng là treo cả hệ.
- ESP32 và broker khác mạng Wi-Fi, hoặc mạng bật cách ly máy khách (client isolation); tường lửa chặn cổng.
- IP của PC đổi (DHCP) giữa các buổi; firmware vẫn trỏ IP cũ. Với TLS còn phải cấp lại chứng chỉ (xem [troubleshooting.md](../troubleshooting.md)).
- Dùng `uptime` làm giờ lịch; so sánh `seq` giữa hai lần khởi động khác nhau mà không xét `boot`.
- Gửi nhầm cổng: thiết bị lab nhóm dùng 1883, nhà kính dùng 8883 TLS.
