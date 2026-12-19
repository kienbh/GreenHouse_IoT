# TH07 · Thiết lập luật tự động

Tuần 7 · Điều khiển theo số đo, vẫn giữ khóa an toàn · Môi trường: dữ liệu thử trên PC, Wokwi hoặc kit riêng. Đầu ra là trạng thái trong chương trình hoặc LED; kiểm cơ cấu thật ở TH10.

[← TH06](th06-giao-dien-giam-sat-dieu-khien.md) · [Danh sách 10 bài](README.md) · [TH08 →](th08-phan-quyen-va-bao-ve-ket-noi.md)

## Mục tiêu

- Thêm một luật tự động (automation rule) có điều kiện kích hoạt/dừng rõ ràng và điều kiện dữ liệu hợp lệ.
- Chống bật/tắt liên tục bằng dải trễ (hysteresis) và khoảng cách tối thiểu giữa hai lệnh.
- Luật **không vượt** cơ chế an toàn của TH03: khóa an toàn (safety lock/interlock), trạng thái LỖI, dữ liệu lỗi hoặc quá cũ.
- Giải quyết tự động/thủ công nhất quán; chuyển chế độ không tự phát lại lệnh cũ.
- Lập luận vì sao phần nào chạy ở dịch vụ, phần nào phải ở node.

## Kỹ năng

| Mã | Kỹ năng | Kiểm thế nào | Minh chứng |
|---|---|---|---|
| D6 | Viết luật tự động | Điều kiện kích hoạt/dừng và dữ liệu hợp lệ mô tả rõ | Mô tả luật, log quyết định |
| D2 | Khóa an toàn và dải trễ | Thử dữ liệu dao động quanh ngưỡng và lệnh lúc đang khóa | Bảng ca thử; giải thích tham số chống bật/tắt liên tục |
| D7 | Ưu tiên nguồn lệnh | Giải quyết tự động/thủ công, xác nhận trạng thái cuối | Ca chuyển chế độ, log |
| D0 | Thiết kế vị trí ra quyết định | Phân biệt phần chạy server với phần an toàn tại node; nêu lý do | Sơ đồ chức năng cập nhật, giải thích ngắn |

## Chuẩn bị

Hệ của TH06 (broker, app, `sim-01` hoặc ESP32). Tài khoản `quan-tri` để đưa dữ liệu thử, `van-hanh` để bật khóa và chuyển chế độ.

**Trong repo:**

- Luật: [app/rules.js](../../app/rules.js) – hàm thuần `evaluate(tele, teleAt, ctx)` (không I/O, dễ kiểm) và `commandFor(decision)`. Tham số trong `RULE`: `onAt 30`, `offAt 28`, `staleMs 15000`, `minGapMs 10000`, `renewMs 30000`, `leaseS 90`.
- Dịch vụ chạy luật ở mỗi bản telemetry, ghi bảng `rule_log`; API `GET /api/rules/<thiết-bị>`, `POST /api/mode/<thiết-bị>` (`{"mode":"auto"|"manual"}`): [app/server.js](../../app/server.js).
- Phía node: khóa an toàn `{"lock":1}`, từ chối lệnh `src=auto` khi khóa, tự tắt LED xanh do luật bật khi lỗi cảm biến/bơm LỖI/khóa/hết `lease` (`FAN_LEASE_S`): [firmware/src/main.cpp](../../firmware/src/main.cpp); cùng quy tắc trong [app/tools/sim_esp32.js](../../app/tools/sim_esp32.js).
- Dữ liệu thử: lệnh `{"testT":30}` (đặt nhiệt độ thử), `{"testT":null}` (tắt), `{"testFault":1}` (giả lập lỗi cảm biến); telemetry ghi `src:"test"` để không lẫn với số đo thật.
- Test đơn vị: [app/test/bai6-9.test.js](../../app/test/bai6-9.test.js) (`npm test`): chuỗi 27/30/29/28, dao động quanh ngưỡng, các ca không ra quyết định, gia hạn lease.
- Bộ ca thử: `node tools/lab-tests.js bai7 <thiết-bị>`; kết quả mẫu [docs/ket-qua/bai7-sim-01-2026-11-17_145525.md](../ket-qua/bai7-sim-01-2026-11-17_145525.md). Báo cáo: [BAI6-10.md § Bài 7](../BAI6-10.md#bài-7--luật-tự-động-vẫn-giữ-khóa-an-toàn). Sơ đồ hoạt động luật + khóa: [docs/uml/04-hoat-dong.puml](../uml/04-hoat-dong.puml).

## Kiến thức cần nắm

- **Luật thông gió minh họa:** bật khi t ≥ 30 °C, tắt khi t ≤ 28 °C, ở giữa **giữ nguyên**. LED xanh đại diện quạt thông gió. Ngưỡng là minh họa thuật toán, không phải khuyến nghị vận hành nhà kính.
- **Dải trễ** (2 °C) + **khoảng cách tối thiểu** (10 s) hấp thụ dao động quanh ngưỡng.
- **Thứ tự ưu tiên:** khóa an toàn / bơm LỖI / chế độ tự động tại node > dữ liệu lỗi hoặc cũ hơn 15 s (không quyết định) > chế độ đang chọn (tự động/thủ công). Dữ liệu cũ/không hợp lệ **không bao giờ** tự trở thành lệnh bật tải.
- **Lease:** lệnh tự động có hạn 90 s, dịch vụ gia hạn mỗi 30 s. Dịch vụ treo hoặc mất mạng thì node tự tắt tải do luật bật.
- **Luật ở dịch vụ, an toàn ở node:** dịch vụ dễ đổi luật, có lịch sử; node giữ quyền dừng cuối cùng vì nó vẫn chạy khi mạng mất.

## Các bước thực hiện

1. **Viết bảng luật** trong `bai-07/docs/luat.md`: điều kiện bật, tắt, giữ; điều kiện dữ liệu hợp lệ (tuổi dữ liệu, mã lỗi); thứ tự ưu tiên; điều kiện cho phép chạy lại sau lỗi/khóa.
2. **Vẽ sơ đồ trạng thái** (TẮT / BẬT, nhánh "không quyết định") và ghi nơi chạy từng phần (dịch vụ hay node).
3. **Đọc và chạy test của hệ tham chiếu.**
   ```sh
   cd app && npm test
   ```
   Đọc `evaluate()` trong `app/rules.js`: tìm dòng xử lý từng ưu tiên ở bước 1.
4. **Thử bằng dữ liệu thử qua dashboard/API.** Chuyển `sim-01` sang tự động (tài khoản `van-hanh`), rồi đưa lần lượt 27 → 30 → 29 → 28 °C (tài khoản `quan-tri`), mỗi bước chờ một chu kỳ telemetry:
   ```sh
   curl -s -b /tmp/ck-op -H 'Content-Type: application/json' -d '{"mode":"auto"}' http://localhost:3000/api/mode/sim-01
   curl -s -b /tmp/ck-ad -H 'Content-Type: application/json' -d '{"testT":30}'   http://localhost:3000/api/cmd/sim-01
   curl -s -b /tmp/ck-op http://localhost:3000/api/rules/sim-01 | head -c 800
   ```
   (`/tmp/ck-op`, `/tmp/ck-ad` là cookie đăng nhập của `van-hanh`, `quan-tri`, tạo như TH06 bước 4.) Kỳ vọng: giữ tắt → BẬT → giữ → TẮT.
5. **Thêm ca lỗi và an toàn:** lỗi cảm biến khi đang bật (`{"testFault":1}`), dữ liệu quá cũ (dừng `app/sim.sh` > 15 s), bật khóa (`{"lock":1}` bằng `van-hanh`), mở khóa bằng `van-hanh` (phải bị từ chối 403), lệnh tay LED xanh khi đang tự động (phải bị từ chối 409), mở khóa bằng `quan-tri`.
6. **Chạy bộ 12 ca tự động** (trong `app/`):
   ```sh
   node tools/lab-tests.js bai7 sim-01
   node tools/lab-tests.js bai7 esp32-01      # ESP32 thật: LED xanh đổi trạng thái, nhiệt độ vẫn là dữ liệu thử
   ```
   So kết quả với bảng mẫu; ca nào khác phải giải thích.
7. **Tự động/thủ công.** Chuyển `{"mode":"manual"}` khi đang bật: luật không gửi thêm lệnh, trạng thái giữ nguyên, không phát lại lệnh cũ. Ghi trạng thái hiển thị trên dashboard và log nguồn lệnh (`src`).
8. **Dao động quanh ngưỡng.** Đưa chuỗi 29.8, 30.1, 29.9, 30.2… và đếm số lệnh bật/tắt. Thử đổi `minGapMs` hoặc dải trễ (trong bản sao của nhóm) và giải thích lựa chọn.
9. **Nếu nhóm tự viết luật** (ngôn ngữ/nền tảng khác): giữ hàm quyết định thuần, có test cho chuỗi 27/30/29/28, ca dữ liệu lỗi/cũ/khóa, ca chuyển chế độ. Nếu có cảm biến thật, đối chiếu thêm một lượt đo (không bắt buộc).

## Kiểm tra / minh chứng

- [ ] Bảng luật và sơ đồ trạng thái, có thứ tự ưu tiên.
- [ ] Bảng ca thử: kích hoạt, không kích hoạt (giữ), dữ liệu lỗi, dữ liệu cũ, đang khóa, sai quyền mở khóa, lệnh tay khi tự động, chuyển thủ công.
- [ ] Trích `rule_log`: thời điểm, chế độ, t, tuổi dữ liệu, quyết định, lý do, `cmd_id`, cờ dữ liệu thử.
- [ ] Kết quả thử dao động quanh ngưỡng và giải thích tham số.
- [ ] Sơ đồ chức năng cập nhật: luật ở đâu, khóa ở đâu.

Ghi rõ nhiệt độ trong các ca là **dữ liệu thử** do chương trình đưa vào, không trình bày như số đo thật.

**Câu hỏi trả lời cá nhân**

1. Điều kiện kích hoạt/dừng của luật và xử lý dữ liệu lỗi.
2. Kết quả ít nhất ba ca: kích hoạt, không kích hoạt, đang khóa an toàn.
3. Chuyển tự động/thủ công được giải quyết thế nào? Hai bên có thể đồng thời giành điều khiển không?
4. Luật chạy ở đâu, khóa an toàn ở đâu? Dẫn sơ đồ và kết quả thử dao động quanh ngưỡng.
5. Em trực tiếp làm phần nào?

## Sản phẩm nộp

`bai-07/`: `services/` (luật, test), `firmware/` (phần an toàn tại node nếu sửa), `docs/` (bảng luật, sơ đồ trạng thái, sơ đồ ưu tiên), `tests/` (bảng ca thử, trích `rule_log`), `README.md`, `CONTRIBUTIONS.md`.

## Câu hỏi mở rộng

- Thêm luật máy sưởi (bật khi lạnh, có dải trễ) – đã có trong lộ trình của repo. Hai luật quạt/sưởi có thể mâu thuẫn không? Ưu tiên thế nào?
- Nếu dùng trung bình 3 mẫu thay vì mẫu mới nhất để quyết định, độ trễ phản ứng tăng bao nhiêu? Có cần dải trễ nữa không?
- Lease 90 s, gia hạn 30 s: nếu mạng chập chờn mất 2 lần gia hạn liên tiếp thì sao? Chọn tham số thế nào?

## Lỗi thường gặp

- Luật bật tải khi dữ liệu quá cũ hoặc `null` (so sánh `null >= 30` trong một số ngôn ngữ cho kết quả bất ngờ).
- Không có dải trễ: quạt bật/tắt mỗi chu kỳ khi nhiệt độ quanh 30 °C.
- Chuyển về tự động thì phát lại lệnh bật cũ.
- Lệnh tay và luật cùng ghi một đầu ra; trạng thái cuối phụ thuộc ai gửi sau.
- Khóa an toàn chỉ kiểm ở dịch vụ; node vẫn nhận lệnh `src=auto` khi dịch vụ lỗi.
- Trình bày nhiệt độ thử (`testT`) như số đo thật trong báo cáo.
