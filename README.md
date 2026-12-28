# CommPlan TH — ระบบวางแผนการติดต่อสื่อสารวิทยุ AM (HF/NVIS) และ FM (VHF/UHF)

เว็บแอปพลิเคชันวางแผนการติดต่อสื่อสารวิทยุสำหรับพื้นที่ประเทศไทย ในสไตล์ **Tactical Military HUD (ATAK / Glassmorphism)** พัฒนาด้วย **React + Vite + Tailwind CSS + Leaflet.js + Recharts** และ Deploy อัตโนมัติบน **GitHub Pages**

🌐 **Live Demo:** [https://kaijiewpoo.github.io/commplan-th/](https://kaijiewpoo.github.io/commplan-th/)

---

## จุดเด่น UI / UX (Tactical Military HUD)

- **Full-Screen Tactical Map (`100vw × 100vh`)**: แผนที่ Leaflet ขยายเต็มหน้าจอ ปรับโทนสีเข้ม (`brightness(0.78) contrast(1.1) saturate(0.85)`) เพื่อให้เส้นคลื่นและแผง HUD เด่นชัด พร้อมสลับชั้นแผนที่ได้ (OSM ยุทธวิธี / Topo ภูมิประเทศ / Night Ops)
- **Floating Glassmorphism Panels + Tactical Corner Brackets**: แผงควบคุมสถานี (**Control Panel**), แถบสรุปค่าสำคัญ (**HUD Stats**), และแผงกราฟ/Link Budget ด้านล่าง ลอยแบบโปร่งใส (`backdrop-blur-md`) พร้อมขีดมุม `emerald-400` 4 มุม และปุ่ม **พับเก็บ / ขยาย (Collapse/Expand)** อิสระทุกแผง
- **Radar Pulse Beacon**: แอนิเมชันวงคลื่นเรดาร์กระพริบคู่รอบหมุดสถานีแม่ข่าย (**Tx**) และฟอนต์ **Monospace (`JetBrains Mono`)** สำหรับค่าพิกัด Lat/Lon, MGRS, ความถี่ (MHz), ระยะทาง (km), Azimuth (°) และค่า dBm/dB
- **Transparent Tactical Recharts**: กราฟหน้าตัดภูมิประเทศพื้นหลังโปร่งใส เส้นกริดสีเขียวจาง เส้น **LOS ประเรืองแสง (`emerald-400`)** และพื้นที่ภูเขาไล่ระดับสีเขียวเข้มอมดำ

---

## ฟีเจอร์การคำนวณหลัก

### 1. แผนที่ Interactive & แปลงพิกัด Real-time (`WGS84 ↔ MGRS`)
- ปักหมุดและลากย้ายตำแหน่งสถานี **Tx (แม่ข่าย)** และ **Rx (ลูกข่าย)** แบบ Real-time
- แปลงพิกัด **Lat/Lon (WGS84) ↔ MGRS** สองทิศทางทันทีด้วยไลบรารี `mgrs`
- คำนวณระยะทาง (กม. / ไมล์ทะเล / เมตร) และมุมทิศทาง (**Azimuth / Back Azimuth**) อัตโนมัติ

### 2. โหมด FM (VHF 30–300 MHz / UHF 300–3000 MHz)
- ดึงความสูงภูมิประเทศ 50 จุดระหว่าง Tx–Rx จาก **Open-Elevation API** พร้อมระบบ Fallback อัตโนมัติเป็น **OpenTopoData SRTM30m** และ **โหมดจำลองภูมิประเทศประเทศไทย (ออฟไลน์)**
- กราฟหน้าตัดภูมิประเทศ (**Elevation Profile**) แสดง:
  - พื้นดินจริง (MSL) และพื้นดินรวมความโค้งโลก (`K = 4/3`)
  - เส้นความโค้งโลกอ้างอิง (`K = 4/3`)
  - เส้น **Line of Sight (LOS)**
  - ขอบเขต **1st Fresnel Zone (เคลียร์ 60% และ 100%)** พร้อมปักหมุดตำแหน่งภูเขา/อุปสรรคบนแผนที่
- คำนวณ **Radio Horizon**, **FSPL (dB)**, **ITU-R P.526 Knife-Edge Diffraction Loss**, **Link Budget** (`EIRP`, `Rx Power dBm`, `Fade Margin`) และสรุปสถานะ **"ติดต่อได้ชัดเจน / สัญญาณอ่อน / ติดภูเขา"**

### 3. โหมด AM (HF 2–30 MHz / NVIS / Skywave)
- แบบจำลองชั้นไอโอโนสเฟียร์สำหรับละติจูดประเทศไทย (**6°N–20°N**) คำนวณ **LUF / FOT / MUF / foF2** ตามช่วงเวลา (**กลางวัน / เช้า-เย็น / กลางคืน**), กิจกรรมดวงอาทิตย์ (SSN) และระยะทาง
- กราฟพยากรณ์ความถี่ราย 24 ชั่วโมง (เวลาประเทศไทย ICT UTC+7) พร้อมแผนภาพ **มุมยิงคลื่น (Takeoff Angle)**
- ประเมินโหมดคลื่น (**Ground Wave / NVIS / Skywave**) และวาด **วงกลมเตือน Skip Zone** บนแผนที่เมื่อความถี่สูงเกินความถี่วิกฤตสำหรับระยะใกล้

### 4. ฐานข้อมูล Preset (`src/data/presets.json`)
- **ประเภทวิทยุ**: Handheld (5W), Manpack (15–20W), Mobile (25–50W), Base Station (100W)
- **ประเภทสายอากาศ**: Whip (0 dBi), Dipole (2.15 dBi), 1/4 Lambda Ground Plane (2 dBi), Collinear (6 dBi), Yagi (9 dBi), NVIS Inverted-V (4 dBi ที่มุมสูง)
- **สถานการณ์จำลองในไทย 5 เส้นทาง**: ดอยสุเทพ ↔ ลำพูน, เชียงใหม่ ↔ แม่ฮ่องสอน, สังขละบุรี ↔ ลพบุรี (NVIS), กรุงเทพฯ ↔ เชียงใหม่ (Skywave/Skip), หาดใหญ่ ↔ ยะลา

### 5. ส่งออกและพิมพ์รายงาน
- ปุ่ม **ส่งออก CSV** (เข้ารหัส UTF-8 BOM เปิดภาษาไทยใน Excel ได้ทันที)
- ปุ่ม **พิมพ์รายงาน (PDF)** จัดหน้าแบบ Print-friendly A4 เฉพาะสำหรับเอกสารแผนการสื่อสาร

---

## โครงสร้างโปรเจกต์

```text
commplan-th/
├── .github/workflows/deploy.yml   # GitHub Actions สำหรับ Build & Deploy บน GitHub Pages
├── src/
│   ├── data/presets.json          # ฐานข้อมูลวิทยุ สายอากาศ ความถี่ และสถานการณ์จำลองไทย
│   ├── utils/
│   │   ├── geo.js                 # Haversine, Bearing, Great-circle path, WGS84 <-> MGRS
│   │   ├── elevation.js           # Open-Elevation -> OpenTopoData SRTM30m -> Offline Sim
│   │   ├── fmPropagation.js       # K=4/3, LOS, 1st Fresnel Zone, Diffraction, Link Budget
│   │   ├── amPropagation.js       # Thailand 6°N–20°N Ionosphere (LUF/FOT/MUF), Skip Zone
│   │   └── exportReport.js        # ส่งออกรายงาน CSV (UTF-8 BOM)
│   └── components/
│       ├── TacticalHudCard.jsx    # การ์ด Glassmorphism พร้อมขีดมุม Tactical Brackets 4 มุม
│       ├── TacticalMap.jsx        # แผนที่ Leaflet เต็มหน้าจอ + Pulse Ring + Skip Zone
│       ├── SummaryCards.jsx       # แถบ HUD Stats ลอยด้านบน (พับเก็บได้)
│       ├── StationCard.jsx        # แผงตั้งค่าสถานี Tx/Rx และพิกัด MGRS Real-time
│       ├── ElevationProfileChart.jsx  # กราฟหน้าตัดภูมิประเทศ Recharts แบบโปร่งใส
│       ├── AmPropagationChart.jsx # กราฟ HF 24 ชม. และแผนภาพมุมยิง Takeoff Angle
│       ├── LinkBudgetPanel.jsx    # ตาราง Link Budget และรายละเอียดการแพร่กระจายคลื่น
│       └── PrintReport.jsx        # เทมเพลตพิมพ์รายงาน PDF ขนาด A4
└── vite.config.js                 # ตั้งค่า base: '/commplan-th/' สำหรับ GitHub Pages
```

---

## การรันในเครื่อง (Local Development)

```bash
npm install
npm run dev
```

## การ Build และ Deploy บน GitHub Pages

```bash
npm run build
```

เมื่อ Push โค้ดขึ้น Branch `main` ระบบ GitHub Actions (`.github/workflows/deploy.yml`) จะ Build และ Deploy ไปยัง `https://kaijiewpoo.github.io/commplan-th/` อัตโนมัติ
