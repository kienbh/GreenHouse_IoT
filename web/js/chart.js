// Biểu đồ nhỏ trên canvas (live chart): nhiệt độ, độ ẩm, độ ẩm đất, ánh sáng + dải trạng thái thiết bị
export const SERIES = [
  { key: 't', label: 'Nhiệt độ (°C)', color: '#ff8a5b', min: 0, max: 50 },
  { key: 'h', label: 'Độ ẩm KK (%RH)', color: '#59b7ff', min: 0, max: 100 },
  { key: 'soil', label: 'Ẩm đất (%)', color: '#c9a36b', min: 0, max: 100 },
  { key: 'light', label: 'Ánh sáng (%)', color: '#ffe066', min: 0, max: 100 },
];
const BANDS = [
  { key: 'fan', label: 'Quạt', color: '#4fd18b' },
  { key: 'pump', label: 'Bơm', color: '#3fa9ff' },
  { key: 'heater', label: 'Sưởi', color: '#ff5a3c' },
  { key: 'led', label: 'LED', color: '#e46cff' },
];
export class MiniChart {
  constructor(canvas, n = 240) { this.c = canvas; this.n = n; this.data = []; }
  push(p) { this.data.push(p); if (this.data.length > this.n) this.data.shift(); }
  clear() { this.data = []; }
  draw() {
    const c = this.c, dpr = Math.min(2, devicePixelRatio || 1);
    const W = c.clientWidth, H = c.clientHeight;
    if (!W || !H) return;
    if (c.width !== W * dpr) { c.width = W * dpr; c.height = H * dpr; }
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const bandH = 5, top = 6, plotH = H - top - BANDS.length * (bandH + 2) - 16;
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1;
    for (let i = 0; i <= 4; i++) { const y = top + plotH * i / 4; g.beginPath(); g.moveTo(28, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = 'rgba(220,235,225,0.5)'; g.font = '10px system-ui'; g.textAlign = 'right';
    for (let i = 0; i <= 4; i++) g.fillText(String(100 - i * 25), 24, top + plotH * i / 4 + 3);
    const d = this.data, n = d.length; if (n < 2) return;
    const x = (i) => 28 + (W - 30) * i / (this.n - 1);
    // thang °C: 0-50 hiển thị chung trục 0-100 bằng ×2
    for (const s of SERIES) {
      g.strokeStyle = s.color; g.lineWidth = 1.6; g.beginPath();
      for (let i = 0; i < n; i++) {
        const v = d[i][s.key]; const yy = top + plotH * (1 - (v - s.min) / (s.max - s.min));
        i ? g.lineTo(x(i), yy) : g.moveTo(x(i), yy);
      }
      g.stroke();
    }
    let y = top + plotH + 6;
    g.textAlign = 'left';
    for (const b of BANDS) {
      g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(28, y, W - 30, bandH);
      g.fillStyle = b.color;
      for (let i = 0; i < n; i++) if (d[i][b.key]) g.fillRect(x(i), y, Math.max(1.5, (W - 30) / this.n + 0.5), bandH);
      g.fillStyle = 'rgba(220,235,225,0.6)'; g.font = '9px system-ui'; g.fillText(b.label, 0, y + 5);
      y += bandH + 2;
    }
  }
}
