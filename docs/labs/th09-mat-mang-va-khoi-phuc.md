# TH09 · Xử lý mất mạng và khôi phục

Tuần 9 · Đệm dữ liệu, gửi bù và thử khôi phục dịch vụ · Môi trường: PC hoặc kit cho bộ đệm/gửi bù/khôi phục; ESP32 riêng (node chỉ đo) cho ngủ sâu.

[← TH08](th08-phan-quyen-va-bao-ve-ket-noi.md) · [Danh sách 10 bài](README.md) · [TH10 →](th10-hoan-thien-va-bao-ve.md)

## Mục tiêu

- Thêm bộ đệm (buffer) hữu hạn và gửi bù (replay) khi mất kết nối; đếm mất/trùng bằng **mã bản ghi** (`boot`, `seq`), không bằng số dòng log.
- Phân biệt và quan sát QoS, retained, LWT; so sánh mất mạng bất thường với ngắt có chủ đích.
- Làm ít nhất ba chu kỳ thức – đo – gửi – ngủ sâu (deep sleep) – đánh thức (wake-up) trên node chỉ đo.
- Sao lưu (backup) cơ sở dữ liệu và **thử khôi phục (restore)** vào môi trường riêng, đối chiếu bằng truy vấn.
- Lập luận node nào được ngủ, node nào phải luôn thức.

## Kỹ năng

| Mã | Kỹ năng | Kiểm thế nào | Minh chứng |
|---|---|---|---|
| D10 | Đệm và gửi bù | Đếm mất/trùng sau ngắt mạng; nêu dung lượng và chính sách tràn | Log, bảng đối chiếu `seq` |
| C6 | Trạng thái kết nối MQTT | Thử mất kết nối bất thường và ngắt có chủ đích; giải thích QoS/LWT/retained | Log trạng thái và bản tin; không suy ra mọi kiểu ngắt đều phát LWT |
| A10 | Ngủ sâu và đánh thức | Trên node chỉ đo, ít nhất ba vòng thức–đo–gửi–ngủ; ghi nguyên nhân đánh thức, dữ liệu còn/mất | Firmware node thử, log ba chu kỳ |
| D11 | Sao lưu và khôi phục | Restore vào môi trường thử, chạy truy vấn đối chiếu | Log khôi phục, kết quả kiểm dữ liệu |
| D0 | Phân vai thiết bị | Giải thích node nào được ngủ, node nào phải luôn giám sát/điều khiển | Sơ đồ node/thành phần, lập luận |

## Chuẩn bị

Hệ của TH06–TH08 (broker TLS, app, `sim-01` hoặc `esp32-01`). Một ESP32 **riêng** cho ngủ sâu (không dùng ESP32 đang giữ máy bơm).

**Trong repo:**

- Bộ đệm phía node: mảng vòng `BUF_N = 30` bản ghi `{seq, up_ms, t, h, code}`, đầy thì bỏ bản cũ nhất và tăng `drop`; nối lại gửi bù tối đa 5 bản/vòng `loop` với `"replay":1` – [firmware/src/main.cpp](../../firmware/src/main.cpp) (`bufPush`, mục "Bài 9"), [firmware/src/config.h](../../firmware/src/config.h). Thiết bị mô phỏng làm tương tự: [app/tools/sim_esp32.js](../../app/tools/sim_esp32.js).
- Giả lập mất mạng bằng lệnh (quyền admin): `{"outage":20,"mode":"wifi"}` (ngắt đột ngột, không gửi DISCONNECT) hoặc `"mode":"clean"` (tự gửi `offline` rồi ngắt có chủ đích).
- Công cụ (trong `app/`): [tools/outage-test.js](../../app/tools/outage-test.js) (chạy thí nghiệm, ghi kết quả), [tools/seq-report.js](../../app/tools/seq-report.js) (đối chiếu theo `(boot, seq)` trong `mqtt_messages`), [tools/backup.js](../../app/tools/backup.js) (sao lưu trực tuyến + thử khôi phục).
- Node ngủ sâu: [firmware_sleep/](../../firmware_sleep/) – node `sleep-01` chỉ đo (nhiệt độ bên trong chip, **không** phải nhiệt độ môi trường), ngủ 20 s, đánh thức bằng timer hoặc nút BOOT (GPIO0), `seq`/`boot` trong RTC memory, biến RAM để đối chứng; giữ chân máy bơm ở mức tắt khi ngủ phòng khi nạp nhầm.
- Kết quả mẫu: [docs/ket-qua/](../ket-qua/) (`bai9-*`), báo cáo [BAI6-10.md § Bài 9](../BAI6-10.md#bài-9--mất-mạng-và-khôi-phục).

## Kiến thức cần nắm

- **Bộ đệm hữu hạn không thể bảo đảm không mất dữ liệu vô thời hạn.** Với 30 bản ghi và chu kỳ 2 s, bộ đệm chịu được khoảng 60 s; lâu hơn thì chắc chắn mất (theo chính sách: bỏ bản cũ nhất). Bộ đệm trong RAM mất khi mất điện.
- **Đếm đúng:** phát sinh = theo dải `seq` trong cửa sổ; nhận duy nhất = số cặp (`boot`, `seq`) khác nhau; mất = phát sinh − nhận duy nhất; trùng = nhận − nhận duy nhất; gửi bù = bản có `replay:1`.
- **QoS:** PubSubClient gửi telemetry QoS 0 nên gói đang bay khi TCP đứt có thể mất. App đăng ký và gửi lệnh QoS 1. QoS không chứng minh tải đã làm lệnh.
- **Retained:** broker giữ bản tin `status` gần nhất cho người đăng ký sau; đó **không** phải giá trị vừa đo.
- **LWT:** broker phát `offline` khi phát hiện mất kết nối **bất thường** (sau khoảng 1,5 × keepalive; keepalive 15 s → ~22,5 s) hoặc khi phiên mới thay phiên cũ. Ngắt có chủ đích (DISCONNECT) **không** phát LWT.
- **Ngủ sâu:** RAM thường mất sau mỗi lần ngủ; `RTC_DATA_ATTR` còn sau ngủ sâu nhưng mất khi mất điện/reset cứng. Node đang giữ an toàn cơ cấu (máy bơm, khóa) **không được** ngủ. Chưa đo dòng thì không kết luận tiết kiệm điện.
- **Sao lưu chưa đủ:** phải khôi phục và kiểm tra. SQLite đang ghi (WAL) cần API backup trực tuyến, không chép tệp thô.

## Các bước thực hiện

1. **Chọn bộ đệm và chính sách.** Ghi dung lượng (bản ghi/byte), vị trí lưu (RAM/flash), chính sách khi đầy, tốc độ gửi bù. Hệ tham chiếu: 30 bản, RAM, bỏ bản cũ nhất, 5 bản/vòng. Nhóm tự làm thì chọn và giải thích.
2. **Chu kỳ 2 s cho thí nghiệm.** `outage-test.js` tự đặt chu kỳ (tham số thứ tư, mặc định 2 s) và trả về 5 s khi xong. Làm tay thì gửi `{"period":2}` bằng tài khoản admin qua `POST /api/cmd/<thiết-bị>`.
3. **Mất mạng 20 s (bất thường), rồi lâu hơn sức chứa bộ đệm, rồi ngắt có chủ đích** (trong `app/`, app và broker đang chạy):
   ```sh
   cd app
   node tools/outage-test.js sim-01 20 wifi       # hoặc esp32-01
   node tools/outage-test.js sim-01 90 wifi       # vượt sức chứa ~60 s
   node tools/outage-test.js sim-01 20 clean      # ngắt có chủ đích
   ```
   Mỗi lần ghi kết quả vào `docs/ket-qua/bai9-<thiết-bị>-<chế-độ>-<giây>s-<thời-điểm>.md`. Có thể làm tay: tắt Wi-Fi phát cho ESP32, hoặc dừng broker, và ghi thời điểm.
4. **Đối chiếu theo mã bản ghi** cho một cửa sổ thời gian bất kỳ:
   ```sh
   node tools/seq-report.js sim-01 2026-01-01T08:00:00Z 2026-01-01T08:10:00Z
   ```
   Điền bảng: thời gian mất mạng, phát sinh, nhận duy nhất, mất (và dải `seq` mất), trùng, gửi bù, thời điểm `offline`/`online` xuất hiện.
5. **Quan sát QoS/retained/LWT.** Trong lúc thí nghiệm, mở `ACC=app mqtt_broker/sub.sh 'vju/nhakinh/+/status'` và ghi giờ từng bản `online`/`offline`, cờ retained. So sánh `wifi` và `clean`. Đăng ký lại sau khi thiết bị đã `offline`: nhận gì, vì sao?
6. **Ngủ sâu trên node riêng.**
   ```sh
   cp firmware_sleep/src/sleep_secrets.example.h firmware_sleep/src/sleep_secrets.h   # điền mật khẩu sleep-01 từ mqtt_broker/accounts.local
   cd firmware_sleep && pio run -t upload -t monitor
   ```
   (Dùng chung `firmware/src/secrets.h` và `ca_cert.h` cho Wi-Fi/broker/CA.) Chạy ít nhất 3 chu kỳ; bấm nút BOOT ở một chu kỳ để có nguyên nhân đánh thức khác. Ghi mỗi chu kỳ: nguyên nhân đánh thức, thời gian từ thức tới gửi xong, `boot`/`seq` (RTC) so với biến RAM, bản tin nhận ở broker. Ghi rõ chưa đo dòng.
7. **Sao lưu và thử khôi phục** khi app đang chạy:
   ```sh
   node tools/backup.js backup                                # -> backups/mqtt-<thời-điểm>.sqlite + sha256
   node tools/backup.js verify backups/<tệp>.sqlite           # khôi phục vào thư mục tạm, integrity_check, so cùng truy vấn
   ```
   Kết quả phải cho thấy cùng một truy vấn trên bản gốc và bản khôi phục khớp nhau theo từng topic (xem mẫu [bai9-backup-restore.txt](../ket-qua/bai9-backup-restore.txt)). Không thử khôi phục đè lên dữ liệu đang vận hành.
8. **Phân vai node.** Vẽ sơ đồ: `esp32-01` giữ bơm và khóa an toàn → luôn thức; `sleep-01` chỉ đo → được ngủ. Cập nhật sơ đồ triển khai (`docs/uml/05-trien-khai.puml` là mẫu).

## Kiểm tra / minh chứng

- [ ] Mô tả bộ đệm: dung lượng, vị trí, chính sách tràn, tốc độ gửi bù.
- [ ] Bảng đối chiếu theo `seq` cho ít nhất: mất mạng 20 s, mất mạng dài hơn sức chứa, ngắt có chủ đích.
- [ ] Log `status` (online/offline, retained) và giải thích LWT cho từng ca.
- [ ] Log ba chu kỳ ngủ/thức có nguyên nhân đánh thức; ghi chưa đo dòng.
- [ ] Log sao lưu + khôi phục + truy vấn đối chiếu.
- [ ] Sơ đồ phân vai node.

**Câu hỏi trả lời cá nhân**

1. Bộ đệm ở đâu, chứa được bao nhiêu, đầy thì làm gì?
2. Thời gian mất mạng, số phát sinh, gửi bù, mất, trùng (số đo thực, không dùng số minh họa).
3. Lần thử khôi phục: nguồn backup, môi trường đích, dữ liệu đối chiếu.
4. Ba chu kỳ ngủ/thức: nguyên nhân đánh thức, dữ liệu còn/mất. Node nào được ngủ?
5. QoS/retained/LWT được dùng thế nào? Khác nhau giữa mất mạng bất thường và ngắt có chủ đích?
6. Em trực tiếp làm phần nào?

## Sản phẩm nộp

`bai-09/`: `firmware/` (bộ đệm/gửi bù; node ngủ sâu), `services/` (script đối chiếu, sao lưu), `docs/` (sơ đồ phân vai), `tests/` (bảng đếm, log mất mạng, log 3 chu kỳ, log khôi phục), `README.md`, `CONTRIBUTIONS.md`. Không nộp tệp backup chứa dữ liệu thật nếu không cần; nộp log và tổng kiểm (sha256).

## Câu hỏi mở rộng

- Chuyển bộ đệm sang flash (LittleFS) để còn sau mất điện: được gì, mất gì (độ mòn flash, thời gian ghi)?
- Bản gửi bù chỉ có `up_ms` khi chưa có giờ NTP. Dịch vụ suy ra thời điểm đo thế nào? Sai số bao nhiêu?
- Gửi bù 5 bản/vòng: nếu tăng lên 30 bản/vòng thì vòng điều khiển bị ảnh hưởng ra sao? Đo thử.
- Cập nhật firmware từ xa (OTA) chưa có trong repo. Thiết kế một quy trình OTA an toàn cho node giữ máy bơm (khi nào được cập nhật, làm gì nếu bản mới lỗi).

## Lỗi thường gặp

- Đếm số dòng log thay vì đối chiếu `seq`; bỏ qua `boot` nên `seq` khởi động lại bị tính là trùng.
- Tuyên bố "không mất dữ liệu" với bộ đệm hữu hạn.
- Chờ chưa đủ thời gian phát hiện (keepalive) rồi kết luận broker "không phát LWT".
- Coi bản `status` retained là trạng thái hiện tại của thiết bị.
- Nạp `firmware_sleep` lên ESP32 đang giữ máy bơm.
- Kết luận tiết kiệm điện từ log ngủ/thức mà không đo dòng.
- Chép tệp `.sqlite` khi app đang ghi thay vì dùng backup trực tuyến; tạo backup mà không thử khôi phục.
