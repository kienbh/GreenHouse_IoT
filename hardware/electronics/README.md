# Electronics: Farm House control board (rev 1.0.1)

The greenhouse uses one control board that carries an **ESP32-DevKitC-32E** (main controller, Wi-Fi, MQTT) and an **Arduino Uno R3** (helper MCU for the DHT11 and extra I/O). The board was designed with **Long Hung Tech Ltd.** The original KiCad/PDF design files are **not** included in this repository (see [THIRD_PARTY.md](../../THIRD_PARTY.md)); this page describes the board in our own words so the labs can be followed and the board can be wired up or repaired.

![ESP32 pin overview](../../docs/img/wiring-overview.png)

Pin-by-pin tables: [docs/wiring.md](../../docs/wiring.md). Parts list: [docs/bom.md](../../docs/bom.md). 3D model of the board: inside the mechanical STEP ([../mechanical](../mechanical)).

## Block diagram

```
 24 V DC jack ─► switch ─► PTC fuse 3 A ─► reverse diode ─► +24V (TVS 33 V)
                                                   │
                                     TPS54331 buck 12.6 V / 3 A (+12C)
                                                   │
                       ┌───────── charge path (P-MOSFET + 1 Ω sense) ─► +BATT ◄─ battery terminal
                       │                                                   │
                     +12C ──► diode-OR (2 x SS54) ◄────────────────────── +BATT
                                         │
                                        VDC  ──► LED arrays, heater, DC motors (A4950)
                                         │
                       ┌─────────────────┼────────────────────┐
                 TPS54302 buck        MIC5205-5.0           (sense dividers
                     +5V              +5VA (motor VREF)      24 V and BATT → ESP32 ADC)
                       │
          AMS1117-3.3 ─► +3V3 (OLED, pot, external ADC)
          +5V ─► ESP32 EXT_5V, Uno, LCD, DHT11, buzzer, LEDs, RS485

 ESP32 ──I2C (GPIO33 SDA / GPIO32 SCL)──┬── Arduino Uno (slave 0x08) ── DHT11, rain sensor, servo, heater, LED arrays 3/4
                                        ├── LCD 16x2 (I2C backpack)
                                        └── OLED
 ESP32 ── LEDs, buzzer, 2 x LED-array MOSFET channels, 2 x DC motor drivers, RS485, pot, button, ADC inputs
```

## Board sections

| Section | What it does |
|---|---|
| Root | Ties the three functional sections together; 4 mounting holes. One I2C bus is shared between the ESP32 and Uno sections. |
| Power | 24 V input with switch, PTC fuse, reverse-polarity diode and TVS. Buck regulator to 12.6 V / 3 A (battery charging voltage for a 3-cell Li-ion pack) with a switchable charge path to the battery terminal. The 12.6 V rail and the battery are diode-ORed into `VDC` (load supply). A second buck makes the 5 V logic rail; an LDO makes 3.3 V; a separate 5 V LDO feeds the motor drivers' reference. Two 100k/10k dividers let the ESP32 measure the 24 V input and the battery. |
| Uno section | Arduino Uno R3 as I2C slave (address `0x08` in our firmware). Reads the DHT11 (D8), rain sensor (analog), two external analog inputs, an SG90 servo (D9) and drives three MOSFET channels: two LED arrays (D3, D5 PWM) and a heater (D13). 3.3 kΩ I2C pull-ups to +5 V. |
| ESP32 section | ESP32-DevKitC-32E with DHT11 input, LCD and OLED connectors, external ADC, potentiometer, red and green indicator LEDs (NPN low-side), buzzer (NPN), RS485 transceiver (MAX485E, with PTC and TVS protection on A/B), two LED-array MOSFET channels and two A4950 brushed-DC-motor drivers. |
| (sheet 5) | Empty placeholder sheet. |

## Power tree

| Rail | Source | Approx. value | Used by |
|---|---|---|---|
| `+24V` | DC jack via switch, PTC 3 A, SS54 diode | 24 V | buck converter, 24 V sense |
| `+12C` | TPS54331 buck (FB 220k/15k) | 12.6 V, 3 A | charge path, `VDC` |
| `+BATT` | battery terminal / charge path (SI2305 P-MOSFET, enabled by a 2N7002 from the adapter-present signal) | battery voltage | `VDC`, battery sense |
| `VDC` | diode-OR of `+12C` and `+BATT` (2 x SS54) | ~12 V | LED arrays, heater, DC motors, 5 V buck, 5VA LDO |
| `+5V` | TPS54302 buck from `VDC` | 5 V (see open question) | ESP32 EXT_5V, Uno, LCD, DHT11, LEDs, buzzer, RS485, servo, rain sensor |
| `+3V3` | AMS1117-3.3 from `+5V` | 3.3 V | OLED, potentiometer, external ADC header |
| `+5VA` | MIC5205-5.0 from `VDC` | 5 V | VREF of the two A4950 motor drivers |

> Open question: the feedback divider drawn for the 5 V buck (100k/22k) gives about 3.3 V with the TPS54302 0.6 V reference. Measure `+5V` on your board before connecting modules.

## Connectors

| Ref | Type | Signal | Notes |
|---|---|---|---|
| J3 | 5.5x2.5 mm barrel jack | 24 V DC in | through SW1 power switch |
| J2 | screw terminal 2p | battery + / − | charged at up to 12.6 V |
| J1 | screw terminal 3p | DHT11 for ESP32 (+5V, DATA → GPIO14, GND) | 3.3 kΩ pull-up to +5 V |
| J19 | screw terminal 3p | DHT11 for Uno (+5V, DATA → D8, GND) | used by our firmware |
| J8 | JST-XH 4p | LCD 16x2 I2C (+5V, GND, SDA, SCL) | |
| J4 | JST-XH 4p | OLED I2C (+3V3, GND, SDA, SCL) | |
| J15 | JST-XH 4p | rain sensor YL-83 | Uno analog input |
| J14, J17 | 3-pin header | external analog inputs to Uno A0/A1 | |
| J18 | 3-pin header | external analog input to ESP32 GPIO0 | 3.3 V |
| J16 | screw terminal 3p | SG90 servo (Uno D9) | |
| J11, J13 | screw terminal 2p | LED array 1 / 2 (ESP32 GPIO13 / GPIO12) | switched low side, `VDC` |
| J12, J6 | screw terminal 2p | LED array 3 / 4 (Uno D3 / D5 PWM) | switched low side, `VDC` |
| J7 | screw terminal 2p | heater (Uno D13) | switched low side, `VDC` |
| J9 | screw terminal 2p | DC motor 1 (pump) | A4950, IN1/IN2 from ESP32 |
| J10 | screw terminal 2p | DC motor 2 | A4950, IN1/IN2 from ESP32 |
| J5 | screw terminal 3p | RS485 A, B, GND | MAX485E, PTC + TVS protected |

## Safety notes

- ESP32 GPIOs are **3.3 V only**. On this board the I2C pull-ups (on the Uno side) and the DHT11 pull-up go to **+5 V**; it works in the lab but is outside the ESP32 rating. Do not add more 5 V pull-ups; prefer 3.3 V modules or a level shifter when you extend the board.
- `VDC` is ~12 V and can deliver several amps: switch off before changing load wiring, check polarity of the battery and 24 V input, and never short the motor or LED-array terminals.
- Use a protected battery pack that matches the 12.6 V charge voltage (3-cell Li-ion). If unsure, run from the 24 V adapter only and leave J2 empty.
- The pump runs through the firmware's safety state machine (STOP / RUN / FAULT, max run time, cool-down). Keep water away from the electronics bay.
