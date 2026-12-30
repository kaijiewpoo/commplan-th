<div align="center">

# 📡 CommPlan TH

### ระบบวางแผนการติดต่อสื่อสารวิทยุ AM (HF/NVIS) และ FM (VHF/UHF) พื้นที่ประเทศไทย
*Tactical Military HUD • ATAK-Inspired Glassmorphism • Real-time WGS84 / MGRS*

<p>
  <a href="https://kaijiewpoo.github.io/commplan-th/">
    <img src="https://img.shields.io/badge/LIVE_DEMO-เปิดใช้งานเว็บแอป-10b981?style=for-the-badge&logo=githubpages&logoColor=white" alt="Live Demo" />
  </a>
  <a href="https://github.com/kaijiewpoo/commplan-th/actions">
    <img src="https://img.shields.io/github/actions/workflow/status/kaijiewpoo/commplan-th/deploy.yml?style=for-the-badge&label=DEPLOY&logo=githubactions&logoColor=white" alt="Deploy Status" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react&logoColor=61dafb" alt="React" />
  <img src="https://img.shields.io/badge/Vite-6-646cff?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Leaflet.js-1.9-199900?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet" />
  <img src="https://img.shields.io/badge/Recharts-2.15-10b981?style=flat-square" alt="Recharts" />
  <img src="https://img.shields.io/badge/MGRS-WGS84-34d399?style=flat-square" alt="MGRS" />
</p>

👉 **เข้าใช้งานออนไลน์ได้ทันที:** **[https://kaijiewpoo.github.io/commplan-th/](https://kaijiewpoo.github.io/commplan-th/)**

</div>

---

## ✨ ภาพรวมและจุดเด่น (Highlights)

**CommPlan TH** ออกแบบในสไตล์ **Tactical Military HUD (Glassmorphism / ATAK)** ที่วางแผนที่เต็มหน้าจอ `100%` พร้อมแผงควบคุมโปร่งใสแบบพับเก็บได้ ช่วยให้ผู้วางแผนการสื่อสาร วิศวกรวิทยุ และชุดปฏิบัติการภาคสนามในประเทศไทยประเมินคุณภาพสัญญาณได้ทันทีทั้งย่าน **FM (VHF/UHF)** และ **AM (HF/NVIS/Skywave)**

```mermaid
flowchart LR
    A["1. ปักหมุด / ลาก Tx & Rx<br/>หรือพิมพ์พิกัด WGS84 / MGRS"] --> B["2. คำนวณระยะทาง & Azimuth<br/>+ เลือกวิทยุ/สายอากาศ Preset"]
    B --> C{"3. เลือกโหมดการสื่อสาร"}
    C -->|"FM (30–3000 MHz)"| D["ดึงความสูงภูมิประเทศ 50 จุด<br/>K=4/3 • LOS • 1st Fresnel 60%<br/>FSPL • Diffraction • Link Budget"]
    C -->|"AM (2–30 MHz)"| E["แบบจำลองไอโอโนสเฟียร์ไทย 6°N–20°N<br/>LUF / FOT / MUF • Takeoff Angle<br/>Ground Wave / NVIS / Skip Zone"]
    D --> F["4. สรุปสถานะ HUD<br/>& ส่งออก CSV / พิมพ์ PDF"]
    E --> F
```

### เปรียบเทียบความสามารถทั้ง 2 โหมด

| หัวข้อ | 🟢 โหมด FM (VHF 30–300 / UHF 300–3000 MHz) | 🔵 โหมด AM (HF 2–30 MHz / NVIS / Skywave) |
| :--- | :--- | :--- |
| **การแพร่กระจายคลื่น** | แนวสายตา (LOS), ความโค้งโลก (`K = 4/3`), ค่า Clutter Loss (ป่า/เมือง) และ **โหมดสถานีทวนสัญญาณ (Relay 2 ช่วง)** | คลื่นผิวดิน (Ground Wave), NVIS (มุมสูง) และ Skywave |
| **ข้อมูลภูมิประเทศ / บรรยากาศ** | ดึงความสูงจริง **50 จุด** จาก Open-Elevation → Fallback OpenTopoData SRTM30m → โหมดออฟไลน์ | แบบจำลองไอโอโนสเฟียร์ไทย **6°N–20°N** + ดึงค่า **NOAA Space Weather (SFI / Kp) แบบสด** (มีโหมดออฟไลน์) |
| **กราฟวิเคราะห์ (Recharts)** | หน้าตัดภูมิประเทศ, เส้นดิน, ความโค้งโลก, เส้น LOS เรืองแสง, 1st Fresnel Zone 60% | กราฟพยากรณ์ความถี่ราย 24 ชม. (`LUF / FOT / foF2 / MUF`) + แผนภาพมุมยิง (Takeoff Angle) |
| **คำเตือนบนแผนที่** | ปักหมุด `▲` ตำแหน่งภูเขา/สันเขาที่บดบังสัญญาณ | วาดวงกลม Ground Wave และ **วงแหวนสีแดงเตือน Skip Zone** |
| **ค่าคำนวณสำคัญ** | Distance, Bearing, Radio Horizon, FSPL, Diffraction Loss, Rx Power (dBm), Fade Margin | Distance, Bearing, LUF/FOT/MUF/foF2, Takeoff Angle (°), Wave Mode, Skip Distance |

---

## 📖 คู่มือการใช้งาน (Step-by-Step User Guide)

> 💡 **เคล็ดลับ:** ภายในหน้าเว็บแอปมีปุ่ม **`คู่มือใช้งาน`** ที่มุมขวาบนของแถบ HUD สำหรับเปิดดูคำแนะนำแบบรวดเร็วขณะปฏิบัติงานได้ตลอดเวลา

### ขั้นตอนที่ 1 — เริ่มจากแผนที่โล่ง & เลือกโหมดการสื่อสาร
1. เมื่อเปิดโปรแกรม แผนที่ประเทศไทยจะ**เปิดโล่งสะอาด** ไม่มีสถานีจำลองเกะกะ ให้เจ้าหน้าที่ลงจุดปฏิบัติงานจริงของตนเองได้ทันที
2. เลือกโหมด **`FM (VHF/UHF)`** หรือ **`AM (HF/NVIS)`** ที่แถบด้านบน *(หากต้องการทดลองดูตัวอย่างสถานการณ์ในไทย สามารถเปิดเลือกได้จากเมนู **`เพิ่มเติม`** มุมขวาบน)*

### ขั้นตอนที่ 2 — เพิ่มสถานีเองได้ไม่จำกัด (Tx / Rx1, Rx2, Rx3... / Relay)
1. กดปุ่ม **`+ แม่ข่าย Tx`**, **`+ ลูกข่าย Rx`** (เพิ่มได้หลายสถานีเป็นโครงข่าย Radio Net) หรือ **`+ รีเลย์ RLY`** แล้วคลิกจิ้มตำแหน่งบนแผนที่ได้เลย
2. หรือพิมพ์ชื่อสถานที่ในช่อง **ค้นหาสถานที่ในไทย** ด้านขวา แล้วกดเพิ่มเป็น Tx / Rx / RLY ได้ทันที
3. คลิกที่ชื่อสถานีในรายการด้านซ้ายเพื่อขยายแก้ไขชื่อ พิกัด **WGS84 / MGRS**, วิทยุ, สายอากาศ และความสูงเสา (หรือคลิกลากหมุดบนแผนที่ได้แบบ Real-time)

| พื้นที่ตัวอย่างในไทย | พิกัด WGS84 (Lat, Lon) | พิกัด MGRS (1m) |
| :--- | :--- | :--- |
| กรุงเทพฯ | `13.75630, 100.50180` | `47P PR 62366 21280` |
| เชียงใหม่ (ดอยสุเทพ) | `18.80490, 98.92160` | `47Q MA 91738 79242` |

### ขั้นตอนที่ 3 — ตั้งค่าเครื่องวิทยุ สายอากาศ และความถี่
ในแผงควบคุมด้านซ้าย (**Control Panel**) เลือก Preset อุปกรณ์จาก `src/data/presets.json` หรือปรับค่าละเอียด (กำลังส่ง W, ความไวรับ dBm, ความสูงเสา AGL, Cable Loss dB) ได้เอง:

<details>
<summary><strong>📻 ดูรายการ Preset วิทยุและสายอากาศที่มีในระบบ</strong></summary>

#### ประเภทวิทยุ (Radio Presets)
| ประเภท | กำลังส่ง | ความไวรับเริ่มต้น | ความสูงเสาเริ่มต้น |
| :--- | :---: | :---: | :---: |
| **Handheld (วิทยุมือถือ)** | `5 W` | `-116 dBm` | `1.7 ม.` |
| **Manpack (วิทยุสะพายหลัง)** | `15–20 W` | `-118 dBm` | `3.0 ม.` |
| **Mobile (วิทยุติดรถยนต์)** | `25–50 W` | `-119 dBm` | `4.0 ม.` |
| **Base Station (สถานีประจำที่)** | `100 W` | `-121 dBm` | `25.0 ม.` |

#### ประเภทสายอากาศ (Antenna Presets)
| สายอากาศ | อัตราขยาย (Gain) | การใช้งานที่เหมาะสม |
| :--- | :---: | :--- |
| **Whip** | `0 dBi` | วิทยุมือถือ / สะพายหลัง รอบทิศทาง |
| **Dipole** | `2.15 dBi` | อเนกประสงค์ ทั้ง HF และ VHF |
| **1/4 Lambda Ground Plane** | `2 dBi` | ติดรถยนต์ / หลังคาอาคาร (VHF/UHF) |
| **Collinear** | `6 dBi` | สถานีแม่ข่ายรอบทิศทาง (VHF/UHF) |
| **Yagi** | `9 dBi` | เชื่อมโยงทิศทางจุดต่อจุด (หันตาม Azimuth) |
| **NVIS Inverted-V** | `4 dBi` *(ที่มุมสูง)* | HF NVIS ยิงมุมสูง 70°–90° ลด Skip Zone ข้ามภูเขา |

</details>

### ขั้นตอนที่ 4 — อ่านผลวิเคราะห์บน HUD และกราฟ
- **แถบ HUD Stats ด้านบน**: แสดงระยะทาง (`km`), มุมทิศ (`Azimuth / Back Azimuth`), ความถี่ (`MHz`), ค่าสูญเสีย (`Path Loss dB`) และสถานะการสื่อสาร
  - 🟢 **ติดต่อได้ชัดเจน**: แนวสายตาและ 60% Fresnel Zone ปลอดโปร่ง / ความถี่ HF อยู่ในช่วงใช้งาน
  - 🟡 **สัญญาณอ่อน**: กินเขต Fresnel 60%, Fade Margin ต่ำ หรือความถี่ต่ำกว่า LUF / สายอากาศไม่เหมาะกับมุมยิง
  - 🔴 **ติดภูเขา / อยู่ใน Skip Zone**: ภูเขาหรือความโค้งโลกบัง LOS หรือความถี่ HF สูงจนเกิด Skip Zone
- **แผงด้านล่าง**: สลับแท็บดูระหว่าง **กราฟหน้าตัดภูมิประเทศ / HF 24 ชม.** กับ **Link Budget & รายละเอียด** และสามารถกดปุ่ม **พับเก็บ / ขยาย** เพื่อดูแผนที่เต็มจอ
- **เคล็ดลับโหมด AM (HF)**: หากเห็นวงแหวนสีแดง **Skip Zone** ครอบสถานี Rx ให้กดปุ่ม **`ใช้ FOT แนะนำ`** เพื่อให้ระบบปรับความถี่ลงมาอยู่ในช่วงที่สะท้อนชั้น F2 กลับลงมาถึงสถานีลูกข่ายได้

### ขั้นตอนที่ 5 — ส่งออก แชร์ และใช้งานภาคสนาม (KML / CSV / PDF / URL / PWA)
- กด **`แชร์ลิงก์`** เพื่อคัดลอก URL ที่มีพิกัด Tx/Rx/Relay, ความถี่ และอุปกรณ์ทั้งหมด ส่งให้ทีมเปิดดูแผนเดียวกันได้ทันที
- กด **`บันทึก`** ในแผงควบคุม เพื่อเก็บแผนการสื่อสารหลายแผนไว้ในเครื่อง (`localStorage`)
- กด **`KML`** เพื่อส่งออกพิกัดสถานี เส้นทาง และวง Skip Zone ไปเปิดต่อใน **ATAK / Google Earth**
- กด **`CSV`** เพื่อดาวน์โหลดไฟล์ตารางแผนการสื่อสาร (UTF-8 BOM เปิดใน Excel ภาษาไทยไม่เพี้ยน)
- กด **`พิมพ์ PDF`** เพื่อพิมพ์รายงานแผนการสื่อสารขนาด **A4** พร้อม **แผนที่เส้นทางจริง (OpenStreetMap / OpenTopoMap)**, บัญชีรายชื่อทุกสถานี, ตารางสรุปโครงข่าย และ **กราฟเวกเตอร์หน้าตัดภูมิประเทศ / HF 24 ชม.** ในตัว
- รองรับ **PWA (Add to Home Screen)** ติดตั้งลงมือถือ/แท็บเล็ตและใช้งานโหมดออฟไลน์ในพื้นที่สนามได้

- **MIL-STD-2525D / APP-6D Military Radio Symbols**: สัญลักษณ์ทางทหารเหล่าสื่อสาร 6 แบบ (บก.สื่อสาร HQ, หน่วยสื่อสาร, สถานีทวนสัญญาณ, ชุดลาดตระเวน/ทหารราบ, รถสื่อสาร, หอเสาวิทยุ) พร้อมระดับหน่วย (หมู่–กองพลน้อย) และสลับธีมสี **NATO (ฟ้าฝ่ายเรา)** หรือ **HUD (เขียว)** แสดงผลตรงกันทั้งแผนที่, รายการสถานี และรายงาน PDF
- **Cross-Device Responsive (`100dvh` + Touch-Friendly)**: ใช้งานลื่นไหลทั้ง **มือถือ** (มีแถบนำทางด้านล่าง 4 ปุ่ม + Bottom Sheet ไม่บังแผนที่), **แท็บเล็ต**, และ **คอมพิวเตอร์**

> 🔍 **ฟีเจอร์แผนที่ยุทธวิธีเพิ่มเติม:** ช่อง **ค้นหาสถานที่ในไทย** (เช่น *ดอยอินทนนท์*, *แม่สอด*, *เบตง*) ที่ด้านขวาแผนที่ + แถบ **Cursor MGRS HUD** แสดงพิกัดใต้เมาส์แบบ Real-time + Preset รุ่นวิทยุ/สายอากาศไทย (`AN/PRC-77`, `AN/PRC-152`, `Harris HF`, `ICOM/Motorola`, `OE-254`, `AS-2259`)

---

## 🛠️ การรันและพัฒนาในเครื่อง (Local Development)

```bash
# 1. โคลนรีโพซิทอรี
git clone https://github.com/kaijiewpoo/commplan-th.git
cd commplan-th

# 2. ติดตั้งแพ็กเกจ
npm install

# 3. รันโหมดพัฒนา (Dev Server)
npm run dev

# 4. Build สำหรับ Production
npm run build
```

---

## 📁 โครงสร้างโปรเจกต์

```text
commplan-th/
├── .github/workflows/deploy.yml       # GitHub Actions Build & Deploy -> GitHub Pages
├── src/
│   ├── data/presets.json              # ฐานข้อมูลวิทยุ สายอากาศ ความถี่ และสถานการณ์จำลองไทย
│   ├── utils/
│   │   ├── geo.js                     # Haversine, Azimuth, Great-circle path, WGS84 <-> MGRS
│   │   ├── elevation.js               # Open-Elevation -> OpenTopoData SRTM30m -> Offline Terrain Sim
│   │   ├── fmPropagation.js           # K=4/3, LOS, 1st Fresnel Zone 60%, Knife-Edge Diffraction, Link Budget
│   │   ├── amPropagation.js           # Thailand 6°N–20°N Ionosphere (LUF/FOT/MUF/foF2), Skip Zone
│   │   └── exportReport.js            # ส่งออกรายงาน CSV (UTF-8 BOM)
│   └── components/
│       ├── TacticalHudCard.jsx        # การ์ด Glassmorphism พร้อมขีดมุม Tactical Brackets 4 มุม
│       ├── TacticalMap.jsx            # แผนที่ Leaflet 100% Full-Screen + Tx Radar Pulse + Skip Zone
│       ├── SummaryCards.jsx           # แถบ HUD Stats ลอยด้านบน (พับเก็บได้)
│       ├── StationCard.jsx            # ตั้งค่าสถานี Tx/Rx และแปลงพิกัด MGRS Real-time
│       ├── ElevationProfileChart.jsx  # กราฟหน้าตัดภูมิประเทศ Recharts แบบโปร่งใส
│       ├── AmPropagationChart.jsx     # กราฟพยากรณ์ HF 24 ชม. และแผนภาพมุมยิง Takeoff Angle
│       ├── LinkBudgetPanel.jsx        # รายละเอียด Link Budget, Radio Horizon และ Skip Zone
│       ├── UserGuideModal.jsx         # หน้าต่างคู่มือแนะนำการใช้งานในตัวแอป
│       └── PrintReport.jsx            # เทมเพลตพิมพ์รายงาน PDF ขนาด A4
└── vite.config.js                     # ตั้งค่า base: '/commplan-th/' สำหรับ GitHub Pages
```

---

## 🚀 การ Deploy ขึ้น GitHub Pages

โปรเจกต์ตั้งค่า `vite.config.js` (`base: '/commplan-th/'`) และ `.github/workflows/deploy.yml` ไว้เรียบร้อยแล้ว:
1. เปิด **Settings → Pages** บน GitHub แล้วตั้ง **Source** เป็น **GitHub Actions**
2. ทุกครั้งที่ `git push` ขึ้น Branch `main` ระบบจะ Build และอัปเดตหน้าเว็บที่ **[https://kaijiewpoo.github.io/commplan-th/](https://kaijiewpoo.github.io/commplan-th/)** อัตโนมัติ
