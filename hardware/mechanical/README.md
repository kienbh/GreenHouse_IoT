# Mechanical design (CAD)

![Greenhouse CAD render](greenhouse-render.jpg)

| File | What it is |
|---|---|
| `smart_farm_assembly.step.zip` | Full assembly, STEP AP214 exported from SolidWorks 2019 (zipped, 11 MB; unzipped `smart_farm_lap_ghep.STEP`, 53 MB, units: mm) |
| `greenhouse-render.jpg` | Render of the assembly |
| `../../app/public/models/nhakinh-cad.glb` | Web version of the same assembly (assembly tree, part names and colours kept), used by the app's 3D view |

Open the STEP in FreeCAD, Fusion 360, SolidWorks, Onshape or KiCad's 3D viewer. To regenerate the web model see `app/tools/step-to-glb.mjs`.

## Main parts (from the STEP assembly tree)

Part names in the STEP are Vietnamese; English meaning in the second column.

| STEP part name | Part |
|---|---|
| `frame`, `LCF6-2020-500 / -400 / -250` | Frame of 20x20 mm aluminium extrusion (2020 profile), 500, 400 and 250 mm lengths |
| `LBSBL6-2028-C_b` | Corner brackets for the extrusion |
| `0_De_nha` | Base plate |
| `1_tuong_ben_canh_cay`, `1_tuong_ben_canh_mach` | Side walls (plant side, electronics side) |
| `2_tuong_mai_mat_truoc`, `3_mai_nha_mo_cay` | Front wall and roof (roof opens over the plants) |
| `mica 2`, `n?p` | Clear acrylic panels and lid |
| `5_vach_ngan_mach_1_moi`, `5_vach_ngan_mach_2_moi` | Partitions around the electronics bay |
| `7.0_may_bom_lap_ghep`, `7.0_than_may_bom`, `7.1_ga_may_bom` | Water pump assembly, body and bracket |
| `13_Binh_nuoc` | Water tank |
| `10_Quat_thong_gio` | Ventilation fans (2) |
| `15_may_suoi`, `29_C?m_quat_heater` | Heater and heater fan module |
| `9.0_tam_cam_bien_mua`, `9.1_mach_cam_bien_mua` | Rain sensor plate and module (YL-83) |
| `thanh led` | LED bar (grow light) |
| `DHT11` | Temperature / humidity sensor |
| `17_man_hinh_oled` | OLED display |
| `12_pin` | Battery |
| `16_Mach_PCB`, `22_mach_dien_PCB`, `farm_house_PCB.step` | Control board (ESP32 DevKitC-32E + Arduino Uno R3) with its components |
| `21_jack_5.5_power`, `DC Power Plug 2.5x5.5` | 5.5x2.5 mm DC power jack and plug |
| `23_USB_type_B`, `24_USB-B Male`, `25_micro_Usb_male`, `20_port_micro_3.5` | USB ports/cables for Uno and ESP32 |
| `26_c?c d?ng 25mm` | 25 mm PCB standoffs |
| `hexagon socket button head screw JIS B 1174 M3x6, M4x8` | Screws |

Overall outer dimensions are not written in the STEP metadata; measure them in your CAD tool (the longest extrusion is 500 mm).

The plants in the render are decorative models.
