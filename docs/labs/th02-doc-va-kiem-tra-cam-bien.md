# TH02 · Đọc và kiểm tra cảm biến

Tuần 2 · Đọc số đo, phát hiện dữ liệu lỗi, so sánh trước/sau lọc · Môi trường: Wokwi hoặc kit ESP32 riêng; cách B đo 24 giờ bằng phần cứng thật.

[← TH01](th01-doc-mach-va-ve-he-thong.md) · [Danh sách 10 bài](README.md) · [TH03 →](th03-dieu-khien-thiet-bi-an-toan.md)

## Mục tiêu

- Đọc nhiệt độ/độ ẩm theo chu kỳ, ghi dữ liệu có thời gian, đơn vị và trạng thái hợp lệ; số đo lỗi ghi là lỗi, **không** thay bằng 0.
- Lấy mẫu định kỳ bằng mốc thời gian (non-blocking) mà vẫn xử lý được nút/lệnh.
- Đọc và quy đổi ADC; quét và dùng bus I2C.
- Chọn bộ lọc (filter), so sánh tín hiệu gốc và đã lọc, nhận xét độ trễ.

Chọn một trong hai cách:

- **Cách A – đo ngắn:** thử trên Wokwi hoặc kit riêng tại buổi thực hành, ít nhất 30 mẫu.
- **Cách B – đo thực tế 24 giờ:** ESP32 + cảm biến riêng đặt cố định, ghi liên tục ít nhất 24 giờ, báo cáo ở buổi kế tiếp.

Dữ liệu mô phỏng dùng để kiểm thuật toán, không gọi là số đo môi trường thực.

## Kỹ năng

| Mã | Kỹ năng | Kiểm thế nào | Minh chứng |
|---|---|---|---|
| A2 | Đọc và quy đổi ADC | Đọc biến trở/cảm biến tương tự, quy đổi số ADC sang đại lượng đã khai báo, nhận ra giới hạn dải đo | Code, CSV số thô và giá trị quy đổi |
| A5 | Quét và dùng bus I2C | Khai báo SDA/SCL theo kit, quét địa chỉ, đọc một cảm biến hoặc giao tiếp với màn hình | Pin map, log quét/trao đổi I2C |
| A8 | Lập lịch không chặn | Lấy mẫu định kỳ bằng mốc thời gian, vẫn xử lý được nút/lệnh; ghi khoảng cách giữa các mẫu | Log timestamp, phép thử có tác vụ khác chạy cùng |
| C2 | Lọc dữ liệu | Chọn bộ lọc và tham số; so sánh gốc/lọc, nhận xét độ trễ | Biểu đồ, code chạy lại được |
| C3, C4 | Biểu diễn số đo và dữ liệu lỗi | Ghi thời gian, đơn vị, trạng thái; phân biệt `null` với 0 | CSV/log cả lúc bình thường và lúc cảm biến lỗi |

## Chuẩn bị

**Phần cứng (kit riêng):** ESP32 DevKit, cảm biến nhiệt độ/độ ẩm (DHT11/DHT22/AHT20…), biến trở 10 kΩ, một thiết bị I2C (cảm biến, LCD hoặc OLED), nút nhấn, dây nối. Với cách B: nguồn ổn định, dây nối chắc, PC không tự ngủ (hoặc ghi vào thẻ nhớ).

**Phần mềm:** PlatformIO, Python 3 + pandas + matplotlib.

**Trong repo:**

- [vidu3/](../../vidu3/) – ví dụ gốc: trang `/data` ghi dữ liệu bằng `millis()` vào LittleFS (còn sau mất điện), biểu đồ, bộ lọc trung vị (median) / trung bình trượt (moving average) / EMA, giả lập lỗi cảm biến và gai nhiễu, xuất CSV. Code ở `vidu3/src/main.cpp` (các hàm `updateSensor`, `logSample`, `updateLogger`) và `vidu3/src/datapage.h` (hàm `filt`, `buildCsv`).
- [firmware/uno_dht/](../../firmware/uno_dht/) – Uno đọc DHT11 và làm I2C slave địa chỉ `0x08`, trả 4 byte (nhiệt độ ×10, độ ẩm ×10; `0x7FFF` = lỗi). Đây là một ví dụ I2C thật trên nhà kính.
- [docs/wiring.md](../wiring.md) – trên bo nhà kính, biến trở `RV1` nối GPIO39 (`ADC_IN`), bus I2C ở GPIO33/32.

## Kiến thức cần nắm

- **ADC:** chuyển điện áp thành số (ESP32: 12 bit, 0–4095). Số ADC chưa phải nhiệt độ hay độ ẩm; cần công thức quy đổi và biết dải đo. ADC của ESP32 không tuyến tính ở hai đầu dải.
- **I2C:** hai dây SDA (dữ liệu) và SCL (xung nhịp), mỗi thiết bị có địa chỉ 7 bit. Quét địa chỉ trước khi đọc. DHT11 **không** dùng ADC hay I2C: nó dùng một đường dữ liệu số theo định thời riêng.
- **Lập lịch không chặn:** `if (millis() - last >= PERIOD) { last += PERIOD; … }` thay cho `delay()`. Đây là lập lịch phần mềm, **chưa** phải ngắt timer phần cứng (làm ở TH03).
- **Dữ liệu có ngữ cảnh:** mỗi dòng có thời gian, mã lần khởi động (boot), số thứ tự mẫu, giá trị, đơn vị, cờ hợp lệ, lý do lỗi. Thiếu giá trị thì để trống / `null`.
- **Lọc:** trung bình trượt N mẫu làm mượt nhưng trễ khoảng (N−1)/2 mẫu; trung vị loại gai đơn lẻ tốt; EMA nhẹ, có tham số α. Lọc **không** sửa được sai lệch hiệu chuẩn (calibration).

## Các bước thực hiện

1. **Chọn môi trường và ghi pin map.** Ghi đúng cảm biến và chân của kit/Wokwi. Đối chiếu riêng với nhà kính: DHT11 ở `J1` → `DATA_RH` (xem bảng chân TH01). Không cần cắm vào nhà kính.
2. **Đọc cảm biến theo chu kỳ không chặn.** Viết chương trình đọc nhiệt độ/độ ẩm với chu kỳ phù hợp cảm biến (DHT11 ≥ 1 s). In mỗi mẫu dạng CSV:
   ```
   boot,seq,ms,t_c,h_pct,valid,error
   3,41,82011,27.4,61,1,
   3,42,84011,,,0,timeout
   ```
   Tham khảo cách `vidu3` làm: `updateLogger()` gọi trong `loop()`, so mốc `millis()`, ghi mẫu lỗi với `valid=0` thay vì 0.
3. **Thử lỗi cảm biến.** Rút dây DATA (hoặc dùng nút giả lập lỗi trên trang `/data` của `vidu3`) và ghi lại các dòng lỗi. Kiểm tra CSV không có số 0 giả.
4. **Thí nghiệm lập lịch.** Viết hai phiên bản: (a) dùng `delay()` dài; (b) dùng mốc `millis()`. Trong cả hai, đọc nút nhấn và đếm số lần nhấn được ghi nhận. Ghi ít nhất 30 mẫu, tính khoảng cách giữa các mẫu (trung bình, lớn nhất) và số lần nhấn bị bỏ sót.
5. **ADC.** Nối biến trở vào một chân ADC của kit (trên nhà kính: `RV1` ở GPIO39). Ví dụ tối thiểu:
   ```cpp
   const int PIN_POT = 39;                       // đổi theo kit
   void loop() {
     static uint32_t last = 0;
     if (millis() - last >= 500) {
       last += 500;
       int raw = analogRead(PIN_POT);            // 0..4095
       float v = raw * 3.3f / 4095.0f;           // quy đổi gần đúng, ghi rõ giả định
       Serial.printf("%lu,%d,%.3f\n", millis(), raw, v);
     }
   }
   ```
   Vặn hết hai đầu, ghi số thô ở 0 V và 3.3 V, nhận xét đoạn không tuyến tính.
6. **I2C.** Khai báo SDA/SCL theo kit (`Wire.begin(SDA, SCL)`), quét địa chỉ:
   ```cpp
   for (uint8_t a = 1; a < 127; a++) { Wire.beginTransmission(a); if (Wire.endTransmission() == 0) Serial.printf("I2C 0x%02X\n", a); }
   ```
   Sau đó đọc một thiết bị (cảm biến I2C, LCD hoặc OLED). Trên nhà kính, Uno trả lời ở `0x08` (xem `firmware/uno_dht/src/main.cpp`). Nếu chưa có thiết bị, thử trên Wokwi và ghi "chưa kiểm chứng phần cứng".
7. **Lọc và vẽ biểu đồ.** Dùng chuỗi mẫu hợp lệ, tính trung bình trượt 5 mẫu, vẽ gốc và lọc trên cùng trục thời gian:
   ```python
   import pandas as pd, matplotlib.pyplot as plt
   d = pd.read_csv("data/mau.csv")                       # cột: ms, t_c, valid, ...
   d.loc[d.valid == 0, "t_c"] = None                     # mẫu lỗi là thiếu, không phải 0
   d["t_ma5"] = d.t_c.rolling(5, min_periods=5).mean()
   plt.plot(d.ms / 1000, d.t_c, ".", alpha=.4, label="gốc")
   plt.plot(d.ms / 1000, d.t_ma5, label="trung bình trượt 5 mẫu")
   plt.xlabel("thời gian từ lúc khởi động (s)"); plt.ylabel("°C"); plt.legend(); plt.savefig("docs/loc.png", dpi=150)
   ```
   Có thể so thêm với bộ lọc trung vị và EMA trên trang `/data` của `vidu3` (chèn gai nhiễu rồi chọn "So sánh trước/sau lọc").
8. **(Cách B) Đo 24 giờ.** Chạy thử 30 mẫu và mở tệp kiểm tra trước. Ghi qua cổng nối tiếp vào PC, ví dụ `pio device monitor -b 115200 --filter time --filter log2file`. Ghi: giờ bắt đầu/kết thúc, nguồn thời gian (giờ nhận của PC nếu ESP32 chưa có giờ lịch), số mẫu dự kiến (chu kỳ 10 s → khoảng 8 640 mẫu/ngày), số mẫu thực tế, mẫu lỗi, khoảng thiếu, số lần khởi động lại. Đợt đo bị dừng thì ghi nguyên nhân và làm lại đợt liên tục đủ 24 giờ; **không** điền bù số liệu.

## Kiểm tra / minh chứng

- [ ] CSV gốc có thời gian, boot, seq, đơn vị, cờ hợp lệ, lý do lỗi; có cả dòng bình thường và dòng lỗi.
- [ ] Bảng so sánh hai phiên bản lập lịch: khoảng cách mẫu, số lần nhấn ghi nhận.
- [ ] CSV ADC số thô + giá trị quy đổi; log quét và trao đổi I2C với pin map.
- [ ] Biểu đồ gốc/lọc cùng trục, nhận xét độ mượt và độ trễ.
- [ ] (Cách B) CSV 24 giờ, ảnh bộ đo, báo cáo PDF ngắn.

**Câu hỏi trả lời cá nhân**

1. Em chọn A hay B? Ghi cảm biến, chân nối, chu kỳ. Đối chiếu với DHT11 ở `J1` trên nhà kính: nối GPIO nào, khác bộ riêng ở đâu?
2. Khi cảm biến lỗi, chương trình ghi gì? Dẫn một dòng log thật. (B: thời gian đo, số mẫu hợp lệ/lỗi, khoảng thiếu, lần khởi động lại.)
3. Em chọn bộ lọc nào, tham số bao nhiêu? Kết quả tốt hơn ở đâu, hạn chế ở đâu?
4. Dẫn log lấy mẫu và log I2C. So sánh bản không chặn với bản dùng chờ dài.
5. Em trực tiếp làm phần nào? Giải thích số ADC, dữ liệu lỗi và tác dụng của bộ lọc.

## Sản phẩm nộp

`bai-02/` trong repo nhóm:

- `firmware/` – code đọc cảm biến, ADC, I2C, hai phiên bản lập lịch.
- `data/` – CSV gốc (cả dữ liệu lỗi), CSV ADC.
- `docs/` – pin map, biểu đồ gốc/lọc, nhận xét.
- `README.md`, `CONTRIBUTIONS.md`.
- Cách B: CSV 24 giờ, ảnh bộ đo, báo cáo PDF gồm (1) thiết bị, chân nối, vị trí, chu kỳ; (2) thời gian, tổng mẫu, mẫu hợp lệ/lỗi, khoảng thiếu; (3) biểu đồ theo thời gian và so sánh gốc/lọc; (4) nhận xét, sự cố, giới hạn.

## Câu hỏi mở rộng

- Đặt hai cảm biến khác loại cạnh nhau trong 1 giờ. Chênh lệch có ổn định không? Đó là nhiễu hay sai lệch hiệu chuẩn?
- `vidu3` lưu mỗi mẫu vào flash ngay khi đo. Ước lượng số lần ghi mỗi ngày và hệ quả với tuổi thọ flash. Có cách nào giảm?
- Khi nào nên lọc trên thiết bị, khi nào nên giữ dữ liệu gốc và lọc ở dịch vụ?

## Lỗi thường gặp

- Ghi 0 khi cảm biến lỗi, làm biểu đồ có "rơi" giả về 0 °C.
- Đọc DHT11 nhanh hơn 1 lần/giây, nhận nhiều lỗi timeout.
- Dùng `delay()` trong vòng đọc, nút nhấn bị bỏ sót.
- Gọi `millis()` là "timer". Đây là lập lịch phần mềm; timer phần cứng làm ở TH03.
- Nối SDA/SCL theo chân mặc định của ví dụ mạng mà không khớp kit; quên điện trở kéo lên I2C.
- Lọc rồi xóa dữ liệu gốc. Luôn giữ cột gốc, thêm cột đã lọc.
- Coi `uptime` (thời gian từ lúc khởi động) là giờ lịch.
