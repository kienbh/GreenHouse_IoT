# TH03 · Điều khiển thiết bị an toàn

Tuần 3 · Bật/tắt tải và kiểm tra điều kiện dừng · Môi trường: Wokwi hoặc kit ESP32 riêng với LED và nút nhấn. Chưa bắt buộc vận hành cơ cấu nhà kính (chuyển sang TH10).

[← TH02](th02-doc-va-kiem-tra-cam-bien.md) · [Danh sách 10 bài](README.md) · [TH04 →](th04-gui-du-lieu-qua-mqtt.md)

## Mục tiêu

- Điều khiển LED/tải qua GPIO và mạch công suất phù hợp; giải thích mức kích hoạt và nguồn công suất.
- Thử PWM ở ba mức độ rộng xung (duty cycle).
- Dùng ngắt ngoài (external interrupt) có chống dội (debounce) và timer phần cứng; ISR chỉ ghi cờ/bộ đếm.
- Dựng máy trạng thái (state machine) **DỪNG / CHẠY / LỖI** có giới hạn thời gian chạy và ưu tiên dừng.
- Cấu hình Wi-Fi bằng nút nhấn (Wi-Fi provisioning), đầu ra vẫn an toàn khi mạng sai.

## Kỹ năng

| Mã | Kỹ năng | Kiểm thế nào | Minh chứng |
|---|---|---|---|
| A1, B4 | GPIO và mạch điều khiển công suất | Điều khiển LED/tải qua kết nối phù hợp; giải thích mức kích hoạt, nguồn công suất | Sơ đồ đấu, demo bật/tắt |
| A3 | Điều khiển PWM | Thử ba mức duty cycle trên LED hoặc tải được phép | Bảng duty cycle và quan sát |
| A7 | Ngắt ngoài | ISR ghi nhận sự kiện ngắn, xử lý chính ở vòng lặp/task; thử dội nút | Code ISR, bộ đếm, log trước/sau chống dội |
| X1 | Cấu hình Wi-Fi (Wi-Fi provisioning / Wi-Fi manager) | Nút yêu cầu chế độ cấu hình; nhập SSID/mật khẩu, lưu, khởi động lại; mạng sai thì đầu ra vẫn an toàn và cấu hình lại được | Sơ đồ trạng thái, code, kết quả 4 ca (không nộp mật khẩu) |
| A8, A9 | Timer phần cứng | Timer tạo sự kiện định kỳ; đo chu kỳ, phân biệt với `millis()` | Code cấu hình timer, log chu kỳ, phiên bản API |
| D2 | Máy trạng thái và an toàn khi lỗi (fail-safe) | Thử DỪNG/CHẠY/LỖI, hết thời gian, đầu vào lỗi; chỉ rõ ưu tiên dừng | Sơ đồ trạng thái, bảng ca thử |

## Chuẩn bị

**Phần cứng:** ESP32 DevKit, 1–2 LED + điện trở hạn dòng, nút nhấn (nối GPIO → GND, dùng `INPUT_PULLUP`). Không nối động cơ/bơm vào GPIO.

**Trong repo:**

- [vidu3/](../../vidu3/) và [firmware/](../../firmware/) – trang `/ctrl`: máy bơm PWM với máy trạng thái DỪNG/CHẠY/LỖI, ngắt ngoài có chống dội, giả lập dội nút, thử "CPU bận", timer phần cứng so với `millis()`. Code trong `firmware/src/main.cpp`: `updateState()`, `pumpWrite()`, `ctrlFrom()`, `onButton()` (ISR), `simTask()`, `cpuBusyTest()`, `onTimer()`; hằng số trong `firmware/src/config.h` (`RUN_LIMIT_S`, `COOLDOWN_S`, `FAULT_HOLD_MS`, `PIN_BUTTON`, `TIMER_MS`).
- Hướng dẫn thí nghiệm timer: [firmware/docs/huong-dan-timer-vs-millis.md](../../firmware/docs/huong-dan-timer-vs-millis.md).
- Đề bài gốc dạng PDF (bản trước, cùng nội dung chính): [firmware/docs/TH03-de-bai_QQHXCo4.pdf](../../firmware/docs/TH03-de-bai_QQHXCo4.pdf).
- Khác biệt chân giữa bo rev 1.0.1 và firmware bài lab (IN1 máy bơm, nút nhấn): [docs/wiring.md](../wiring.md#board-vs-firmware-differences-read-first).

## Kiến thức cần nắm

- **Mạch công suất:** GPIO chỉ cho vài mA ở 3,3 V. LED báo trên nhà kính qua transistor; máy bơm qua cầu H A4950 với nguồn `VDC`. Máy bơm trong firmware kích **mức thấp** (`PIN_PUMP_B` LOW = chạy), nên duty được đảo.
- **Trạng thái khởi động phải an toàn:** cấp nguồn khi chưa nạp code điều khiển tải thì tải không được tự chạy.
- **ISR:** đánh dấu `IRAM_ATTR`, chỉ tăng biến `volatile` hoặc đặt cờ. Không `Serial.print`, không `delay`, không kết nối mạng trong ISR.
- **`delay` / `millis()` / timer phần cứng** là ba kỹ thuật khác nhau. Timer phần cứng (ESP32: 80 MHz chia 80 → 1 MHz) đều hơn vì không phụ thuộc vòng `loop()`. API timer khác nhau giữa các phiên bản Arduino-ESP32 (2.x: `timerBegin(n, 80, true)`; 3.x đổi chữ ký hàm): tra đúng phiên bản trong `platformio.ini`.
- **Fail-safe** là đưa hệ về trạng thái an toàn **đã xác định** khi có lỗi; với máy bơm là tắt tải, nhưng không phải mọi cơ cấu đều "tắt là an toàn".
- **Ưu tiên dừng:** LỖI hoặc hết giờ luôn đưa về trạng thái an toàn và không bị lệnh CHẠY ghi đè. Tách *yêu cầu chạy* khỏi *quyền được chạy*.

## Các bước thực hiện

1. **Xác định đường điều khiển.** Dùng bảng chân TH01, chọn LED đỏ hoặc MOTOR1 trên nhà kính để giải thích: GPIO → linh kiện trung gian (ghi loại) → tải, nguồn tải. Ghi riêng chân, nguồn, linh kiện của **kit** sẽ dùng để thử.
2. **Kiểm trạng thái khởi động.** Cấp nguồn cho kit khi chưa có code điều khiển tải: tải có tự sáng/chạy không? Nếu có, sửa mạch trước khi làm tiếp.
3. **PWM ba mức.** Dùng LEDC cho LED thử ở 0 %, 50 %, 100 %, ghi quan sát (độ sáng, nhấp nháy ở tần số thấp). Trên nhà kính, trang `/ctrl` cho đổi `duty` 1–100 % và tần số PWM của máy bơm; chỉ chạy tải thật khi đường điều khiển đã được người hướng dẫn kiểm.
4. **Thí nghiệm ngắt ngoài và dội nút.** ISR chỉ tăng bộ đếm. Bấm nút 10 lần rõ ràng, so số lần ISR chạy với 10 lần bấm thật, **trước và sau** khi thêm chống dội theo thời gian. Bấm trong lúc chương trình bận (đọc cảm biến liên tục) để xác nhận ISR vẫn ghi nhận. Tham khảo `onButton()` và nút "⏳ CPU bận 5 s" trên trang `/ctrl`.
5. **Thí nghiệm timer phần cứng.** Tạo sự kiện định kỳ (ví dụ 100 ms) bằng timer; phần xử lý nằm ngoài ISR. Ghi chu kỳ khi rảnh và khi có tác vụ khác, so với bản `millis()` của TH02. Làm theo thí nghiệm A và B trong [huong-dan-timer-vs-millis.md](../../firmware/docs/huong-dan-timer-vs-millis.md) nếu dùng nhà kính hoặc firmware của repo.
6. **Máy trạng thái DỪNG / CHẠY / LỖI.** Viết `updateState()` gọi mỗi vòng lặp, chỉ dùng mốc `millis()`. Ví dụ trên LED thử: nhấn chạy thì sáng, sau 5 s tự tắt; yêu cầu dừng hoặc đầu vào lỗi phải được xử lý ngay cả khi đang chạy. Quy tắc tham khảo (giống `firmware`):
   1. CHẠY + đầu vào lỗi (cảm biến lỗi, lệnh sai định dạng) → LỖI, tắt tải ngay.
   2. CHẠY quá giới hạn thời gian → DỪNG, bắt đầu thời gian nghỉ.
   3. LỖI đã hết lỗi và ở LỖI đủ lâu → DỪNG.
   4. Lệnh dừng: CHẠY → DỪNG. Lệnh chạy chỉ nhận khi đang DỪNG, hết thời gian nghỉ, cảm biến tốt.

   Giá trị 5 s chỉ là ca thử trên kit; giới hạn cho tải thật chọn theo thiết bị (firmware dùng 15 s chạy, 10 s nghỉ cho bơm mô hình).
7. **Cấu hình Wi-Fi bằng nút.** Ví dụ: giữ nút 3 s → vòng chính đưa đầu ra về an toàn, mở chế độ cấu hình (ví dụ ESP32 phát Wi-Fi riêng và trang nhập SSID/mật khẩu), lưu vào bộ nhớ không mất (`Preferences`), khởi động lại và kết nối. Đo thời gian giữ và chống dội **ngoài** ISR (có thể đọc nút định kỳ, không bắt buộc ngắt). Có giới hạn chờ và đường thoát khi kết nối thất bại; điều khiển không bị treo. Repo **chưa** có sẵn phần này: firmware đọc Wi-Fi từ `secrets.h` và luôn phát Wi-Fi riêng (`AP_SSID` trong `config.h`). Phần này chuẩn bị kết nối cho TH04.
8. **Bảng ca thử.** Mỗi ca ghi đầu vào, trạng thái ban đầu, kết quả mong đợi, kết quả thực tế, log/video:

   | Ca | Đầu vào | Mong đợi | Thực tế | Đạt |
   |---|---|---|---|---|
   | Bật/tắt bình thường | nhấn chạy, rồi nhấn dừng | CHẠY → DỪNG ngay | | |
   | Hết thời gian | nhấn chạy, chờ | tự về DỪNG sau giới hạn | | |
   | Đầu vào lỗi khi đang chạy | giả lập lỗi cảm biến / lệnh sai | LỖI, tải tắt ngay | | |
   | Khởi động lại khi đang chạy | reset kit | khởi động ở DỪNG, tải tắt | | |
   | Wi-Fi đúng / mật khẩu sai / khởi động lại / vào lại chế độ cấu hình | … | … | | |

   Ghi rõ mô phỏng hay kit thật; mô phỏng không xác nhận dội nút, độ chính xác thời gian hay dòng tải.

## Kiểm tra / minh chứng

- [ ] Sơ đồ đấu kit và giải thích đường điều khiển trên nhà kính.
- [ ] Bảng PWM ba mức và quan sát.
- [ ] Bảng số lần bấm / số sự kiện trước và sau chống dội; ca CPU bận.
- [ ] Log chu kỳ timer phần cứng và `millis()`, khi rảnh và khi bận.
- [ ] Sơ đồ trạng thái DỪNG/CHẠY/LỖI và bảng ca thử đủ ba ca chính + khởi động lại.
- [ ] Sơ đồ trạng thái cấu hình Wi-Fi và kết quả 4 ca, đã che thông tin mạng.

**Câu hỏi trả lời cá nhân**

1. Chọn MOTOR1 hoặc LED đỏ trên nhà kính: nêu GPIO, linh kiện điều khiển, đầu ra và nguồn tải.
2. Mô tả điều kiện chuyển DỪNG → CHẠY → LỖI và cách trở lại DỪNG.
3. Kết quả ba ca: bình thường, quá thời gian, dữ liệu lỗi.
4. Kết quả ngắt ngoài, timer phần cứng, PWM. ISR làm gì, phần nào xử lý bên ngoài?
5. Nút nhấn yêu cầu cấu hình Wi-Fi thế nào? Việc nào nằm ngoài ISR? Khi sai mật khẩu hoặc khởi động lại, thiết bị và đầu ra ở trạng thái nào?
6. Em trực tiếp làm phần nào?

## Sản phẩm nộp

`bai-03/`: `firmware/` (GPIO, PWM, ngắt, timer, máy trạng thái, cấu hình Wi-Fi), `docs/` (sơ đồ trạng thái, sơ đồ đấu), `tests/` (bảng ca thử, log, liên kết video), `README.md`, `CONTRIBUTIONS.md`. Không nộp SSID/mật khẩu thật.

## Câu hỏi mở rộng

- Watchdog (bộ giám sát chương trình) giúp gì nếu `loop()` bị treo khi máy bơm đang CHẠY? Thiết kế một phép thử.
- Firmware giữ một chân IN của A4950 ở LOW và PWM chân còn lại. Đọc datasheet A4950: chế độ này là "coast" hay "brake" khi tắt? Có ảnh hưởng gì với bơm?
- Ghi trạng thái CHẠY vào flash để "tiếp tục sau khi mất điện" có an toàn không? Vì sao firmware khởi động ở DỪNG?

## Lỗi thường gặp

- In `Serial` hoặc `delay` trong ISR; ESP32 bị reset do watchdog ngắt.
- Biến dùng chung giữa ISR và `loop()` không khai báo `volatile`.
- Chống dội bằng `delay()` trong vòng chính, làm mất khả năng dừng kịp thời.
- Lệnh CHẠY ghi đè trạng thái LỖI.
- Dùng API timer của Arduino-ESP32 3.x với nền 2.x (hoặc ngược lại) – lỗi biên dịch.
- Dùng GPIO34–39 cho nút mà không có điện trở kéo lên ngoài (các chân này không có kéo lên nội); dùng chân strapping (GPIO0/2/12/15) làm đầu ra tải.
- Nạp firmware bài lab lên bo rev 1.0.1 mà không sửa `PIN_PUMP_A` (bo vẽ IN1 ở GPIO5, firmware dùng GPIO15).
- Đưa mật khẩu Wi-Fi vào repo hoặc ảnh chụp màn hình.
