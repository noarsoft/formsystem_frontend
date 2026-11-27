# Form Builder - ระบบสร้างฟอร์มแบบ Drag & Drop

## โมดูลและฟอร์ม

ไปที่แท็บ **Module / Form Builder** (`src/module/`):

1. **สร้างโมดูล** (Key แก้ไม่ได้ + ชื่อ) แล้วเปิดโมดูล
2. **เพิ่มฟอร์ม** ในโมดูล (Key แก้ไม่ได้ + ชื่อ) ฟอร์มแต่ละใบเป็น node บนกราฟ ลากย้ายได้
3. **โยงความสัมพันธ์**: ลากจุด ● ของ node หนึ่งไปวางบนอีก node (จาก → ไป) แล้วเลือกชนิด 1:1, 1:M, M:1, 1M:M1 (หลายต่อหลาย ฝั่ง backend เก็บผ่านตารางเชื่อม) ได้ในตาราง "ความสัมพันธ์" (คลิกป้ายบนเส้นเพื่อดูแถวที่เลือก) ลูกศรบอกแค่ว่าจากฟอร์มไหนไปฟอร์มไหน
4. เลือก node แล้วกด **แก้ไขฟอร์ม** เพื่อเข้า Form Builder; **Export JSON** (หรือดู "JSON ที่จะส่ง backend") ได้ schema + data ของทุกฟอร์มพร้อมความสัมพันธ์ (`modulePayload` ใน `moduleModel.ts`)

ฟอร์มหนึ่งใบคือ control ชนิด `form` ตัวเดียวที่ระดับบนสุด (`form.controls[0]`): `id` คือ key ของฟอร์ม (ตั้งตอนสร้าง แก้ไม่ได้ ลบไม่ได้) ส่วน `name` แก้ได้ที่หน้าโมดูลหรือใน Property Panel ข้อมูลเก็บใน localStorage จนกว่าจะมี backend (`formsystem.modules`)

## คุณสมบัติหลัก

### 1. 🎨 ออกแบบฟอร์ม (Design Mode)
- **Control Palette** - แสดงรายการ controls ทั้งหมดที่สามารถลากมาใช้ได้
  - ช่องกรอกข้อมูล: textbox, textarea, number, date, time, datetime, date_range
  - ตัวเลือก: dropdown, option, checkbox_group, switch, rating, matrix
  - อื่นๆ: label, button, badge
  - โครงสร้าง (ใส่ control ข้างในได้): container, grid, flex, card, accordion, steps

- **Tree (แท็บ "โครงสร้าง" ด้านซ้าย)** - แสดงฟอร์มเป็นกิ่งไม้ (`components/TreePanel.tsx`) คลิกชื่อเพื่อเลือก control/container ที่ซ้อนกันหลายชั้นจนมองไม่เห็นบน canvas แล้ว Property Panel จะแสดงคุณสมบัติของตัวนั้นทันที ▾/▸ ย่อ/ขยายกิ่ง

- **Design Canvas** - พื้นที่ออกแบบแบบซ้อนชั้น (`components/DesignCanvas.tsx`)
  - ลาก control จาก palette มาวางใน container ได้ทุกชนิดและซ้อนกันกี่ชั้นก็ได้ (grid ใน card ใน accordion ฯลฯ)
  - grid: วางลงช่อง (R1C1 ...) ที่ว่าง ส่วน container/flex/card/แผง/ขั้น: วางที่ช่อง "วาง control ที่นี่"
  - accordion / steps: กด "+ เพิ่มแผง" / "+ เพิ่มขั้น" (แต่ละแผง/ขั้นเป็น node `accordion_item` / `step` ที่มี `controls` ของตัวเอง)
  - control ที่มีข้อมูลจะถาม key ก่อนวาง ส่วน container, label, button, badge ตั้ง id ให้เอง
  - คลิกเพื่อเลือก control และแก้ไขคุณสมบัติ ลบได้ (ลบ container จะลบทุกอย่างข้างในและ data ที่ไม่มีใครใช้)

- **Property Panel** - แก้ไขคุณสมบัติของ control ที่เลือก
  - ทั่วไป: ชื่อฟิลด์, placeholder, ข้อความ
  - container: grid (จำนวนคอลัมน์/แถว, gap — หดจนตัด control ที่วางอยู่ไม่ได้), flex (ทิศทาง, gap, wrap, align, justify), card (header/title/subtitle/text/footer), accordion (`always_open`) และแผง (title, open), steps (`submit_text`) และขั้น (title), container (gap)
  - control ที่อยู่ใน grid: colno / rowno / colspan / rowspan (ตรวจว่าไม่ซ้อนและไม่เกิน grid)
  - การตรวจสอบ: required, min/max length, format
  - ตัวเลือก: เพิ่ม/ลบ/แก้ไข options และ matrix (ปรับ data ให้ตรงกันให้เอง)
  - สถานะ: disabled, readonly
  - สไตล์: padding, margin, ขนาดและสีตัวอักษร, เส้นขอบ

### 2. 👁️ ดูตัวอย่าง (Preview Mode)
- แสดงฟอร์มที่สร้างแบบเต็มรูปแบบ
- ทดสอบการกรอกข้อมูล
- ดูข้อมูลที่กรอกแบบ real-time

### 3. 💾 บันทึกและ Export
- บันทึกฟอร์มที่สร้าง
- Export เป็น JSON file

## วิธีใช้งาน

### การเพิ่ม Control ลงฟอร์ม

1. เลือก control ที่ต้องการจาก **Control Palette** ทางซ้าย
2. ลาก control ไปวางในช่อง grid หรือช่อง "วาง control ที่นี่" ของ container ที่ต้องการ (ซ้อนกันได้)
3. control ที่มีข้อมูล: กรอก **Key** (ชื่อตัวแปรสำหรับเก็บข้อมูล) และ **ชื่อฟิลด์** แล้วคลิก "เพิ่มลงฟอร์ม" ส่วน container, label, button, badge วางได้ทันที

### การแก้ไข Control

1. คลิกที่ control ในฟอร์ม
2. แก้ไขคุณสมบัติใน **Property Panel** ทางขวา
3. การเปลี่ยนแปลงจะมีผลทันที

### การลบ Control

1. คลิกที่ปุ่ม 🗑️ บน control ที่ต้องการลบ
2. ยืนยันการลบ

### การปรับขนาด grid

- เลือก grid แล้วแก้ "จำนวนคอลัมน์" / "จำนวนแถว" ใน Property Panel (หดจนตัด control ที่วางอยู่ไม่ได้ จะมีข้อความเตือน)
- เลือก control ที่อยู่ใน grid แล้วแก้ colno / rowno / colspan / rowspan ได้

## โครงสร้างไฟล์

```
builder/
├── FormBuilderEditor.tsx    # Component หลัก
├── builder.css              # Styles
├── components/
│   ├── ControlPalette.tsx   # รายการ controls
│   ├── DesignCanvas.tsx     # พื้นที่ออกแบบ (container ซ้อนชั้นได้)
│   ├── KeyInputModal.tsx    # Modal กำหนด key
│   └── PropertyPanel.tsx    # แก้ไขคุณสมบัติ
└── README.md               # เอกสารนี้
```

## ตัวอย่าง JSON ที่ Export

```json
{
  "form": {
    "controls": [
      {
        "id": "main_grid",
        "type": "grid",
        "columns": 2,
        "rows": 3,
        "controls": [
          {
            "id": "textbox_1234567890",
            "type": "textbox",
            "colno": 0,
            "rowno": 0,
            "label": "ชื่อ-นามสกุล",
            "databinding": "full_name",
            "required": true,
            "value": ""
          }
        ]
      }
    ]
  },
  "data": {
    "full_name": {
      "type": "string",
      "value": ""
    }
  }
}
```

## หมายเหตุ

- Key (databinding) ต้องเป็นตัวอักษร a-z, A-Z, 0-9, _ เท่านั้น
- Key ต้องไม่ซ้ำกัน (และไม่ซ้ำกับ id ของ control อื่น) และใช้เป็น `id` ของ control ด้วย
- สร้าง control ผ่านตัวเดียวกับหน้า Demo: `newSchemaControl` (control แบบ schema: id + ค่าเริ่มต้น) → `schemaToForm` (เติม databinding และสร้าง data) ใน `componenets/libs`
- date_range จะสร้าง 2 keys: `{key}_from` และ `{key}_to`
- matrix จะสร้าง key แยกสำหรับแต่ละคำถาม: `{key}_1`, `{key}_2`, ...
- แท็บ **JSON** แสดงฟอร์มเดียวกันเป็น Schema / Form / Data และโหลด schema (`{ "controls": [...] }`) หรือ `{ "form", "data" }` กลับเข้า builder ได้ (control ตัวแรกต้องเป็น grid)
