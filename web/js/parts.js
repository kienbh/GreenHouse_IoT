// Bảng tra chi tiết CAD (tên node trong GLB) -> nhãn, bước lắp ráp, hướng tách rời (exploded view).
// Tên node lấy từ cây lắp ghép SolidWorks (smart_farm_lap_ghep.STEP), đã chuẩn hóa ký tự lỗi.
export const STEPS = [
  { title: 'Tổng thể (overview)', cap: 'Nhà kính mini hoàn chỉnh: khung nhôm định hình, vách và mái mica trong, khu trồng cây, hộp điều khiển và cụm tưới.' },
  { title: '1. Đế và khung nhôm', cap: 'Lắp đế nhà kính (base plate) rồi dựng khung nhôm định hình 2020 (aluminium extrusion frame) bằng ke góc và vít M4.' },
  { title: '2. Bo mạch và nguồn', cap: 'Đặt bo mạch điều khiển ESP32 + Arduino UNO (controller PCB), hộp pin (battery pack) và các đầu cắm USB / jack nguồn DC (power connectors).' },
  { title: '3. Vách hộp mạch, màn hình, cảm biến', cap: 'Dựng vách ngăn hộp mạch (electronics partition), gắn màn hình LCD I2C (display), cảm biến nhiệt ẩm DHT11 (temperature/humidity sensor), mạch cảm biến mưa và nắp mica.' },
  { title: '4. Quạt và bộ sưởi', cap: 'Lắp 2 quạt thông gió (ventilation fans) lên vách bằng vít M3 và bộ sưởi PTC (PTC heater) trên cọc đồng (brass standoffs) ngay sau quạt.' },
  { title: '5. Máy bơm, bình nước, ống tưới', cap: 'Đặt bình chứa nước (water tank), máy bơm (pump) và đi ống tưới (irrigation tubing) tới hai chậu cây.' },
  { title: '6. Chậu cây', cap: 'Đặt hai chậu cây (plant pots) vào khu trồng. Trong chế độ Tính năng, cây được thay bằng cây cà chua mô phỏng (tomato plant).' },
  { title: '7. Thanh đèn LED', cap: 'Lắp thanh đèn LED trồng cây (LED grow bar) lên thanh nhôm nóc, chiếu thẳng xuống tán cây.' },
  { title: '8. Vách và mái mica', cap: 'Đóng các vách mica trong (acrylic side walls), tấm mái dốc (sloped roof panels) và tấm cảm biến mưa (rain sensor plate) trên mái.' },
];

// [tiền tố tên, nhãn, bước, hướng tách (x,y,z), khoảng tách (m), mô tả]
const T = [
  ['0_De_nha', 'Đế nhà kính (base plate)', 1, [0, -1, 0], 0.06, 'Tấm đế đỡ toàn bộ khung và thiết bị.'],
  ['frame', 'Khung nhôm định hình 2020 (aluminium profile frame)', 1, [0, 0, 0], 0, 'Thanh nhôm 20×20 mm, nối bằng ke góc.'],
  ['LCF6-2020-400', 'Thanh nhôm nóc 2020 (ridge profile)', 1, [0, 1, 0], 0.08, 'Thanh nóc đỡ mái và thanh LED.'],
  ['mái nhà', 'Giá đỡ mái (roof bracket)', 1, [0, 1, 0], 0.08, 'Tấm tam giác đỡ hai mái dốc.'],
  ['oc_M4', 'Vít M4 lục giác (M4 hex socket screw)', 1, [0, 0, 0], 0.05, 'Vít JIS B 1174 M4×8 bắt ke góc.'],
  ['22_mach_dien_PCB', 'Bo mạch điều khiển (controller PCB: ESP32 + Arduino UNO)', 2, [0, 1, 0.6], 0.16, 'ESP32 nối Wi-Fi/MQTT, UNO đọc DHT11 và giao tiếp I2C; có driver động cơ, RS485.'],
  ['farm_house', 'Linh kiện trên bo mạch (PCB components)', 2, [0, 1, 0.6], 0.19, 'Driver động cơ DC (bơm/quạt), kênh LED, buzzer, LED đỏ/xanh, cổng I2C cho LCD/OLED.'],
  ['24_USB-B', 'Đầu cáp USB-B (USB-B plug)', 2, [0, 0.4, 1], 0.2, 'Cáp nạp chương trình Arduino UNO.'],
  ['25_micro', 'Đầu micro-USB (micro-USB plug)', 2, [0, 0.4, 1], 0.2, 'Cáp nạp / cấp nguồn ESP32.'],
  ['26_DC', 'Jack nguồn DC 5.5×2.5 (DC power plug)', 2, [0, 0.4, 1], 0.2, 'Nguồn 12 V cho bơm, quạt, sưởi.'],
  ['12_pin', 'Hộp pin (battery pack)', 2, [-0.5, 0.6, 0.6], 0.16, 'Nguồn dự phòng.'],
  ['5_vach_ngan_mach', 'Vách ngăn hộp mạch (electronics partition)', 3, [-0.4, 1, 0.3], 0.14, 'Tách khu điện tử khỏi khu tưới ẩm.'],
  ['mica 2', 'Nắp mica hộp mạch (acrylic cover)', 3, [0, 1, 0], 0.2, 'Che bụi và nước cho bo mạch.'],
  ['17_man_hinh_oled', 'Màn hình LCD 16×2 I2C (display)', 3, [-0.3, 0.6, -1], 0.12, 'Dòng 1 "Welcome to BCSE!", dòng 2 nhiệt độ / độ ẩm.'],
  ['DHT11', 'Cảm biến nhiệt ẩm DHT11 (temperature/humidity sensor)', 3, [0.4, 1, 0], 0.14, 'UNO đọc DHT11 ở chân D8 rồi gửi cho ESP32 qua I2C.'],
  ['nap', 'Nắp che cảm biến (sensor cap)', 3, [0.4, 1, 0], 0.18, ''],
  ['9.1_mach_cam_bien_mua', 'Mạch cảm biến mưa (rain sensor module)', 3, [-0.4, 1, 0], 0.12, 'Đọc tấm cảm biến mưa trên mái (ADC).'],
  ['10_Quat_thong_gio', 'Quạt thông gió (ventilation fan)', 4, [0, 0, 1], 0.16, 'Quạt DC 50 mm qua driver động cơ. Trên bản thật, LED xanh (ledG) đại diện cho quạt.'],
  ['oc_M3', 'Vít M3 (M3 screw)', 4, [0, 0, 1], 0.22, 'Vít JIS B 1174 M3×6 bắt quạt.'],
  ['29_Cum_quat_heater', 'Bộ sưởi PTC + cọc đồng (PTC heater on brass standoffs)', 4, [0, 1, 0.5], 0.14, 'Sưởi ấm khi trời lạnh, quạt chạy chậm để đối lưu. Luật sưởi là đề xuất, firmware chưa có.'],
  ['7.0_may_bom', 'Máy bơm + ống tưới (pump & tubing)', 5, [0.5, 0.6, 0.6], 0.16, 'Máy trạng thái DỪNG/CHẠY/LỖI, chạy tối đa 15 s rồi nghỉ 10 s.'],
  ['13_Binh_nuoc', 'Bình chứa nước (water tank)', 5, [1, 0.3, 0.3], 0.16, 'Mực nước là ước lượng mô phỏng.'],
  ['B10-Montaj', 'Chậu cây (plant pot)', 6, [0, 1, -0.6], 0.2, 'Hai chậu cây trong khu trồng.'],
  ['thanh led', 'Thanh đèn LED trồng cây (LED grow bar)', 7, [0, 1, 0], 0.14, 'Hai kênh dải LED, bật/tắt/nháy (ledArray 0/1/2).'],
  ['1_tuong_ben_canh_cay', 'Vách mica phía khu cây (acrylic side wall)', 8, [0, 0, -1], 0.22, ''],
  ['1_tuong_ben_canh_mach', 'Vách mica phía hộp mạch (acrylic side wall)', 8, [0, 0, 1], 0.26, ''],
  ['2_tuong_mai_mat_truoc', 'Vách đầu hồi (gable wall)', 8, [1, 0, 0], 0.22, ''],
  ['3_mai_nha_mo_cay', 'Tấm mái mica (acrylic roof panel)', 8, [0, 1, 0], 0.22, ''],
  ['9.0_tam_cam_bien_mua', 'Tấm cảm biến mưa (rain sensor plate)', 8, [0, 1, 0], 0.3, 'Phát hiện mưa trên mái.'],
];
// GLTFLoader làm sạch tên node (khoảng trắng -> "_", bỏ ký tự . : / [ ]) nên so khớp theo dạng đã làm sạch
const clean = (s) => s.replace(/\s/g, '_').replace(/[\[\]\.:/]/g, '');
export function partInfo(name) {
  for (const [p, label, step, dir, dist, desc] of T) if (name.startsWith(clean(p)) || name.startsWith(p)) return { label, step, dir, dist, desc, key: p };
  return { label: name, step: 1, dir: [0, 1, 0], dist: 0.1, desc: '', key: name };
}
export const PANEL_KEYS = ['1_tuong', '2_tuong', '3_mai', 'mica 2'];
