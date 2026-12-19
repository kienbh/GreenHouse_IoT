# TH05 · Lưu và phân tích dữ liệu

Tuần 5 · Lưu lịch sử, truy vấn và vẽ biểu đồ · Môi trường: chỉ cần PC. Dữ liệu từ kit, thiết bị mô phỏng hoặc chương trình phát dữ liệu thử qua MQTT (ghi rõ nguồn).

[← TH04](th04-gui-du-lieu-qua-mqtt.md) · [Danh sách 10 bài](README.md) · [TH06 →](th06-giao-dien-giam-sat-dieu-khien.md)

## Mục tiêu

- Viết bộ thu nhận (collector) từ MQTT vào cơ sở dữ liệu (database) của nhóm; dữ liệu còn sau khi dịch vụ khởi động lại.
- Có quy tắc kiểm dữ liệu đầu vào: bản ghi hợp lệ, thiếu trường, số đo không hợp lệ, bản ghi trùng, bản ghi đến muộn.
- Truy vấn theo thiết bị và khoảng thời gian, xuất CSV, vẽ biểu đồ không biến dữ liệu thiếu thành 0.
- Tách và đo ảnh hưởng giữa ba loại tải: thu thập (ingest), truy vấn (query), vận hành/điều khiển (control).

## Kỹ năng

| Mã | Kỹ năng | Kiểm thế nào | Minh chứng |
|---|---|---|---|
| D5 | Lưu dữ liệu bền (time-series storage) | Truy vấn theo thiết bị/thời gian, đối chiếu sau khởi động lại | Schema, truy vấn, kết quả trước/sau |
| C3, C4 | Kiểm tra dữ liệu đầu vào | Quy tắc cho bản ghi sai, `null`, trùng, đến muộn | Mẫu đầu vào và kết quả chấp nhận/từ chối |
| C2 | Phân tích bằng Python | NumPy/pandas/Matplotlib so sánh số liệu gốc/lọc, nhận xét giới hạn | Script, dữ liệu gốc, biểu đồ |
| D4 | Tách thu thập, truy vấn và vận hành | Chạy truy vấn trong lúc thu thập; đo vòng điều khiển có bị ảnh hưởng | Sơ đồ service, log phép thử đồng thời |
| D0 | Cập nhật kiến trúc dữ liệu | Thêm DB và service vào sơ đồ; chỉ rõ nơi kiểm dữ liệu, nơi lưu | Sơ đồ cập nhật |

## Chuẩn bị

**Phần mềm:** broker của TH04, Node.js 22, `sqlite3` dòng lệnh, Python 3 + `paho-mqtt` + pandas + matplotlib.

**Trong repo:**

- [app/mqtt-store.js](../../app/mqtt-store.js) – lưu **nguyên văn mọi bản tin** vào `app/data/mqtt.sqlite`, bảng `mqtt_messages` (`id`, `received_at` UTC, `topic`, `payload` BLOB giữ nguyên byte, `qos`, `retain`, `dup`), chế độ WAL, `synchronous = FULL`. Test: [app/test/mqtt-store.test.js](../../app/test/mqtt-store.test.js).
- [app/server.js](../../app/server.js) – ngoài SQLite còn ghi CSV theo ngày `app/data/<thiết-bị>/telemetry-YYYY-MM-DD.csv`, tải qua `GET /api/csv/<thiết-bị>/telemetry?date=YYYY-MM-DD` (cần đăng nhập).
- `app/sim.sh` – nguồn dữ liệu khi chưa có ESP32.
- Truy vấn mẫu: [README.md → SQLite](../../README.md#data-storage-sqlite).

Hệ tham chiếu chọn cách **lưu thô trước, kiểm sau**: không bỏ bản tin nào, kể cả JSON lỗi. Bài này yêu cầu nhóm thêm **lớp kiểm dữ liệu** (bảng đã kiểm hoặc collector riêng) và ghi rõ quy tắc.

## Kiến thức cần nắm

- **Thời gian sự kiện và thời gian nhận:** `received_at` là lúc dịch vụ nhận; thời điểm đo nằm trong payload (`boot` + `up_ms`, hoặc `ts` khi thiết bị đã có giờ NTP). Bản tin gửi bù (TH09) đến muộn.
- **Khóa bản ghi:** (`device_id`, `boot`, `seq`) xác định duy nhất một lần đo, dùng để phát hiện trùng.
- **`null` khác 0:** bản ghi cảm biến lỗi vẫn lưu, cột số đo để trống, cờ `valid = 0`.
- **SQLite WAL:** cho phép đọc trong lúc ghi; `synchronous = FULL` đổi tốc độ lấy độ bền khi mất điện.
- **Ba loại tải:** thu thập phải đều, truy vấn có thể nặng, điều khiển phải nhanh. Tách tiến trình/container **không tự bảo đảm** không tranh tài nguyên; phải đo.

## Các bước thực hiện

1. **Chạy nguồn dữ liệu.** Broker + app + thiết bị (xem [README](README.md#chạy-hệ-tham-chiếu-trên-pc-dùng-ở-th04th09)):
   ```sh
   mqtt_broker/start.sh        # terminal 1
   app/start.sh                # terminal 2 – app tự lưu vào app/data/mqtt.sqlite
   app/sim.sh                  # terminal 3 – hoặc ESP32 thật
   ```
2. **Thiết kế bảng đã kiểm.** Ví dụ schema của nhóm:
   ```sql
   CREATE TABLE readings (
     device_id TEXT NOT NULL, boot INTEGER NOT NULL, seq INTEGER NOT NULL,
     received_at TEXT NOT NULL, up_ms INTEGER, temperature_c REAL, humidity_pct REAL,
     valid INTEGER NOT NULL, replay INTEGER NOT NULL DEFAULT 0,
     PRIMARY KEY (device_id, boot, seq));
   CREATE TABLE rejected (received_at TEXT, topic TEXT, payload TEXT, reason TEXT);
   ```
3. **Viết collector có kiểm dữ liệu.** Hai lựa chọn, ghi rõ nhóm chọn cách nào:
   - **(a) Collector Python riêng** đăng ký MQTT và ghi bảng `readings`. Với broker của repo dùng tài khoản chỉ đọc `viewer` qua TLS:
     ```python
     import json, os, sqlite3, datetime, paho.mqtt.client as mqtt
     db = sqlite3.connect("data/readings.sqlite"); db.executescript(open("schema.sql").read())
     now = lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()

     def reject(topic, raw, reason):
         db.execute("INSERT INTO rejected VALUES (?,?,?,?)", (now(), topic, raw, reason)); db.commit()

     def on_message(client, userdata, m):
         raw = m.payload.decode(errors="replace")
         try: p = json.loads(raw)
         except ValueError: return reject(m.topic, raw, "json loi")
         miss = [k for k in ("dev", "boot", "seq") if k not in p]
         if miss: return reject(m.topic, raw, "thieu " + ",".join(miss))
         t, h = p.get("t"), p.get("h")
         ok = p.get("valid", True) is True and isinstance(t, (int, float)) and -20 <= t <= 80   # dải hợp lệ do nhóm chọn
         cur = db.execute("INSERT OR IGNORE INTO readings VALUES (?,?,?,?,?,?,?,?,?)",
                          (p["dev"], p["boot"], p["seq"], now(), p.get("up_ms"),
                           t if ok else None, h if ok else None, int(ok), int(p.get("replay", 0))))
         if cur.rowcount == 0: print("trung", p["dev"], p["boot"], p["seq"])
         db.commit()

     c = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
     c.tls_set(ca_certs="mqtt_broker/tls/ca.crt")
     c.username_pw_set("viewer", os.environ["MQTT_VIEWER_PASS"])   # mật khẩu lấy từ mqtt_broker/accounts.local
     c.on_message = on_message
     c.connect("localhost", 8883); c.subscribe("vju/nhakinh/+/telemetry", qos=1); c.loop_forever()
     ```
     Mật khẩu chỉ đặt trong biến môi trường hoặc tệp đã `.gitignore`, không chép vào code nộp.
   - **(b) Dùng kho thô của app** và viết script chuyển `mqtt_messages` → `readings` với cùng quy tắc.
4. **Thử bốn đầu vào:** bản ghi hợp lệ; thiếu trường bắt buộc; số đo không hợp lệ (ví dụ `"t":"abc"` hoặc `"t":500`); bản ghi gửi lại cùng (`boot`, `seq`). Cách nhanh: tách phần kiểm thành hàm thuần và viết test gọi hàm với 4 payload. Cách qua broker: dừng `app/sim.sh`, gửi bằng tài khoản của node `sim-01` (chỉ được ghi nhánh của chính nó):
   ```sh
   P=$(awk '$1=="sim-01"{print $2}' mqtt_broker/accounts.local)
   mosquitto_pub -h localhost -p 8883 --cafile mqtt_broker/tls/ca.crt -u sim-01 -P "$P" \
     -t vju/nhakinh/sim-01/telemetry -m '{"dev":"sim-01","boot":9,"seq":1,"t":"abc","valid":true}'
   ```
   Ghi bảng: đầu vào → chấp nhận/từ chối → lý do.
5. **Truy vấn một thiết bị trong một khoảng thời gian.** Trên kho thô của app:
   ```sh
   sqlite3 -header -csv app/data/mqtt.sqlite "
     SELECT received_at,
            json_extract(CAST(payload AS TEXT), '$.seq') AS seq,
            json_extract(CAST(payload AS TEXT), '$.t')   AS t_c,
            json_extract(CAST(payload AS TEXT), '$.valid') AS valid
     FROM mqtt_messages
     WHERE topic = 'vju/nhakinh/sim-01/telemetry'
       AND received_at BETWEEN '2026-01-01T08:00:00Z' AND '2026-01-01T09:00:00Z'
     ORDER BY id;" > data/sim01-1h.csv
   ```
   (Đổi khoảng thời gian theo dữ liệu của nhóm.) Làm tương tự trên bảng `readings`.
6. **Vẽ biểu đồ bằng Python.**
   ```python
   import pandas as pd, matplotlib.pyplot as plt
   d = pd.read_csv("data/sim01-1h.csv", parse_dates=["received_at"])
   d.loc[d.valid != 1, "t_c"] = None                       # lỗi -> thiếu, không phải 0
   d = d.set_index("received_at").asfreq("5s")             # lộ rõ khoảng thiếu dữ liệu
   ax = d.t_c.plot(style=".-", label="gốc"); d.t_c.rolling(5, min_periods=5).mean().plot(ax=ax, label="trung bình trượt 5")
   ax.set_ylabel("°C"); ax.set_xlabel("thời gian nhận (UTC)"); ax.legend(); plt.savefig("docs/nhiet-do.png", dpi=150)
   ```
   Biểu đồ phải có đơn vị, chỗ thiếu dữ liệu để trống (không nối thành đường liền, không rơi về 0).
7. **Thử khởi động lại.** Ghi số bản ghi và vài giá trị của truy vấn ở bước 5; dừng app/collector (Ctrl+C), chạy lại; chạy **đúng** truy vấn đó trên **cùng** khoảng thời gian cũ; đối chiếu số bản ghi và giá trị.
8. **Thử đồng thời.** Trong lúc thu thập, chạy truy vấn nặng lặp lại (ví dụ quét toàn bảng 50 lần). Đo: khoảng cách giữa các bản telemetry nhận được, độ trễ ack của một lệnh từ dashboard (TH06) hoặc `node tools/lab-tests.js bai6 sim-01` (trong `app/`). Ghi có/không thay đổi và giải thích.
9. **Cập nhật sơ đồ.** Thêm collector, DB, nơi kiểm dữ liệu, nơi lưu vào sơ đồ triển khai và sơ đồ trình tự dữ liệu (`docs/uml/02-luong-so-do.puml`, `05-trien-khai.puml` là mẫu).

## Kiểm tra / minh chứng

- [ ] Schema và quy tắc kiểm dữ liệu (bảng 4 loại đầu vào → kết quả).
- [ ] Truy vấn theo thiết bị/thời gian và CSV kết quả.
- [ ] Biểu đồ có đơn vị, khoảng thiếu không thành 0.
- [ ] Kết quả truy vấn trước/sau khởi động lại khớp nhau.
- [ ] Log phép thử đồng thời và nhận xét.
- [ ] Sơ đồ cập nhật đúng triển khai của nhóm.

**Câu hỏi trả lời cá nhân**

1. Dán một bản ghi hợp lệ và một bản ghi bị từ chối; giải thích.
2. Dán truy vấn theo thiết bị/khoảng thời gian và kết quả trước/sau khởi động lại.
3. Hệ xử lý `null`, bản ghi trùng, bản ghi đến muộn ra sao? Trường hợp nào chưa xử lý?
4. Sơ đồ có DB/dịch vụ và phép thử truy vấn đồng thời. Tải nào ảnh hưởng vòng điều khiển?
5. Em trực tiếp làm phần nào?

## Sản phẩm nộp

`bai-05/`: `services/` (collector, schema, script truy vấn/phân tích), `data/` (dữ liệu gốc mẫu, CSV truy vấn), `docs/` (biểu đồ, sơ đồ), `tests/` (4 ca đầu vào, log khởi động lại, log thử đồng thời), `README.md`, `CONTRIBUTIONS.md`. Không nộp cả tệp `.sqlite` lớn; nộp trích đoạn và lệnh tạo lại.

## Câu hỏi mở rộng

- Đề xuất chính sách giữ dữ liệu (retention) và giảm mẫu (downsampling): giữ thô bao lâu, trung bình 1 phút giữ bao lâu?
- Với 12 nhóm × 1 bản tin/2 s trong 1 năm, ước lượng kích thước `mqtt_messages`. Khi nào cần cơ sở dữ liệu chuỗi thời gian chuyên dụng (time-series database)?
- `INSERT OR IGNORE` âm thầm bỏ bản trùng. Khi nào cần đếm và báo cáo bản trùng thay vì bỏ?

## Lỗi thường gặp

- Ép thiếu dữ liệu thành 0 khi vẽ hoặc khi lưu.
- Dùng `received_at` làm thời điểm đo cho bản gửi bù.
- Khóa trùng chỉ theo `seq`: sau mỗi lần khởi động `seq` về lại từ đầu, bản ghi mới bị coi là trùng.
- Lưu DB trong thư mục tạm hoặc container không có volume bền, mất dữ liệu khi khởi động lại.
- So sánh trước/sau khởi động lại bằng hai khoảng thời gian khác nhau.
- Commit tệp `.sqlite` chứa dữ liệu thật hoặc mật khẩu MQTT trong code collector.
