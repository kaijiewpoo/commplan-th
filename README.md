# CommPlan TH — ระบบวางแผนการติดต่อสื่อสารวิทยุ AM (HF/NVIS) และ FM (VHF/UHF)

เว็บแอปพลิเคชันวางแผนการติดต่อสื่อสารวิทยุสำหรับพื้นที่ประเทศไทย พัฒนาด้วย **React + Vite + Tailwind CSS + Leaflet.js + Recharts** และรองรับการ Deploy ขึ้น **GitHub Pages**

## ฟีเจอร์หลัก

1. **แผนที่ยุทธวิธีแบบ Interactive (Leaflet + OpenStreetMap / Topo / Dark Tactical)**
   - ปักหมุดและลากย้ายตำแหน่งสถานี **Tx (แม่ข่าย)** และ **Rx (ลูกข่าย)** แบบ Real-time
   - แปลงพิกัด **WGS84 (Lat/Lon) ↔ MGRS** สองทิศทางแบบ Real-time ด้วยไลบรารี `mgrs`
   - แสดงระยะทาง (กม.), มุมทิศทาง (Azimuth / Back Azimuth), จุดภูเขาบังสัญญาณ (โหมด FM) และวงกลมเตือน **Skip Zone** (โหมด AM)

2. **โหมด FM (VHF 30–300 MHz / UHF 300–3000 MHz)**
   - ดึงความสูงภูมิประเทศ 50 จุดระหว่าง Tx–Rx จาก **Open-Elevation API** พร้อม Fallback อัตโนมัติเป็น **OpenTopoData SRTM30m** และ **โหมดจำลองภูมิประเทศประเทศไทย (ออฟไลน์)**
   - กราฟหน้าตัดภูมิประเทศ (Recharts) แสดงเส้นดิน, เส้นความโค้งโลก (`K = 4/3`), เส้น Line of Sight (LOS) และขอบเขต 1st Fresnel Zone (เคลียร์ 60%)
   - คำนวณ Radio Horizon, FSPL, Knife-Edge Diffraction Loss, Link Budget (EIRP, Rx Power dBm, Fade Margin) และสรุปสถานะ **"ติดต่อได้ชัดเจน / สัญญาณอ่อน / ติดภูเขา"**

3. **โหมด AM (HF 2–30 MHz / NVIS / Skywave)**
   - แบบจำลองชั้นไอโอโนสเฟียร์สำหรับละติจูดประเทศไทย (**6°N–20°N**) คำนวณ **LUF / FOT / MUF / foF2** ตามช่วงเวลา (กลางวัน / เช้า-เย็น / กลางคืน) และระยะทาง
   - กราฟพยากรณ์ความถี่ราย 24 ชั่วโมง (เวลาประเทศไทย ICT) พร้อมแผนภาพมุมยิง (Takeoff Angle)
   - ประเมินโหมดคลื่น (**Ground Wave / NVIS / Skywave**) และวาดวงกลมเตือน **Skip Zone** บนแผนที่เมื่อความถี่สูงเกินไปสำหรับระยะใกล้

4. **ฐานข้อมูล Preset (`src/data/presets.json`)**
   - วิทยุ: Handheld (5W), Manpack (15–20W), Mobile (25–50W), Base Station (100W)
   - สายอากาศ: Whip (0 dBi), Dipole (2.15 dBi), 1/4 Lambda Ground Plane (2 dBi), Collinear (6 dBi), Yagi (9 dBi), NVIS Inverted-V (4 dBi ที่มุมสูง)

5. **ส่งออกและพิมพ์รายงาน**
   - ส่งออกรายงานแผนการสื่อสารเป็นไฟล์ **CSV** (UTF-8 BOM รองรับภาษาไทยใน Excel)
   - พิมพ์รายงานแบบ **Print-friendly PDF** (ขนาด A4)

## การใช้งานในเครื่อง (Local Development)

```bash
npm install
npm run dev
```

## การ Deploy ขึ้น GitHub Pages

1. Push โค้ดขึ้น Branch `main` ของ Repository `https://github.com/kaijiewpoo/commplan-th`
2. ไปที่ **Settings → Pages** บน GitHub แล้วเลือก Source เป็น **GitHub Actions**
3. Workflow `.github/workflows/deploy.yml` จะ Build และ Deploy ไปยัง `https://kaijiewpoo.github.io/commplan-th/` อัตโนมัติ
