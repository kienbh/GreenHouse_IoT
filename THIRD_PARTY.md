# Third-party content and notices

The code, documentation and the mechanical CAD in this repository are released under the [MIT License](LICENSE) unless a file or folder says otherwise. The items below are **not** covered by our MIT license, or are covered by their own licenses.

## Control board design – Long Hung Tech Ltd.

The Farm House control board (rev 1.0.1, ESP32 + Arduino Uno) was designed with **Long Hung Tech Ltd.** The original schematic and PCB design files (KiCad / PDF) are **not included** in this repository and are not released under MIT. The board description, pin tables and the overview drawing in [hardware/electronics](hardware/electronics/README.md), [docs/wiring.md](docs/wiring.md) and [docs/img/wiring-overview.svg](docs/img/wiring-overview.svg) were written by us from the board for teaching use.

The mechanical STEP assembly contains a 3D model of the populated board (outline and component bodies, many from the KiCad 3D library, which is CC-BY-SA 4.0 with an exception for use in designs).

## 3D models

- `app/public/models/nhakinh.glb`: greenhouse model generated with **Meshy AI** (meshy.ai) and compressed with glTF-Transform. Use follows Meshy's terms for content generated on our account.
- `app/public/models/nhakinh-cad.glb` and `hardware/mechanical/`: converted from our own SolidWorks assembly. Purchased parts (aluminium extrusion and brackets, screws, fans, Arduino, ESP32 DevKitC, connectors) are modelled after vendor parts; vendor names are used only to identify the parts.
- Plant models in the CAD render are decorative.

## Libraries (fetched by package managers, not vendored, unless noted)

| Library | License | Used in |
|---|---|---|
| Arduino core for ESP32 (espressif32 platform) | LGPL-2.1 / Apache-2.0 | firmware |
| PubSubClient (knolleary) | MIT | firmware, firmware_sleep |
| ArduinoJson (bblanchon) | MIT | firmware |
| Adafruit DHT sensor library, Adafruit Unified Sensor | MIT / Apache-2.0 | firmware/uno_dht, vidu3/uno_dht |
| Adafruit AHTX0 | BSD | lab_nhom sample sketch |
| MQTT.js | MIT | app, lab_nhom/dashboard |
| better-sqlite3 | MIT | app |
| three.js | MIT | app 3D view, web simulator (vendored in `web/vendor/three`, license file kept) |
| Node-RED | Apache-2.0 | lab_nhom/nodered |
| Eclipse Mosquitto | EPL-2.0 / EDL-1.0 | broker (installed separately) |

## Names and logos

"Vietnam Japan University", "VJU" and "BCSE" are names of the university and its programme and are used here only to say where the project comes from.
