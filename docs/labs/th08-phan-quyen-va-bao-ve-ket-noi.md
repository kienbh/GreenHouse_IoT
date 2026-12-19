# TH08 · Phân quyền và bảo vệ kết nối

Tuần 8 · Chặn truy cập sai quyền và mã hóa đường truyền · Môi trường: dịch vụ và các chương trình khách MQTT trên PC; không cần phần cứng nhà kính. Nếu dùng ESP32/Wokwi, chỉ ghi phần đã thử được trên môi trường đó.

[← TH07](th07-luat-tu-dong.md) · [Danh sách 10 bài](README.md) · [TH09 →](th09-mat-mang-va-khoi-phuc.md)

> Mọi phép thử tấn công/từ chối chỉ làm **trên hệ của nhóm** (broker, app, tài khoản do nhóm tạo). Không thử trên hệ của nhóm khác hay mạng chung khi chưa được phép.

## Mục tiêu

- Lập ma trận vai – hành động/topic cho người xem, người điều khiển, quản trị, dịch vụ và từng node.
- Áp dụng quyền **ở API và ở broker (ACL)**, không chỉ ẩn nút; ghi nhật ký truy vết (audit log) ai làm gì.
- Bật TLS cho MQTT có **kiểm chứng chỉ** (certificate verification), bỏ mật khẩu mặc định; dùng HTTPS khi truy cập giao diện qua mạng.
- Chọn một mối đe dọa, vẽ ranh giới tin cậy (trust boundary) và chứng minh phép phòng vệ bằng ca thử.

## Kỹ năng

| Mã | Kỹ năng | Kiểm thế nào | Minh chứng |
|---|---|---|---|
| D8 | Phân quyền và nhật ký truy vết (audit) | Các vai được phép/bị từ chối; truy được ai làm gì | Ma trận vai–quyền, audit log |
| D9 | TLS và ACL | Kết nối có kiểm chứng chỉ; giới hạn topic của từng node | Cấu hình đã bỏ bí mật, log thử TLS/ACL |
| D13 | Nhận diện mối đe dọa (threat modeling) | Chọn một đường truy cập trái phép, nêu tác động và phép thử phòng vệ | Sơ đồ ranh giới tin cậy, ca thử trong hệ nhóm |
| D0 | Cập nhật ranh giới hệ thống | Chỉ ra nơi xác thực/kiểm quyền, thành phần được tin cậy | Sơ đồ đánh dấu ranh giới và điểm kiểm quyền |

## Chuẩn bị

`openssl`, Mosquitto 2.x và công cụ dòng lệnh, Node.js 22. Hệ của TH06–TH07.

**Trong repo:**

- TLS: [mqtt_broker/tls/make-certs.sh](../../mqtt_broker/tls/make-certs.sh) (CA riêng của nhóm + chứng chỉ máy chủ ghi IP/tên máy), `ca-header.sh` (nhúng CA vào `firmware/src/ca_cert.h`), [mqtt_broker/mosquitto.conf](../../mqtt_broker/mosquitto.conf) (8883 TLS 1.2, bắt buộc tài khoản).
- Tài khoản và ACL broker: [mqtt_broker/setup.sh](../../mqtt_broker/setup.sh) (mật khẩu ngẫu nhiên), [mqtt_broker/acl](../../mqtt_broker/acl), [mqtt_broker/acl_lab](../../mqtt_broker/acl_lab).
- Bộ 12 ca thử TLS/ACL: [mqtt_broker/test-acl.sh](../../mqtt_broker/test-acl.sh); kết quả mẫu [docs/ket-qua/bai8-tls-acl.txt](../ket-qua/bai8-tls-acl.txt).
- Phân quyền app: [app/auth.js](../../app/auth.js) (vai `viewer`/`operator`/`admin`, mật khẩu băm scrypt, khóa tạm sau 5 lần sai), [app/tools/user.js](../../app/tools/user.js), bảng `audit` trong [app/app-db.js](../../app/app-db.js).
- Hướng dẫn bảo mật và danh sách tệp bí mật: [docs/security.md](../security.md). Báo cáo hệ tham chiếu: [BAI6-10.md § Bài 8](../BAI6-10.md#bài-8--phân-quyền-và-bảo-vệ-kết-nối).

## Kiến thức cần nắm

- **Xác thực (authentication) khác phân quyền (authorization):** đăng nhập đúng chưa có nghĩa được làm mọi việc.
- **RBAC:** quyền gắn với vai. Hệ tham chiếu: `view` (cả ba vai), `control` (operator, admin: LED, bơm, chế độ, **bật** khóa), `configure` (admin: ngưỡng, cấu hình bơm, dữ liệu thử, **mở** khóa), `audit` (admin).
- **ACL của broker:** mặc định không có quyền; mỗi tài khoản chỉ được đúng các topic ghi trong tệp. Dịch vụ `app` là bên duy nhất được ghi `cmd`; node chỉ ghi nhánh của chính nó và chỉ đọc `cmd` của chính nó.
- **MQTT 3.1.1 không báo lỗi cho bên gửi khi bị ACL chặn** (broker vẫn trả PUBACK rồi bỏ bản tin). Phải kiểm **ở bên nhận**.
- **TLS có kiểm chứng chỉ:** máy khách kiểm chuỗi chứng chỉ về CA tin cậy **và** tên máy chủ. Chỉ đổi sang cổng 8883 hoặc dùng `setInsecure()` / `rejectUnauthorized: false` **không** phải là bảo vệ. Muốn kiểm hạn chứng chỉ, máy khách phải có giờ đúng; ESP32 khi chưa đồng bộ giờ có thể bỏ qua kiểm hạn, nên ghi rõ nhóm đã kiểm được gì.
- **Bí mật không vào repo:** `*.key`, `passwd`, `accounts.local`, `secrets.h`, `.env` đã nằm trong `.gitignore`.

## Các bước thực hiện

1. **Ma trận vai – quyền.** Viết bảng cho: người xem, người điều khiển, quản trị, dịch vụ, `node01` (và node mô phỏng). Cột: xem dữ liệu, gửi lệnh điều khiển, đổi cấu hình, mở khóa an toàn, xem audit, ghi telemetry của mình, ghi telemetry node khác, ghi `cmd`, đọc `cmd`. So với bảng trong [BAI6-10.md § Bài 8](../BAI6-10.md#bài-8--phân-quyền-và-bảo-vệ-kết-nối).
2. **Tạo CA và chứng chỉ máy chủ.**
   ```sh
   mqtt_broker/tls/make-certs.sh            # macOS tự lấy IP; Linux/khác: mqtt_broker/tls/make-certs.sh <IP-của-PC>
   mqtt_broker/tls/ca-header.sh             # ghi CA vào firmware/src/ca_cert.h
   openssl x509 -in mqtt_broker/tls/server.crt -noout -subject -ext subjectAltName -dates
   ```
   Ghi tên máy/IP trong chứng chỉ và hạn dùng. `ca.key`, `server.key` không được commit.
3. **Tài khoản và ACL.** `mqtt_broker/setup.sh` sinh mật khẩu ngẫu nhiên cho `app`, `viewer`, `esp32-01`, `sim-01`, `sleep-01`. Đọc `mqtt_broker/acl`, đối chiếu với ma trận ở bước 1. Tài khoản dashboard: `cd app && node tools/user.js init` (hoặc `add <tên> <viewer|operator|admin>`).
4. **Chạy bộ ca thử TLS/ACL** khi broker đang chạy:
   ```sh
   mqtt_broker/test-acl.sh [IP-của-PC]
   ```
   Bộ thử gồm: đúng tài khoản; sai mật khẩu; không tài khoản; CA không tin cậy; sai tên máy chủ; dịch vụ gửi lệnh; node gửi dữ liệu của mình. Bị chặn: node tự gửi lệnh, node giả làm node khác, viewer gửi lệnh, tài khoản dịch vụ ở cổng 1883, máy khách vô danh ghi nhánh nhà kính. So kết quả với [bai8-tls-acl.txt](../ket-qua/bai8-tls-acl.txt).
5. **Kiểm quyền ở API.** Chạy lại các ca sai quyền của TH06 (`node tools/lab-tests.js bai6 sim-01` trong `app/`) và thêm: `van-hanh` mở khóa an toàn → 403; sai mật khẩu 5 lần → tài khoản bị khóa tạm. Xem audit bằng `quan-tri`:
   ```sh
   curl -s -b /tmp/ck-ad http://localhost:3000/api/audit | head -c 1200
   ```
   Mỗi dòng có thời điểm, tài khoản, vai, IP, hành động, thiết bị, `cmd_id`, kết quả (`sent`, `forbidden`, `unauthenticated`…).
6. **Máy khách kiểm chứng chỉ.** Xác nhận: app dùng `rejectUnauthorized: true` và CA nhóm ([app/server.js](../../app/server.js)); ESP32 dùng `setCACert` (không `setInsecure`); giờ NTP (`configTzTime`) dùng cho trường `ts` ([firmware/src/main.cpp](../../firmware/src/main.cpp)). Truy cập giao diện qua mạng bằng HTTPS `https://<IP>:3443` (HTTP 3000 chỉ cho `127.0.0.1`); thiết bị khác phải cài và tin cậy `https://<IP>:3443/ca.crt`.
7. **Mô hình hóa một mối đe dọa.** Ví dụ: một máy khác trong mạng gửi lệnh bật bơm. Vẽ ranh giới tin cậy (trình duyệt | app | broker | node), đánh dấu nơi xác thực, nơi kiểm quyền. Nêu tác động nếu không chặn, phép thử (ca "viewer gửi lệnh", "esp32-01 tự gửi lệnh", "app ở 1883"), và bằng chứng bị chặn (bên nhận không thấy, API 403/401 kèm dòng audit).
8. **Dọn bí mật trước khi nộp.** Đặt `SHOW_TEST_PASSWORDS=0` trong `app/.env`; chạy kiểm trong [security.md](../security.md#secrets-never-commit):
   ```sh
   git status --ignored
   git grep -nE "PRIVATE KEY|STA_PASS|MQTT_PASS" -- . ':!*package-lock.json'
   ```

## Kiểm tra / minh chứng

- [ ] Ma trận vai – hành động/topic.
- [ ] Cấu hình broker, ACL, script tạo chứng chỉ (đã bỏ bí mật); thông tin chứng chỉ máy chủ (subject, SAN, hạn).
- [ ] Log bộ ca TLS/ACL: mong đợi và thực tế, kiểm ở bên nhận.
- [ ] Ca API sai quyền (403/401) kèm dòng audit; bằng chứng hành động không được thực hiện.
- [ ] Sơ đồ ranh giới tin cậy, điểm xác thực/kiểm quyền, một mối đe dọa và phép thử.
- [ ] Ghi phiên bản công cụ (Mosquitto, OpenSSL, Node.js) và cách chạy lại.

**Câu hỏi trả lời cá nhân**

1. Ma trận vai – hành động/topic: ai được và không được làm gì?
2. Nhóm xác minh TLS và chứng chỉ bằng cách nào? Vì sao chỉ bật cổng 8883 chưa đủ?
3. Một ca bị từ chối: tài khoản, hành động, kết quả, log.
4. Một mối đe dọa, ranh giới tin cậy và phép thử biện pháp phòng vệ.
5. Em trực tiếp làm phần nào?

## Sản phẩm nộp

`bai-08/`: `broker/` (cấu hình, ACL, script tạo chứng chỉ – **không** có `*.key`, `passwd`, mật khẩu), `services/` (phần phân quyền), `docs/` (ma trận vai, sơ đồ ranh giới tin cậy, mối đe dọa), `tests/` (log TLS/ACL, ca API, trích audit), `README.md`, `CONTRIBUTIONS.md`.

## Câu hỏi mở rộng

- Chứng chỉ máy chủ ghi IP của PC. Khi IP đổi (DHCP) phải làm gì? So sánh IP cố định, mDNS (`<tên-máy>.local`) và tên miền.
- Thay mật khẩu node bằng chứng chỉ máy khách (mutual TLS) thì được và mất gì trên ESP32?
- Audit log nằm cùng cơ sở dữ liệu với dữ liệu đo. Ai có thể sửa nó? Làm sao để phát hiện bị sửa?
- Mosquitto báo `per_listener_settings` sắp bị bỏ ở bản 3.0. Cấu hình lại thế nào?

## Lỗi thường gặp

- Dùng `setInsecure()` trên ESP32 hoặc `rejectUnauthorized: false` để "cho chạy được".
- Chứng chỉ máy chủ không có IP/tên mà máy khách dùng để kết nối → lỗi tên máy chủ (ESP32 dùng mbedTLS chỉ so `dNSName`/CN; script đã thêm cả `DNS:<IP>`).
- Cho rằng ESP32 đã kiểm hạn chứng chỉ trong khi thiết bị chưa có giờ đúng.
- Kết luận ACL "chặn được" vì `mosquitto_pub` không báo lỗi. Phải kiểm bên nhận.
- Commit `ca.key`, `server.key`, `accounts.local`, `secrets.h` hoặc chụp màn hình có mật khẩu.
- Để `SHOW_TEST_PASSWORDS=1` khi demo.
- Chỉ ẩn nút trên giao diện, API vẫn nhận lệnh của viewer.
