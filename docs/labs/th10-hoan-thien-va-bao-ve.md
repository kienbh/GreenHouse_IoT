# TH10 · Hoàn thiện và bảo vệ hệ thống

Tuần 10 · Demo toàn hệ, giải thích thiết kế và kết quả thực nghiệm · Môi trường: **bắt buộc tích hợp và kiểm chứng trên nhà kính thật**. Wokwi, kit riêng và thiết bị mô phỏng chỉ dùng để chuẩn bị, không thay buổi kiểm chứng toàn hệ.

[← TH09](th09-mat-mang-va-khoi-phuc.md) · [Danh sách 10 bài](README.md)

## Mục tiêu

- Tích hợp sản phẩm TH01–TH09 trên nhà kính thật: nguồn và mạch điều khiển, cảm biến, ESP32, mạng, dịch vụ, lưu trữ, giao diện, quyền truy cập.
- Demo xuyên hệ **một số đo, một lệnh và một sự cố được phép**, có log liên kết.
- Lập biên bản kiểm chứng trên nhà kính chung; tách rõ kết quả trên Wokwi, kit riêng và nhà kính.
- Trình bày giới hạn: lỗi còn tồn tại, mối đe dọa, việc chưa kiểm chứng.
- Mỗi thành viên giải thích một quyết định thiết kế và xử lý một tình huống được giao.

## Kỹ năng

| Mã | Kỹ năng | Kiểm thế nào | Minh chứng |
|---|---|---|---|
| D0 | Hoàn thiện hồ sơ thiết kế | 5 sơ đồ: chức năng, trình tự dữ liệu, trình tự điều khiển, hoạt động, triển khai – cùng phản ánh hệ thật | Bộ sơ đồ cập nhật, liên kết phiên bản mã nguồn |
| D12 | Tích hợp và truy vết | Demo một số đo, một lệnh, một sự cố xuyên hệ | Video/demo, log liên kết |
| D2, D9, D10 | Kiểm chứng trên mô hình chung | Đối chiếu chân/cấu hình thực, kiểm điều khiển an toàn, quyền truy cập, phục hồi | Biên bản các phép thử trên nhà kính, nêu phần chỉ thử trên kit |
| D13 | Đánh giá giới hạn | Lỗi còn tồn tại, mối đe dọa, việc chưa kiểm chứng | Danh sách giới hạn kèm bằng chứng hoặc kế hoạch thử |
| – | Giải thích và sửa lỗi cá nhân | Từng người giải thích một quyết định, xử lý một tình huống được giao | Đóng góp cá nhân, ghi nhận vấn đáp |

## Chuẩn bị

- Phiên bản đã hoàn thiện của TH01–TH09 trong repo nhóm, đã chốt commit.
- Nhà kính hoàn chỉnh (bo điều khiển rev 1.0.1, ESP32, Uno, cảm biến, cơ cấu), nguồn 24 V, cáp USB, PC chạy broker + dịch vụ cùng mạng Wi-Fi với nhà kính.
- Lịch một lượt kiểm chứng trên nhà kính chung, có người hướng dẫn cùng đối chiếu.

**Trong repo:**

- Cài đặt toàn hệ từ đầu: [getting-started.md](../getting-started.md) (mục C. Full hardware), [README.vi.md](../../README.vi.md).
- Bảng chân và khác biệt bo/firmware: [wiring.md](../wiring.md#board-vs-firmware-differences-read-first); an toàn điện: [hardware/electronics](../../hardware/electronics/README.md).
- Năm sơ đồ UML của hệ tham chiếu: [docs/uml/](../uml/) (`01-chuc-nang` … `05-trien-khai`).
- Tổng hợp kết quả và mẫu biên bản kiểm chứng của hệ tham chiếu: [BAI6-10.md § Bài 10](../BAI6-10.md#bài-10--hoàn-thiện-và-bảo-vệ).
- Bảo mật trước khi demo: [security.md](../security.md#checklist-before-a-demo-or-handing-in). Xử lý sự cố: [troubleshooting.md](../troubleshooting.md).
- Test tự động trước buổi kiểm chứng: `cd app && npm test` (20 test cách ly: broker giả, thư mục tạm).

## Kiến thức cần nắm

- **Demo thành công một lần không chứng minh độ tin cậy.** Phân biệt điều đã đo, điều mới giả định và việc còn phải làm.
- **Môi trường quyết định giá trị của kết quả.** "Đạt trên `sim-01`" và "đạt trên `esp32-01` với LED" khác "đạt trên nhà kính chung với cơ cấu thật".
- **Ack ≠ cơ cấu chạy.** Trên nhà kính thật, quan sát/đo cơ cấu (bơm chạy, LED sáng) cùng lúc với log.
- **Sự cố được phép:** chỉ thực hiện kịch bản đã thống nhất với người hướng dẫn (ví dụ rút Wi-Fi 20 s); không làm sự cố có thể hỏng thiết bị (chập nguồn, chạy bơm khô kéo dài).

## Các bước thực hiện

1. **Cập nhật 5 sơ đồ** cho đúng thành phần **đang chạy**, ghi phiên bản (commit) mà sơ đồ mô tả. Ghi các thay đổi so với TH01 (ví dụ: ack/`cmd_id`, TLS 8883, vai người dùng, bộ đệm/gửi bù, node ngủ sâu, thiết bị mô phỏng).
2. **README.md đủ để người khác chạy lại:** thiết bị, phần mềm và phiên bản, các bước cài, cách tạo bí mật (không kèm bí mật), cách chạy, cách thử, phần chưa kiểm chứng.
3. **Chuẩn bị trên PC trước buổi kiểm chứng.** Chạy `npm test`, chạy lại các bộ thử trên thiết bị mô phỏng (`node tools/lab-tests.js bai6 sim-01`, `bai7 sim-01`, `node tools/outage-test.js sim-01 20 wifi`, `mqtt_broker/test-acl.sh`). Ghi đây là kết quả chuẩn bị, không phải kết quả nhà kính.
4. **Đối chiếu với người hướng dẫn trước khi cấp điện cho tải:** chân nối (DHT11 qua Uno D8 → I2C SDA33/SCL32; chân máy bơm; LED), nguồn, cấu hình (IP broker, phiên bản firmware/commit, tên thiết bị). Sửa `PIN_PUMP_A` nếu bo khác firmware.
5. **Kiểm chứng trên nhà kính chung** theo kịch bản đã thống nhất:
   - một vòng đo: số đo thật từ cảm biến lên dashboard và DB;
   - một vòng lệnh có ack, quan sát cơ cấu thật;
   - điều khiển an toàn: hết thời gian chạy, khóa an toàn;
   - một tài khoản sai quyền bị từ chối (API và broker);
   - một sự cố được phép (ví dụ rút Wi-Fi 20 s) và phục hồi, đối chiếu `seq`.
6. **Lập biên bản kiểm chứng** (`bai-10/docs/bien-ban-kiem-chung.md`) theo mẫu:

   | Mục | Nội dung |
   |---|---|
   | Cấu hình | IP/tên broker, phiên bản firmware và dịch vụ (commit), tên thiết bị, bo rev |
   | Đối chiếu chân | bảng chân thực tế, chỗ khác firmware |
   | Ca thử | đầu vào, kết quả mong đợi, kết quả thực tế, log/video |
   | Người thực hiện, người chứng kiến, ngày | … |
   | Phần chỉ thử trên kit/mô phỏng | … |
   | Phần chưa kiểm chứng | … |

   Chưa có lượt kiểm trên nhà kính thì ghi **"đang chờ"**, không tự đánh dấu hoàn thành.
7. **Tổng hợp trạng thái kỹ năng TH01–TH09:** đạt / cần sửa / chưa kiểm chứng, tách ba cột môi trường:

   | Bài | Wokwi / kit riêng | Thiết bị mô phỏng / PC | Nhà kính chung |
   |---|---|---|---|
   | TH06 Vòng lệnh + ack + quyền | … | … | … |
   | … | | | |
8. **Danh sách giới hạn.** Mỗi mục kèm bằng chứng hoặc kế hoạch thử. Ví dụ từ hệ tham chiếu: IP máy chạy broker do DHCP cấp (mỗi lần đổi phải cấp lại chứng chỉ, nạp lại ESP32); MQTT chạy trong `loop()` chung với máy trạng thái nên lúc bắt tay TLS vòng điều khiển bị chậm; telemetry QoS 0; bộ đệm trong RAM.
9. **Video demo** ngắn: một số đo, một lệnh, một sự cố, mỗi phần có log/màn hình liên kết cùng `cmd_id`/`seq`.
10. **Phần cá nhân.** Mỗi người chuẩn bị giải thích một quyết định thiết kế (vì sao, phương án khác, đánh đổi) và sẵn sàng làm một thao tác hoặc sửa một lỗi được giao tại chỗ.
11. **Đề xuất một câu hỏi phát triển thành khóa luận:** câu hỏi cụ thể, phương án cơ sở (baseline) để so sánh, phép đo, điều kiện đo, giới hạn. Ví dụ: "Đặt quyết định ở biên (ESP32) hay ở dịch vụ ảnh hưởng thế nào tới thời gian phản ứng và an toàn khi mất mạng?" – phương án cơ sở: luật chạy trên server, không có lease; phép đo: độ trễ từ ngưỡng tới đầu ra, thời gian tải còn chạy sau mất liên lạc, số lệnh dư thừa. Ghi rõ đây là hướng đề xuất, chưa thực hiện. Thêm AI không mặc nhiên tạo đóng góp.

## Kiểm tra / minh chứng

- [ ] 5 sơ đồ nhất quán với hệ và phiên bản đang demo.
- [ ] README đủ để chạy lại; không có bí mật trong repo (`SHOW_TEST_PASSWORDS=0`).
- [ ] Biên bản kiểm chứng trên nhà kính chung (hoặc ghi "đang chờ").
- [ ] Bảng trạng thái TH01–TH09 tách ba môi trường.
- [ ] Danh sách giới hạn kèm bằng chứng/kế hoạch thử.
- [ ] Video demo và log liên kết.
- [ ] CONTRIBUTIONS.md cập nhật; mỗi người có phần giải thích.

**Câu hỏi trả lời cá nhân**

1. Kịch bản demo và bằng chứng cho luồng dữ liệu, lệnh, sự cố (liên kết đúng phiên bản đã demo).
2. Nếu phát triển thành khóa luận: câu hỏi, phương án cơ sở, phép đo, giới hạn?
3. Bộ sơ đồ cuối và biên bản kiểm chứng. Sơ đồ nào đã thay đổi từ TH01?
4. Em giải thích một quyết định thiết kế nào? Em xử lý tình huống được giao ra sao?

## Sản phẩm nộp

`bai-10/` và commit cuối của cả repo: mã nguồn cuối + hướng dẫn chạy, `docs/` (5 sơ đồ, biên bản kiểm chứng, bảng trạng thái kỹ năng, danh sách giới hạn, đề xuất khóa luận), liên kết video demo, `README.md`, `CONTRIBUTIONS.md`.

## Câu hỏi mở rộng

- Hệ tham chiếu có cảm biến mưa, servo, RS485, đo điện áp pin trên bo nhưng chưa dùng. Chọn một và lập kế hoạch tích hợp (sơ đồ nào đổi, test nào thêm).
- Luật máy sưởi và camera giám sát mới có trong mô phỏng web. Cần gì để đưa vào hệ thật một cách an toàn?
- Nếu 12 nhà kính cùng dùng một broker và một dịch vụ, phần nào của thiết kế cần đổi trước (topic, ACL, DB, giao diện)?

## Lỗi thường gặp

- Nộp kết quả LED trên kit hoặc `sim-01` làm kết quả nhà kính.
- Sơ đồ vẽ thành phần không có trong hệ đang chạy (hoặc thiếu thành phần đang chạy).
- Cấp điện cho tải trước khi đối chiếu chân/nguồn với người hướng dẫn.
- Quên `SHOW_TEST_PASSWORDS=0`; để lộ mật khẩu trong video hoặc ảnh màn hình.
- IP máy chạy broker đổi ngay trước buổi demo; chứng chỉ và firmware không còn khớp (xem [troubleshooting.md](../troubleshooting.md)).
- Kết luận độ tin cậy từ một lần demo thành công.
- Một người trình bày thay cả nhóm; thành viên không giải thích được phần của mình.
