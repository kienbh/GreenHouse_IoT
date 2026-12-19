// Nguồn dữ liệu cho chế độ Bản sao số (digital twin):
//  - SimSource: luồng telemetry từ bộ mô phỏng tích hợp (định dạng giống firmware)
//  - MqttSource: broker MQTT qua WebSocket (mqtt.js nạp động từ vendor/), topic giống firmware/app:
//      <prefix>/status (online/offline), <prefix>/telemetry (JSON), <prefix>/event, <prefix>/ack,
//      <prefix>/heater (ĐỀ XUẤT), gửi lệnh lên <prefix>/cmd.
// Không lưu URL / tài khoản / mật khẩu (không localStorage, không cookie).

const newId = () => 'w3d-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export class SimSource {
  constructor(sim) { this.sim = sim; this.seq = 0; this.kind = 'sim'; this.acc = 0; }
  start(on) { this.on = on; on.status('online'); this.emit(); }
  stop() { this.on = null; }
  tick(dtSim) { // gửi telemetry mỗi 5 s mô phỏng (TELE_MS = 5000) - hoặc ít nhất mỗi khung khi tua nhanh
    this.acc += dtSim;
    if (this.acc >= 5) { this.acc = 0; this.emit(); }
  }
  emit() { this.on?.telemetry(this.sim.telemetry(++this.seq), `esp32-sim/telemetry`); }
  send(cmd) {
    const id = newId();
    const r = this.sim.command(cmd);
    setTimeout(() => { this.on?.ack({ cmd_id: id, ...r }); this.emit(); }, 120);
    return id;
  }
}

export class MqttSource {
  constructor({ url, prefix, username, password }) {
    this.url = url; this.prefix = prefix.replace(/\/+$/, ''); this.username = username; this.password = password; this.kind = 'mqtt';
  }
  async start(on) {
    this.on = on;
    on.status('connecting');
    const mod = await import('../vendor/mqtt/mqtt.esm.js');
    const mqtt = mod.default || mod;
    const opts = { clean: true, connectTimeout: 8000, reconnectPeriod: 4000, clientId: 'web3d-' + Math.random().toString(16).slice(2, 10) };
    if (this.username) opts.username = this.username;
    if (this.password) opts.password = this.password;
    this.password = null;                                       // không giữ mật khẩu sau khi kết nối
    const c = this.client = mqtt.connect(this.url, opts);
    const P = this.prefix;
    c.on('connect', () => {
      on.status('broker');
      c.subscribe([`${P}/status`, `${P}/telemetry`, `${P}/event`, `${P}/ack`, `${P}/heater`], { qos: 1 });
    });
    c.on('reconnect', () => on.status('connecting'));
    c.on('close', () => on.status('closed'));
    c.on('error', (e) => on.error(e.message || String(e)));
    c.on('message', (topic, buf) => {
      const kind = topic.slice(P.length + 1), text = buf.toString();
      let j = null; try { j = JSON.parse(text); } catch { /* chuỗi thường */ }
      if (kind === 'status') on.status(text === 'online' ? 'online' : 'offline');
      else if (kind === 'telemetry' && j) on.telemetry(j, topic);
      else if (kind === 'event') on.event(j || { msg: text });
      else if (kind === 'ack' && j) on.ack(j);
      else if (kind === 'heater') on.heater(j && typeof j === 'object' ? +(j.on ?? j.heater ?? 0) : +text || 0);
    });
  }
  stop() { try { this.client?.end(true); } catch { /* bỏ qua */ } this.client = null; this.on = null; }
  send(cmd) {
    if (!this.client?.connected) return null;
    const id = newId();
    this.client.publish(`${this.prefix}/cmd`, JSON.stringify({ cmd_id: id, src: 'web3d', ...cmd }), { qos: 1 });
    return id;
  }
}
