# Nhà kính IoT: mô phỏng 3D trên web (3D web demo)

**Live:** https://kienbh.github.io/GreenHouse_IoT/

Trang tĩnh (static site) gồm ba chế độ, chạy hoàn toàn trên trình duyệt, không cần máy chủ riêng:

| Chế độ | Nội dung |
|---|---|
| **Lắp ráp (Assembly)** | Mô hình CAD thật của nhà kính (chuyển từ STEP), xem tách rời (exploded view), lắp từng bước 8 bước có chú thích, bấm vào chi tiết để xem tên, bật/tắt vách trong suốt. |
| **Tính năng (Features)** | Mô hình thời tiết + giờ trong ngày điều khiển nhiệt độ, độ ẩm, độ ẩm đất, ánh sáng. Luật tự động bật quạt, máy bơm (dòng nước chạy trong ống, mực bình giảm), bộ sưởi PTC, đèn LED trồng cây, LED đỏ + buzzer cảnh báo. Có cây cà chua mô phỏng lớn dần theo ngày, camera giám sát (picture-in-picture) đếm quả chín, biểu đồ và nhật ký. |
| **Bản sao số (Digital twin)** | Cùng cảnh 3D, gắn với dữ liệu sống: mặc định là bộ mô phỏng tích hợp. Cũng có thể nối broker MQTT thật qua WebSocket để nhận telemetry và gửi lệnh. |

![Lắp ráp](media-shots/assembly.gif)
![Tính năng: cà chua lớn dần, bơm, quạt, sưởi](media-shots/features.gif)

## Chạy trên máy

```bash
npx serve web          # rồi mở http://localhost:3000
# hoặc: python3 -m http.server -d web 8000
```

Mọi đường dẫn đều là đường dẫn tương đối, nên trang chạy được trên GitHub Pages ở thư mục con (ví dụ `https://<user>.github.io/GreenHouse_IoT/web/`).
Three.js r170 và MQTT.js 5 đã được để sẵn trong `vendor/`, nên trang chạy được cả khi không có mạng.
Có thể mở thẳng một chế độ bằng tham số `?mode=assembly|features|twin`.

## Cấu trúc

```
web/
  index.html          giao diện, 3 tab
  css/app.css         giao diện tối xanh lá, co giãn được trên điện thoại
  js/main.js          cảnh 3D, lắp ráp, hiển thị trạng thái, camera giám sát, vòng lặp
  js/parts.js         bảng chi tiết CAD -> nhãn tiếng Việt, bước lắp, hướng tách rời
  js/sim.js           mô hình nhiệt / ẩm / đất / ánh sáng + luật tự động
  js/tomato.js        cây cà chua thủ tục (procedural): thân, lá, hoa, quả xanh -> đỏ
  js/chart.js         biểu đồ canvas nhỏ
  js/twin.js          nguồn dữ liệu: bộ mô phỏng hoặc MQTT qua WebSocket
  models/greenhouse.glb   mô hình CAD (meshopt), khoảng 3,2 MB
  vendor/             three.js, MQTT.js (giấy phép MIT)
  media-shots/        ảnh chụp và GIF minh họa
```

## Mô hình 3D được tạo thế nào

Nguồn: `smart_farm_lap_ghep.STEP` (SolidWorks, 50 MB, 64 chi tiết cấp 1).

1. Chuyển STEP sang GLB bằng `app/tools/step-to-glb.mjs` (occt-import-js, giữ cây lắp ghép, tên và màu CAD), dung sai `linearDeflection = 0.002`: 478 nghìn tam giác, 11 MB.
2. Hậu xử lý bằng glTF-Transform (`tools/glb-postprocess.mjs`): gộp các lưới con của mỗi chi tiết cấp 1 thành một node (giữ tên chi tiết, để bấm chọn và lắp từng bước), tách chậu khỏi lá trong cụm cây, giản lược lưới (meshoptimizer, tỉ lệ 0,5, sai số 0,001), rồi nén meshopt. Kết quả: 260 nghìn tam giác, **3,2 MB**.

## Luật tự động trong mô phỏng

| Thiết bị | Luật | Nguồn |
|---|---|---|
| Quạt thông gió (LED xanh `ledG`) | bật khi t ≥ 30 °C, tắt khi t ≤ 28 °C, hai lệnh cách nhau tối thiểu 10 s | giống `app/rules.js` |
| Máy bơm | máy trạng thái `DUNG / CHAY / LOI`, chạy tối đa 15 s rồi nghỉ 10 s, lỗi khi bình cạn | giống firmware (`RUN_LIMIT_S`, `COOLDOWN_S`) |
| Tưới theo độ ẩm đất | đất < 35 % thì tưới, ≥ 55 % thì dừng | **đề xuất** |
| Bộ sưởi PTC | bật khi t ≤ 18 °C, tắt khi t ≥ 20 °C, quạt chạy chậm để đối lưu, không sưởi khi quạt đang làm mát hoặc đang khóa an toàn | **đề xuất** |
| Đèn LED trồng cây (`ledArray`) | 6h–20h, khi ánh sáng < 40 % | **đề xuất** |
| Cảnh báo (LED đỏ `ledR` + buzzer) | t ≥ 38 °C, t ≤ 10 °C, bình < 15 % hoặc bơm lỗi | **đề xuất** |

Các ngưỡng chỉ để minh họa thuật toán, không phải khuyến nghị nông học. Mô hình nhiệt, ẩm và tăng trưởng cây là mô phỏng giáo dục đơn giản, không phải số đo thật.

## Bản sao số và MQTT

Chọn *MQTT broker qua WebSocket*, nhập URL (`ws://` hoặc `wss://`; trang https chỉ nối được `wss://`), tiền tố topic (mặc định `vju/nhakinh/esp32-01`), tên đăng nhập và mật khẩu. Thông tin chỉ dùng trong phiên đang mở, không lưu vào localStorage hay cookie. Mật khẩu bị xóa khỏi ô nhập ngay khi bấm Kết nối. Mã nguồn không chứa sẵn địa chỉ broker hay tài khoản nào.

Broker phải bật cổng WebSocket (ví dụ Mosquitto: `listener 9001` + `protocol websockets`).

| Topic | Chiều | Dùng thế nào |
|---|---|---|
| `<prefix>/status` | nhận | `online` / `offline` (LWT) |
| `<prefix>/telemetry` | nhận | JSON của firmware: `t, h, valid, ledR, ledG, ledArray, song, pump.st, lock, fan.by`… Bản ghi gửi bù (`replay`) bị bỏ qua |
| `<prefix>/event`, `<prefix>/ack` | nhận | nhật ký sự kiện, xác nhận lệnh (`cmd_id`, `status`, `reason`) |
| `<prefix>/cmd` | gửi | `{"cmd_id","src":"web3d", ...}` với các khóa của firmware: `ledR, ledG, ledArray, pump, lock` |
| `<prefix>/heater` | nhận | **đề xuất**: `1`/`0` hoặc `{"on":1}` |

Ánh xạ sang cảnh 3D: `ledG = 1` thì quạt quay, `pump.st = "CHAY"` thì nước chạy trong ống, `"LOI"` thì máy bơm nháy đỏ, `ledArray` 1/2 thì đèn LED sáng hoặc nháy, `ledR` thì LED đỏ, `song ≥ 0` thì buzzer.

Các trường **đề xuất, firmware hiện tại chưa có**: `soil`, `light`, `tank`, `heater`, `fanSpeed` trong telemetry, khóa lệnh `heater`, và topic `<prefix>/heater`. Bộ sưởi đã có trong bản CAD (cụm `29_Cum_quat_heater`) nhưng chưa được điều khiển trong firmware: đây là đề xuất cho bài mở rộng. Khi broker không gửi các trường này, bảng trạng thái hiện "—".

## Giới hạn đã biết

- Đường nước chạy trong ống được vẽ gần đúng theo ống CAD. Vị trí đèn báo đỏ/xanh, buzzer trên bo mạch và camera giám sát là minh họa (camera không có trong bản CAD gốc).
- Cây cà chua, khung phát hiện quả và chỉ số "lá khỏe" trong camera giám sát là hiệu ứng mô phỏng, không có mô hình thị giác máy tính thật.
- Mô hình có khoảng 260 nghìn tam giác. Khi kiểm thử bằng Chromium không giao diện, chỉ dựng hình bằng phần mềm (SwiftShader, không GPU), trang đạt khoảng 10–12 khung hình/giây. Trên máy có GPU thật, tốc độ sẽ cao hơn nhiều nhưng chưa được đo. Điện thoại yếu có thể bị giật.

## Bản quyền

Mô hình CAD © các tác giả dự án Nhà kính IoT (VJU BCSE). Mã nguồn web: giấy phép MIT. Three.js và MQTT.js: giấy phép MIT (xem `vendor/*/LICENSE*`).
