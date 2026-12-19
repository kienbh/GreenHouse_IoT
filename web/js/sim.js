// Mô hình mô phỏng nhà kính (greenhouse simulation model) + luật tự động (automatic rules).
// Luật quạt GIỐNG app/rules.js (bật khi t >= 30 °C, tắt khi t <= 28 °C, tối thiểu 10 s giữa hai lệnh).
// Máy bơm theo máy trạng thái của firmware (DUNG / CHAY / LOI, chạy tối đa 15 s, nghỉ 10 s).
// Luật sưởi (heater), tưới theo độ ẩm đất và đèn LED trồng cây là ĐỀ XUẤT cho bài mở rộng,
// firmware hiện tại chưa có. Các ngưỡng chỉ để minh họa thuật toán, không phải khuyến nghị nông học.

export const RULE = { onAt: 30, offAt: 28, minGapMs: 10000 };           // = app/rules.js
export const PROPOSED = {
  heaterOn: 18, heaterOff: 20,        // sưởi: bật khi t <= 18, tắt khi t >= 20 (dải trễ 2 °C)
  soilLow: 35, soilHigh: 55,          // tưới: bắt đầu khi đất < 35 %, dừng khi đạt 55 %
  ledLight: 40, ledFrom: 6, ledTo: 20,// đèn trồng cây: 6h-20h khi ánh sáng < 40 %
  alarmHot: 38, alarmCold: 10, tankLow: 15,
};
export const PUMP = { runLimitS: 15, cooldownS: 10, soilPerS: 0.5, tankPerS: 0.12 }; // RUN_LIMIT_S, COOLDOWN_S (config.h)

export const WEATHER = {
  sunny:  { vi: 'Nắng (sunny)',      base: 28, amp: 6, rh: 58, sun: 1.0 },
  cloudy: { vi: 'Nhiều mây (cloudy)', base: 26, amp: 3, rh: 72, sun: 0.45 },
  rainy:  { vi: 'Mưa (rainy)',        base: 23, amp: 2, rh: 92, sun: 0.2, rain: true },
  hot:    { vi: 'Nắng nóng (heatwave)', base: 33, amp: 6, rh: 50, sun: 1.0 },
  cold:   { vi: 'Rét (cold)',         base: 11, amp: 4, rh: 78, sun: 0.55 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class GreenhouseSim {
  constructor() { this.reset(); }
  reset() {
    this.time = 6 * 3600;              // giây mô phỏng kể từ ngày 0, 00:00
    this.weather = 'sunny';
    this.s = { t: 24, h: 70, soil: 55, light: 0, tank: 90 };
    this.hold = { t: false, h: false, soil: false, light: false };
    this.mode = 'auto';                // 'auto' | 'manual'
    this.lock = false;
    this.a = { fan: 'off', fanBy: 'auto', ledG: 0, ledR: 0, ledArray: 0, heater: 0, buzzer: 0,
      pump: 'DUNG', pumpMsg: '', pumpEl: 0, pumpCool: 0 };
    this.manual = { fan: 0, pump: 0, heater: 0, ledArray: 0 };
    this.lastFanCmd = -1e9;
    this.plantDays = 16;                // tuổi cây cà chua (ngày phát triển)
    this.growthPaused = false;
    this.stress = { cold: 0, hot: 0, dry: 0 };
    this.events = [];
    this.pumpRuns = 0; this.waterUsed = 0; this.autoRefill = false;
  }
  get hour() { return (this.time / 3600) % 24; }
  get day() { return Math.floor(this.time / 86400); }
  outdoor(hour = this.hour) {
    const w = WEATHER[this.weather];
    const tout = w.base + w.amp * Math.cos(2 * Math.PI * (hour - 15) / 24);
    const sun = Math.max(0, Math.sin(Math.PI * (hour - 6) / 12)) * w.sun;
    return { tout, sun, rh: w.rh, rain: !!w.rain };
  }
  log(lv, msg) {
    this.events.unshift({ lv, msg, at: this.time });
    if (this.events.length > 60) this.events.pop();
  }
  set(key, v) { this.s[key] = v; }

  // Bước mô phỏng dt (giây mô phỏng). Gọi nhiều lần nhỏ khi tua nhanh.
  step(dt) {
    const s = this.s, a = this.a, o = this.outdoor();
    const hr = dt / 3600;
    const fanK = a.fan === 'high' ? 2.6 : a.fan === 'low' ? 0.35 : 0;
    // Nhiệt độ: trao đổi với ngoài trời + hiệu ứng nhà kính do nắng + quạt + sưởi
    if (!this.hold.t) {
      const eq = o.tout + 7 * o.sun + (a.heater ? 12 : 0);
      s.t += ((eq - s.t) * 0.8 + (o.tout - s.t) * fanK) * hr;
    }
    // Ánh sáng môi trường (cảm biến quang, %)
    if (!this.hold.light) s.light += ((o.sun * 100) - s.light) * Math.min(1, hr * 120);
    // Độ ẩm đất: bốc hơi + cây hút, máy bơm bù
    const size = clamp(this.plantDays / 30, 0.2, 1);
    if (!this.hold.soil) {
      s.soil -= (0.5 + 0.1 * Math.max(0, s.t - 15) + 0.9 * o.sun) * (0.6 + 0.6 * size) * hr;
      if (a.pump === 'CHAY') s.soil += PUMP.soilPerS * dt;
    }
    // Độ ẩm không khí
    if (!this.hold.h) {
      const target = o.rh + 18 * s.soil / 100 - 1.2 * Math.max(0, s.t - o.tout) - (a.fan === 'high' ? 8 : 0) - (a.heater ? 10 : 0);
      s.h += (target - s.h) * (1.2 + fanK) * hr;
    }
    if (a.pump === 'CHAY') { s.tank -= PUMP.tankPerS * dt; this.waterUsed += PUMP.tankPerS * dt; }
    if (this.autoRefill && s.tank < 20) { s.tank = 100; this.log('I', 'Người chăm sóc đổ thêm nước vào bình (tank refilled)'); }
    s.t = clamp(s.t, -5, 55); s.h = clamp(s.h, 15, 99); s.soil = clamp(s.soil, 0, 100);
    s.light = clamp(s.light, 0, 100); s.tank = clamp(s.tank, 0, 100);

    this.pumpFsm(dt);
    this.rules();
    this.plant(dt, o);
    this.time += dt;
  }

  // Máy trạng thái máy bơm (giống firmware Bài 3): DUNG -> CHAY (tối đa runLimit) -> nghỉ cooldown; LOI khi bình cạn
  pumpFsm(dt) {
    const a = this.a, s = this.s;
    const want = this.lock ? false : this.mode === 'manual' ? !!this.manual.pump : this.wantPump;
    if (a.pump === 'LOI') { if (s.tank > PROPOSED.tankLow) { a.pump = 'DUNG'; a.pumpMsg = 'LOI -> DUNG: bình đã đầy lại'; this.log('I', 'Máy bơm hết lỗi (pump fault cleared)'); } return; }
    if (a.pumpCool > 0) a.pumpCool = Math.max(0, a.pumpCool - dt);
    if (a.pump === 'CHAY') {
      a.pumpEl += dt;
      if (s.tank <= 2) { a.pump = 'LOI'; a.pumpEl = 0; a.pumpMsg = 'CHAY -> LOI: bình cạn, chống chạy khô (dry-run)'; this.log('E', 'Máy bơm LỖI: bình nước cạn (tank empty)'); return; }
      if (!want) { a.pump = 'DUNG'; a.pumpEl = 0; a.pumpMsg = 'CHAY -> DUNG: đủ ẩm/lệnh dừng'; return; }
      if (a.pumpEl >= PUMP.runLimitS) { a.pump = 'DUNG'; a.pumpEl = 0; a.pumpCool = PUMP.cooldownS; a.pumpMsg = 'CHAY -> DUNG: hết giờ chạy 15 s, nghỉ 10 s'; }
    } else if (want && a.pumpCool <= 0) {
      if (s.tank <= 2) { a.pump = 'LOI'; a.pumpMsg = 'DUNG -> LOI: bình cạn'; return; }
      a.pump = 'CHAY'; a.pumpEl = 0; this.pumpRuns++; a.pumpMsg = 'DUNG -> CHAY: tưới';
    }
  }

  rules() {
    const s = this.s, a = this.a, P = PROPOSED, hr = this.hour;
    const now = this.time * 1000;
    if (this.mode === 'manual') {
      a.fan = this.manual.fan ? 'high' : 'off'; a.fanBy = 'manual';
      a.heater = this.lock ? 0 : this.manual.heater ? 1 : 0;
      if (a.heater && a.fan === 'off') a.fan = 'low';
      a.ledArray = this.manual.ledArray;
    } else {
      // Quạt: luật app/rules.js (dải trễ 28-30 °C, tối thiểu 10 s giữa 2 lệnh)
      const on = a.fan === 'high';
      let want = on;
      if (s.t >= RULE.onAt) want = true; else if (s.t <= RULE.offAt) want = false;
      if (this.lock) want = false;
      if (want !== on && now - this.lastFanCmd >= RULE.minGapMs) {
        this.lastFanCmd = now;
        a.fan = want ? 'high' : 'off'; a.fanBy = 'auto';
        this.log(want ? 'W' : 'I', want ? `Quạt BẬT: t=${s.t.toFixed(1)} >= ${RULE.onAt} (fan on)` : `Quạt TẮT: t=${s.t.toFixed(1)} <= ${RULE.offAt} (fan off)`);
      }
      // Sưởi (đề xuất): t <= 18 bật, t >= 20 tắt; không chạy khi quạt đang làm mát hoặc khóa an toàn
      const hOn = a.heater;
      let hw = hOn;
      if (s.t <= P.heaterOn) hw = 1; else if (s.t >= P.heaterOff) hw = 0;
      if (a.fan === 'high' || this.lock) hw = 0;
      if (hw !== hOn) { a.heater = hw; this.log(hw ? 'W' : 'I', hw ? `Sưởi BẬT: t=${s.t.toFixed(1)} <= ${P.heaterOn} (heater on, quạt chạy chậm)` : `Sưởi TẮT: t=${s.t.toFixed(1)} >= ${P.heaterOff} (heater off)`); }
      if (a.fan !== 'high') a.fan = a.heater ? 'low' : 'off';
      // Tưới (đề xuất): đất < 35 % thì yêu cầu bơm, dừng khi >= 55 %
      if (s.soil < P.soilLow && !this.wantPump) { this.wantPump = true; this.log('W', `Đất khô ${s.soil.toFixed(0)} % < ${P.soilLow} %: bật tưới (irrigation)`); }
      if (s.soil >= P.soilHigh && this.wantPump) { this.wantPump = false; this.log('I', `Đất đủ ẩm ${s.soil.toFixed(0)} %: dừng tưới`); }
      // Đèn trồng cây (đề xuất): trong giờ chiếu sáng và trời tối
      const want2 = !this.lock && hr >= P.ledFrom && hr < P.ledTo && s.light < P.ledLight ? 1 : 0;
      if (want2 !== a.ledArray) { a.ledArray = want2; this.log('I', want2 ? 'Đèn LED trồng cây BẬT (grow light on)' : 'Đèn LED trồng cây TẮT'); }
    }
    a.ledG = a.fan === 'high' ? 1 : 0;         // như hệ thật: LED xanh = quạt thông gió
    const alarm = s.t >= P.alarmHot || s.t <= P.alarmCold || s.tank < P.tankLow || a.pump === 'LOI';
    if (alarm && !a.ledR) this.log('E', `CẢNH BÁO (alarm): ${s.t >= P.alarmHot ? 'quá nóng' : s.t <= P.alarmCold ? 'quá lạnh' : a.pump === 'LOI' ? 'bơm lỗi' : 'bình nước thấp'}`);
    a.ledR = alarm ? 1 : 0; a.buzzer = alarm ? 1 : 0;
  }

  // Sinh trưởng cây cà chua: tốc độ phụ thuộc nhiệt độ, độ ẩm đất, ánh sáng (kể cả đèn LED)
  plant(dt, o) {
    const s = this.s, day = dt / 86400;
    const fT = s.t < 10 ? 0 : s.t < 18 ? (s.t - 10) / 8 : s.t <= 28 ? 1 : s.t < 36 ? (36 - s.t) / 8 : 0;
    const fW = s.soil < 15 ? 0.1 : s.soil < 30 ? 0.5 : s.soil > 90 ? 0.6 : 1;
    const lightOn = Math.max(o.sun, this.a.ledArray ? 0.6 : 0);
    this.growthRate = (0.35 + 0.65 * fT) * fW;     // ngày phát triển / ngày lịch, trung bình ngày đêm
    if (!this.growthPaused) this.plantDays = Math.min(40, this.plantDays + day * this.growthRate * (0.6 + 0.8 * lightOn) * 1.45);
    const k = dt / 3600;                           // stress tích lũy theo giờ, giảm dần khi điều kiện tốt
    const st = this.stress;
    st.cold = clamp(st.cold + (s.t < 12 ? 0.08 : -0.03) * k, 0, 1);
    st.hot = clamp(st.hot + (s.t > 35 ? 0.08 : -0.03) * k, 0, 1);
    st.dry = clamp(st.dry + (s.soil < 25 ? 0.25 : -0.4) * k, 0, 1);
  }
  get health() {
    const st = this.stress;
    const yellow = Math.min(1, st.cold * 0.8 + st.hot * 0.8);
    const droop = st.dry;
    return { yellow, droop, leaf: Math.round(100 * (1 - yellow * 0.7) * (1 - droop * 0.4)) };
  }

  // Telemetry theo đúng định dạng firmware (telemetryJson), thêm trường đề xuất soil/light/heater/tank
  telemetry(seq) {
    const s = this.s, a = this.a;
    return {
      dev: 'esp32-sim', boot: 1, seq, up_ms: Math.round(this.time * 1000), ts: null, valid: true,
      t: +s.t.toFixed(1), h: Math.round(s.h), code: 0, src: 'sim',
      ledR: a.ledR, ledG: a.ledG, ledArray: a.ledArray, auto: 0, th: RULE.onAt, song: a.buzzer ? 0 : -1,
      pump: { st: a.pump, duty: 100, out: a.pump === 'CHAY' ? 100 : 0, lim: PUMP.runLimitS, cd: PUMP.cooldownS, el: Math.round(a.pumpEl), cool: Math.ceil(a.pumpCool), msg: a.pumpMsg },
      lock: this.lock ? 1 : 0, fan: { by: a.fanBy, lease: a.ledG ? 90 : 0 },
      // ---- trường ĐỀ XUẤT (chưa có trong firmware) ----
      soil: Math.round(s.soil), light: Math.round(s.light), heater: a.heater, tank: Math.round(s.tank), fanSpeed: a.fan,
    };
  }
  // Nhận lệnh cùng khóa với topic cmd của firmware: ledR, ledG, ledArray, pump, lock, play/stop, + heater (đề xuất)
  command(c) {
    if ('lock' in c) { this.lock = !!+c.lock; this.log(this.lock ? 'W' : 'I', this.lock ? 'Bật khóa an toàn (safety lock)' : 'Mở khóa an toàn'); }
    const manualKeys = ['ledG', 'pump', 'heater', 'ledArray'];
    if (manualKeys.some((k) => k in c) && this.mode === 'auto') {
      this.mode = 'manual';
      this.manual = { fan: this.a.ledG, pump: this.a.pump === 'CHAY' ? 1 : 0, heater: this.a.heater, ledArray: this.a.ledArray };
      this.log('I', 'Chuyển sang chế độ thủ công (manual mode)');
    }
    if ('ledG' in c) this.manual.fan = +c.ledG ? 1 : 0;
    if ('pump' in c) this.manual.pump = +c.pump ? 1 : 0;
    if ('heater' in c) this.manual.heater = +c.heater ? 1 : 0;
    if ('ledArray' in c) this.manual.ledArray = Math.max(0, Math.min(2, +c.ledArray | 0));
    if ('mode' in c) { this.mode = c.mode === 'manual' ? 'manual' : 'auto'; this.log('I', `Chế độ: ${this.mode === 'auto' ? 'tự động (auto)' : 'thủ công (manual)'}`); }
    if (this.lock && (c.pump === 1 || c.heater === 1)) return { status: 'rejected', reason: 'khoa an toan dang bat' };
    return { status: 'applied', reason: '' };
  }
}
