# Bill of materials (BOM)

Main parts of one greenhouse. Board-level parts are listed by function (from the rev 1.0.1 control board); quantities of passives are approximate. Prices are not listed because they change; ask for a complete kit or a ready board (see [README → Buy a board or kit](../README.md#buy-a-board-or-kit)).

## Controllers and modules

| Qty | Part | Notes |
|---|---|---|
| 1 | ESP32-DevKitC-32E (ESP32-WROOM-32E) | main controller, plugs into the board |
| 1 | Arduino Uno R3 (CH340 USB-B version in the CAD) | helper MCU, I2C slave 0x08 |
| 1 | DHT11 temperature/humidity sensor | on the Uno (J19) in our firmware |
| 1 | LCD 16x2 with I2C backpack (PCF8574) | 5 V, J8 |
| 1 | I2C OLED (SSD1306-type, 0.96") | 3.3 V, J4 (optional) |
| 1 | Rain sensor YL-83 | optional, Uno analog |
| 1 | SG90 servo | optional (e.g. roof vent), Uno D9 |
| 1 | 10 kΩ potentiometer | RV1 on board |
| 1 | 5 V buzzer | BZ1 on board |

## Actuators

| Qty | Part | Notes |
|---|---|---|
| 1 | 12 V DC water pump + tubing | DC motor 1 (J9) |
| 1 | water tank | |
| 2 | 12 V fans (40 mm in the CAD) | ventilation; the labs use the green LED to stand for the fan |
| 1 | PTC heater with fan | J7 via the Uno; not used by the firmware yet (roadmap) |
| 1–4 | 12 V LED bar / LED array (grow light) | J11/J13 from ESP32, J12/J6 from Uno |

## Power

| Qty | Part | Notes |
|---|---|---|
| 1 | 24 V DC adapter, ≥3 A, 5.5x2.5 mm plug | main supply |
| 0–1 | 3-cell Li-ion battery pack with protection (12.6 V max) | optional backup on J2 |

## Main components on the control board (rev 1.0.1)

| Ref | Part | Function |
|---|---|---|
| U16 | TPS54331 | buck 24 V → 12.6 V, 3 A |
| U7 | TPS54302 | buck VDC → logic 5 V rail |
| U4 | AMS1117-3.3 | 3.3 V LDO |
| U13 | MIC5205-5.0 | 5 V LDO for motor-driver VREF |
| U9, U3 | A4950ELJTR | DC motor H-bridge (x2), 0.2 Ω sense |
| U10 | MAX485E | RS485 transceiver |
| U5, U6, U8, U11, U12 | N531 + 30N06 MOSFET | low-side switches for LED arrays and heater |
| Q4, Q3, Q5 | SI2305, MMBT3906, 2N7002 | battery charge path control |
| Q2, Q6, Q12 | MMBT3904 | buzzer and indicator LED drivers |
| D1, D4, D5 | SS54 | reverse protection, diode-OR |
| D2 | SMAJ33A | input TVS |
| F1 | PTC 3 A / 30 V | input fuse |
| F2, F3, D11–D13 | PTC 50 mA, SMBJ5.0CA | RS485 line protection |
| J… | Phoenix MSTBVA 5.08 mm terminals, JST-XH 2.54 mm 4-pin, pin headers | see [connector list](../hardware/electronics/README.md#connectors) |
| – | 0603/0805/1206 resistors and capacitors, 220 µF electrolytics, 22 µH and 15 µH inductors | |

## Mechanical

| Qty | Part | Notes |
|---|---|---|
| set | 2020 aluminium extrusion (500 / 400 / 250 mm) + corner brackets | frame |
| set | acrylic (mica) panels: base, side walls, front wall, opening roof, partitions | laser-cut |
| set | M3x6 and M4x8 button-head screws, T-nuts, 25 mm PCB standoffs | |
| 1–2 | plant pots | |

Full geometry: [hardware/mechanical](../hardware/mechanical/README.md).

## Group lab kit (`lab_nhom/`, per group)

ESP32 DevKit, AHT20 I2C sensor module, 1 LED + 220 Ω resistor, 1 push button, breadboard and jumper wires.
