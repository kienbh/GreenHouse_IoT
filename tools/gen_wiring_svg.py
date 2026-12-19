#!/usr/bin/env python3
"""Generate docs/img/wiring-overview.svg: ESP32 pin -> peripheral overview of the
greenhouse control board (orthogonal, bus style).

Each ESP32 GPIO is one horizontal labelled net. Devices sit below the bus and tap
the nets they use with a vertical line and a junction dot. A crossing without a dot
is NOT a connection. Pin data follows docs/wiring.md (board rev 1.0.1).

Usage:  python3 tools/gen_wiring_svg.py [out.svg]
Render: rsvg-convert -w 2000 docs/img/wiring-overview.svg -o docs/img/wiring-overview.png
"""
import sys
from pathlib import Path
from xml.sax.saxutils import escape

# (gpio, net name, note shown after the label) -- top to bottom
NETS = [
    ("GPIO33", "SDA", "I2C 100 kHz"),
    ("GPIO32", "SCL", ""),
    ("GPIO14", "DATA_RH", ""),
    ("GPIO26", "LED_R", ""),
    ("GPIO27", "LED_G", "fan (simulated)"),
    ("GPIO13", "ARRAY_LED3", ""),
    ("GPIO12", "ARRAY_LED4", "firmware LED array"),
    ("GPIO21", "BUZZ", "LEDC tone"),
    ("GPIO5", "MOTOR1_IN1", "firmware: GPIO15"),
    ("GPIO17", "MOTOR1_IN2", "pump PWM, active LOW"),
    ("GPIO23", "MOTOR2_IN1", ""),
    ("GPIO22", "MOTOR2_IN2", ""),
    ("GPIO39", "ADC_IN", "input only"),
    ("GPIO36", "FUNC_BUT", "input only; firmware: GPIO4"),
    ("GPIO34", "VIN_ADC", "input only"),
    ("GPIO35", "BAT_ADC", "input only"),
    ("GPIO0", "ADC_E1", "strapping pin"),
    ("GPIO16", "DE_RS485", ""),
    ("GPIO4", "RS485_RXD", ""),
    ("GPIO2", "RS485_TXD", "strapping pin"),
]

# (title, subtitle, [nets tapped]) -- left to right
DEVICES = [
    ("Arduino Uno", "I2C slave 0x08", ["SDA", "SCL"]),
    ("LCD 16x2", "I2C, J8 (5 V)", ["SDA", "SCL"]),
    ("OLED", "I2C, J4 (3.3 V)", ["SDA", "SCL"]),
    ("DHT11", "J1, pull-up 3.3k", ["DATA_RH"]),
    ("Red LED", "Q6 MMBT3904", ["LED_R"]),
    ("Green LED", "Q12 MMBT3904", ["LED_G"]),
    ("LED array 1", "U11 N531+Q10, J11", ["ARRAY_LED3"]),
    ("LED array 2", "U12 N531+Q11, J13", ["ARRAY_LED4"]),
    ("Buzzer 5 V", "Q2 MMBT3904", ["BUZZ"]),
    ("DC motor 1", "U9 A4950, J9 (pump)", ["MOTOR1_IN1", "MOTOR1_IN2"]),
    ("DC motor 2", "U3 A4950, J10", ["MOTOR2_IN1", "MOTOR2_IN2"]),
    ("Potentiometer", "RV1, 0-3.3 V", ["ADC_IN"]),
    ("Function button", "FUNC_BUT", ["FUNC_BUT"]),
    ("24 V sense", "100k/10k divider", ["VIN_ADC"]),
    ("Battery sense", "100k/10k divider", ["BAT_ADC"]),
    ("External ADC", "J18, 3.3 V", ["ADC_E1"]),
    ("RS485", "U10 MAX485E, J5", ["DE_RS485", "RS485_RXD", "RS485_TXD"]),
]

NET_DY = 30          # spacing between nets
TOP = 90             # y of first net
MCU_X, MCU_W = 40, 150
BUS_X0 = MCU_X + MCU_W
LABEL_W = 330        # room for net labels before the first tap column
DEV_W, DEV_GAP = 118, 14
TAP_DX = 16          # spacing between taps of one device
FONT = "font-family='DejaVu Sans, Arial, sans-serif'"
NET_COLOR = "#1f5fa8"


def main(out: Path) -> None:
    y_of = {name: TOP + i * NET_DY for i, (_, name, _) in enumerate(NETS)}
    bus_bottom = TOP + (len(NETS) - 1) * NET_DY
    dev_y = bus_bottom + 50
    dev_h = 62
    x0 = BUS_X0 + LABEL_W
    width = x0 + len(DEVICES) * (DEV_W + DEV_GAP) + 30
    height = dev_y + dev_h + 120

    taps = []          # (x, net)
    boxes = []
    for i, (title, sub, nets) in enumerate(DEVICES):
        bx = x0 + i * (DEV_W + DEV_GAP)
        boxes.append((bx, title, sub))
        n = len(nets)
        start = bx + DEV_W / 2 - (n - 1) * TAP_DX / 2
        for k, net in enumerate(nets):
            taps.append((start + k * TAP_DX, net))
    last_x = {}
    for x, net in taps:
        last_x[net] = max(last_x.get(net, 0), x)

    s = [f"<svg xmlns='http://www.w3.org/2000/svg' width='{width}' height='{height}' "
         f"viewBox='0 0 {width} {height}'>",
         f"<rect width='100%' height='100%' fill='white'/>",
         f"<text x='{MCU_X}' y='34' {FONT} font-size='20' font-weight='bold'>"
         "GreenHouse IoT control board - ESP32 pin overview (board rev 1.0.1)</text>",
         f"<text x='{MCU_X}' y='58' {FONT} font-size='13' fill='#444'>"
         "Bus style: each GPIO is one net; a dot marks a connection, a crossing without a dot is not "
         "connected. Red notes = firmware differs from the board.</text>"]

    # MCU block
    mcu_top, mcu_bot = TOP - 20, bus_bottom + 90
    s.append(f"<rect x='{MCU_X}' y='{mcu_top}' width='{MCU_W}' height='{mcu_bot - mcu_top}' "
             "fill='#fff8d6' stroke='#7a5c00' stroke-width='2'/>")
    s.append(f"<text x='{MCU_X + 12}' y='{mcu_bot - 62}' {FONT} font-size='18' "
             "font-weight='bold'>ESP32</text>")
    s.append(f"<text x='{MCU_X + 12}' y='{mcu_bot - 42}' {FONT} font-size='12'>"
             "DevKitC-32E (U1)</text>")
    s.append(f"<text x='{MCU_X + 12}' y='{mcu_bot - 26}' {FONT} font-size='12'>"
             "3.3 V logic</text>")

    for gpio, name, note in NETS:
        y = y_of[name]
        xe = last_x[name] + 12
        s.append(f"<line x1='{BUS_X0}' y1='{y}' x2='{xe}' y2='{y}' stroke='{NET_COLOR}' stroke-width='2'/>")
        s.append(f"<text x='{BUS_X0 - 6}' y='{y + 4}' {FONT} font-size='11' text-anchor='end'>{gpio}</text>")
        s.append(f"<text x='{BUS_X0 + 8}' y='{y - 5}' {FONT} font-size='12' font-weight='bold' "
                 f"fill='{NET_COLOR}'>{escape(name)}</text>")
        if note:
            col = "#c0392b" if note.startswith("firmware:") or "; firmware:" in note else "#666"
            s.append(f"<text x='{BUS_X0 + 118}' y='{y - 5}' {FONT} font-size='11' fill='{col}'>"
                     f"{escape(note)}</text>")

    for x, net in taps:
        y = y_of[net]
        s.append(f"<line x1='{x}' y1='{y}' x2='{x}' y2='{dev_y}' stroke='{NET_COLOR}' stroke-width='1.6'/>")
        s.append(f"<circle cx='{x}' cy='{y}' r='4' fill='{NET_COLOR}'/>")

    for bx, title, sub in boxes:
        s.append(f"<rect x='{bx}' y='{dev_y}' width='{DEV_W}' height='{dev_h}' rx='4' "
                 "fill='#eef5ee' stroke='#2e6b2e' stroke-width='1.6'/>")
        s.append(f"<text x='{bx + DEV_W / 2}' y='{dev_y + 26}' {FONT} font-size='12.5' "
                 f"font-weight='bold' text-anchor='middle'>{escape(title)}</text>")
        s.append(f"<text x='{bx + DEV_W / 2}' y='{dev_y + 45}' {FONT} font-size='10' "
                 f"text-anchor='middle' fill='#333'>{escape(sub)}</text>")

    ny = dev_y + dev_h + 32
    notes = [
        "Power: 24 V jack -> TPS54331 12.6 V (+12C, battery charge path) -> diode-OR VDC -> TPS54302 (+5V) -> "
        "AMS1117 3.3 V; MIC5205 5 V (+5VA) for motor VREF. See docs/wiring.md.",
        "Safety: ESP32 GPIOs are 3.3 V only. SDA/SCL and DHT11 pull-ups go to +5 V on this board - "
        "check levels before adding devices. GPIO34-39 are input-only, GPIO0/2/12 are strapping pins.",
    ]
    for k, t in enumerate(notes):
        s.append(f"<text x='{MCU_X}' y='{ny + k * 22}' {FONT} font-size='12.5' fill='#333'>{escape(t)}</text>")
    s.append("</svg>")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(s), encoding="utf-8")
    print(f"wrote {out} ({width}x{height})")


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else "docs/img/wiring-overview.svg"))
