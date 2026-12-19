# TH06 · Xây giao diện giám sát, điều khiển

Tuần 6 · Hiển thị số đo và gửi lệnh có xác nhận · Môi trường: PC với thiết bị mô phỏng, Wokwi hoặc kit riêng. Chưa yêu cầu điều khiển nhà kính thật.

[← TH05](th05-luu-va-phan-tich-du-lieu.md) · [Danh sách 10 bài](README.md) · [TH07 →](th07-luat-tu-dong.md)

## Mục tiêu

- Làm trang giám sát hiển thị số đo có đơn vị, thời điểm cập nhật và trạng thái thiếu dữ liệu/dữ liệu cũ.
- Làm vòng lệnh **giao diện → dịch vụ (kiểm quyền) → broker → node → ack** với mã lệnh `cmd_id` duy nhất; chỉ báo "đã xác nhận" khi có ack đúng mã.
- Tài khoản thiếu quyền bị chặn **ở API**, không chỉ ẩn nút.
- Lệnh gửi lại cùng mã không làm tải chạy lại.
- Truy vết được một lệnh qua các tầng khi không nhận được ack.

## Kỹ năng

| Mã | Kỹ năng | Kiểm thế nào | Minh chứng |
|---|---|---|---|
| D6 | Hiển thị dữ liệu từ hệ thử | Có đơn vị, thời điểm cập nhật, trạng thái thiếu dữ liệu | Dashboard, ảnh/ca thử dữ liệu rỗng |
| D7, C7 | API và vòng lệnh có xác nhận | Theo được `cmd_id` từ giao diện tới node và ack quay lại | Cặp lệnh/ack, log cùng mã |
| D8 | Kiểm quyền tối thiểu | Tài khoản thiếu quyền bị chặn ở API | Ca bị từ chối, log |
| D0 | Vẽ lại luồng điều khiển | Ghi các bước kiểm quyền, gửi lệnh, thực thi, ack, timeout | Sơ đồ luồng lệnh khớp ca thử thực |
| D12 | Truy vết một lệnh | Xác định tầng có vấn đề khi không có ack | Log có định danh liên kết các tầng |

## Chuẩn bị

Broker và app chạy được như TH04–TH05; ba tài khoản dashboard đã tạo (`cd app && node tools/user.js init`): `xem` (viewer), `van-hanh` (operator), `quan-tri` (admin). Mật khẩu trong `app/data/accounts-app.local`.

**Trong repo:**

- Dashboard: [app/public/](../../app/public/) (`index.html`, `dashboard.js`, `ui-state.js`); bản sao số 3D `http://localhost:3000/3d.html`.
- API và vòng lệnh: [app/server.js](../../app/server.js) – `POST /api/login`, `POST /api/cmd/<thiết-bị>`, `GET /api/commands/<thiết-bị>`, `GET /api/devices`, `GET /api/audit` (admin). Hết 5 s không có ack → `timeout` (`ACK_TIMEOUT_MS`).
- Bảng `commands` và `audit` trong `app/data/mqtt.sqlite`: [app/app-db.js](../../app/app-db.js).
- Phân quyền: [app/auth.js](../../app/auth.js).
- Phía node: `onMqtt` trong [firmware/src/main.cpp](../../firmware/src/main.cpp) gửi ack **sau** khi đã ghi đầu ra, nhớ 16 `cmd_id` gần nhất (`DEDUP_N`); thiết bị mô phỏng làm cùng quy tắc: [app/tools/sim_esp32.js](../../app/tools/sim_esp32.js).
- Bộ ca thử tự động: [app/tools/lab-tests.js](../../app/tools/lab-tests.js) (`bai6`). Kết quả mẫu: [docs/ket-qua/bai6-sim-01-2026-11-17_145321.md](../ket-qua/bai6-sim-01-2026-11-17_145321.md). Báo cáo hệ tham chiếu: [BAI6-10.md § Bài 6](../BAI6-10.md#bài-6--giao-diện-giám-sát-điều-khiển-có-xác-nhận).
- Sơ đồ trình tự lệnh mẫu: [docs/uml/03-luong-lenh.puml](../uml/03-luong-lenh.puml).

## Kiến thức cần nắm

- **"Dịch vụ đã nhận lệnh" khác "thiết bị đã thực hiện".** HTTP 202 chỉ nói dịch vụ đã nhận và gửi cho broker. `applied` do node báo sau khi ghi GPIO. Ngay cả `applied` cũng **chưa** chứng minh cơ cấu thật đã chạy nếu chưa quan sát/đo.
- **Vòng đời lệnh:** `pending` (đang chờ) → `applied` / `rejected` / `duplicate`, hoặc `timeout` (quá hạn = **chưa biết**, không suy ra thiết bị đã tắt).
- **`cmd_id` do dịch vụ sinh**, client không được tự đặt; nó là khóa liên kết log ở giao diện, `commands`, broker, node, ack.
- **Lệnh trùng (idempotency):** node nhớ các `cmd_id` gần đây; gửi lại cùng mã thì trả `duplicate`, không thực hiện lại, không khởi động lại thời gian chạy tải (giới hạn của TH03 vẫn áp dụng).
- **Dữ liệu cũ:** quá thời gian chờ (hệ tham chiếu: 15 s) không có telemetry thì hiện "dữ liệu đã cũ/mất kết nối", khóa điều khiển; giá trị thiếu hiện `--`, không phải 0.
- Hệ tham chiếu dùng lệnh dạng khóa–giá trị (`{"ledR":1}`, `{"cmd":"start"}`) và để dịch vụ thêm `cmd_id`, `src`. Dạng `{"cmd_id":"nhom01-001","target":"led_red","action":"on"}` cũng được, miễn hợp đồng thống nhất và có `cmd_id`.

## Các bước thực hiện

1. **Chạy hệ.**
   ```sh
   mqtt_broker/start.sh      # terminal 1
   app/start.sh              # terminal 2 → http://localhost:3000
   app/sim.sh                # terminal 3 (hoặc ESP32 đã nạp firmware/)
   ```
   Đăng nhập `van-hanh`, chọn thiết bị `sim-01`.
2. **Trang giám sát.** Kiểm: nhiệt độ, độ ẩm có đơn vị; thời điểm nhận cuối; `seq`. Dừng `app/sim.sh` và chờ hơn 15 s: giao diện phải chuyển "dữ liệu đã cũ", khóa nút, không hiện 0. Chụp ảnh hai trạng thái. Nhóm tự làm dashboard thì cần đủ các trạng thái này; tham khảo `app/public/ui-state.js` và test [app/test/ui-state.test.js](../../app/test/ui-state.test.js).
3. **Vẽ vòng lệnh** trước khi code: giao diện → `POST /api/cmd/<thiết-bị>` (kiểm phiên + vai) → broker (QoS 1) → node → ghi đầu ra → `…/ack` → dịch vụ cập nhật `commands` → giao diện. Đánh dấu điểm kiểm quyền và điểm hết hạn chờ.
4. **Gửi một lệnh qua API** (thay mật khẩu bằng giá trị trong `app/data/accounts-app.local`):
   ```sh
   curl -s -c /tmp/ck -H 'Content-Type: application/json' -d '{"user":"van-hanh","pass":"<mật khẩu>"}' http://localhost:3000/api/login
   curl -s -b /tmp/ck -H 'Content-Type: application/json' -d '{"ledR":1}' http://localhost:3000/api/cmd/sim-01
   curl -s -b /tmp/ck http://localhost:3000/api/commands/sim-01 | head -c 600
   ```
   Tìm cùng `cmd_id` ở: phản hồi API, bảng `commands`, bản tin `…/cmd` và `…/ack` (`ACC=app mqtt_broker/sub.sh 'vju/nhakinh/sim-01/#'`), giao diện.
5. **Chạy bộ ca thử tự động** (trong `app/`):
   ```sh
   cd app
   node tools/lab-tests.js bai6 sim-01      # thiết bị mô phỏng
   node tools/lab-tests.js bai6 esp32-01    # ESP32 thật (LED đổi trạng thái); thêm ALLOW_PUMP=1 để thử bơm thật
   ```
   Bộ thử chạy 4 nhóm ca, in bảng Markdown và ghi vào `docs/ket-qua/bai6-<thiết-bị>-<thời-điểm>.md`:
   - **Hợp lệ:** `{"ledR":1}` → `applied`, có độ trễ ack.
   - **Mất xác nhận:** lệnh tới `ghost-01` (không có node) → broker nhận, `timeout` sau 5 s.
   - **Sai quyền:** `xem` gửi lệnh → 403; `van-hanh` đổi cấu hình → 403; chưa đăng nhập → 401; không có bản tin nào tới broker.
   - **Gửi lại cùng `cmd_id`:** `{"resend":"<cmd_id>"}` → `duplicate`; bơm không khởi động lại thời gian chạy.
6. **Làm phiên bản của nhóm.** Nếu nhóm tự viết dịch vụ/giao diện, phải đạt cùng 4 ca. Nếu dùng PC đóng vai thiết bị, chương trình phải có trạng thái đầu ra và ca lỗi (không trả `applied` cho mọi lệnh), giống `sim_esp32.js`.
7. **Truy vết một lệnh thiếu ack.** Với ca `ghost-01`: `commands` có `sent_at` (broker đã nhận) nhưng không có `ack_at` → lỗi nằm **sau** broker. Đối chiếu bảng thô:
   ```sh
   sqlite3 app/data/mqtt.sqlite "SELECT received_at, topic, CAST(payload AS TEXT) FROM mqtt_messages WHERE CAST(payload AS TEXT) LIKE '%<cmd_id>%';"
   ```
   Có `…/cmd`, không có `…/ack` → node ngoại tuyến, sai tên thiết bị, chưa đăng ký `cmd`, hoặc ack bị ACL chặn.

## Kiểm tra / minh chứng

- [ ] Ảnh dashboard lúc có dữ liệu và lúc dữ liệu cũ/rỗng.
- [ ] Một cặp lệnh/ack cùng `cmd_id`, kèm log ở ít nhất ba tầng.
- [ ] Bảng kết quả 4 ca (hợp lệ, mất xác nhận, sai quyền, lệnh trùng), ghi rõ `sim-01` hay `esp32-01`.
- [ ] Dòng audit cho ca bị từ chối (xem bằng tài khoản `quan-tri`, `GET /api/audit`).
- [ ] Sơ đồ luồng lệnh khớp ca thử thực.

**Câu hỏi trả lời cá nhân**

1. Dán một lệnh và ack tương ứng, chỉ ra trường liên kết.
2. Giao diện hiển thị thế nào khi đang chờ, quá hạn, bị từ chối?
3. Phép thử tài khoản thiếu quyền: vai, hành động, phản hồi API, log; bằng chứng node không thực thi.
4. Sơ đồ vòng lệnh và một ca truy vết thiếu ack: tầng cuối cùng còn bằng chứng là tầng nào?
5. Em trực tiếp làm phần nào?

## Sản phẩm nộp

`bai-06/`: `services/` (API, giao diện), `firmware/` hoặc chương trình đóng vai thiết bị, `docs/` (sơ đồ vòng lệnh, mẫu lệnh/ack), `tests/` (bảng 4 ca, log, ảnh/video), `README.md`, `CONTRIBUTIONS.md`.

## Câu hỏi mở rộng

- Node chỉ nhớ 16 `cmd_id`. Khi nào cách này không đủ? Đề xuất cách khác (ví dụ số thứ tự lệnh tăng dần).
- Hiện tại ack chỉ nói GPIO đã được ghi. Muốn ack nói "bơm thật đã chạy" cần cảm biến gì, sửa firmware ở đâu?
- Đổi `ACK_TIMEOUT_MS` thành 1 s rồi chạy lại `bai6 esp32-01`. Có lệnh hợp lệ nào bị báo quá hạn không? Chọn giá trị thế nào?

## Lỗi thường gặp

- Đổi trạng thái nút thành "BẬT" ngay khi HTTP trả 200/202.
- Client tự đặt `cmd_id` hoặc `src`; hai lệnh trùng mã do sinh mã theo giây.
- Chỉ ẩn nút với viewer, API vẫn nhận lệnh.
- Node gửi ack **trước** khi ghi đầu ra, hoặc gửi `applied` cả khi bị khóa/lỗi.
- Gửi lại lệnh bơm làm thời gian chạy đếm lại từ 0.
- Coi `timeout` là "thiết bị đã tắt".
- Dùng `mqtt_broker/pub.sh` để thử vòng lệnh: lệnh đi thẳng broker, không qua kiểm quyền/audit và không có `cmd_id`.
