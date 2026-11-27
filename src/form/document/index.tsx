import { useMemo, useState } from 'react'
import FormBuilder from '../../componenets/libs/Formbuilder'
import type { FormData, FormDocument } from '../../componenets/libs/controlTypes'
import { formToSchema, schemaToForm } from '../../componenets/libs/schema'
import { validateForm } from '../../componenets/libs/validation'
import { commonProps, controlDocs, schemaExample, visibleIfExample } from './docs'
import type { ControlDoc, PropDoc } from './docs'

function PropTable({ props }: { props: PropDoc[] }) {
  return (
    <div className="table-responsive">
      <table className="table table-sm align-middle">
        <thead>
          <tr><th>Property</th><th>Type</th><th>Default</th><th>Description</th></tr>
        </thead>
        <tbody>
          {props.map((prop) => (
            <tr key={prop.name}>
              <td><code>{prop.name}</code></td>
              <td><code>{prop.type}</code></td>
              <td>{prop.default ? <code>{prop.default}</code> : '-'}</td>
              <td>{prop.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ControlSection({ doc }: { doc: ControlDoc }) {
  const [form, setForm] = useState<FormDocument>({ controls: doc.examples })
  const [data, setData] = useState<FormData | undefined>(doc.data)
  // Shows what a button / steps submit sends to FormBuilder's onAction.
  const [action, setAction] = useState<string | null>(null)

  return (
    <section id={`doc-${doc.type}`} className="mb-5">
      <h3 className="h4">
        <code>{doc.type}</code> <span className="badge text-bg-secondary fs-6">{doc.group}</span>
      </h3>
      <p>{doc.summary}</p>
      <PropTable props={doc.props} />
      <div className="row g-3">
        <div className="col-lg-6">
          <h4 className="h6">ตัวอย่างที่ใช้งานได้จริง</h4>
          <div className="border rounded p-3">
            <FormBuilder
              form={form}
              onChange={setForm}
              data={data}
              onDataChange={setData}
              onAction={(button) => setAction(`onAction: ${button.id ?? button.text}`)}
            />
            {action && <div role="status" className="small text-body-secondary mt-3">{action}</div>}
          </div>
        </div>
        <div className="col-lg-6">
          <h4 className="h6">JSON (อัปเดตตามการแก้ไข)</h4>
          <pre className="rounded mb-0" style={{ maxHeight: 320 }}>
            {JSON.stringify(form, null, 2)}
            {data && `\n\n// data\n${JSON.stringify(data, null, 2)}`}
          </pre>
        </div>
      </div>
    </section>
  )
}

function SchemaSection() {
  const generated = useMemo(() => schemaToForm(schemaExample), [])
  const [form, setForm] = useState<FormDocument>(generated.form)
  const [data, setData] = useState<FormData>(generated.data)

  return (
    <section id="doc-schema" className="mb-5">
      <h3 className="h4 mt-4">Schema → form + data</h3>
      <p>
        schema คือ JSON ของฟอร์มที่แต่ละช่องมีแค่ <code>id</code> กับค่าเริ่มต้นใน <code>value</code> (ไม่ต้องเขียน{' '}
        <code>databinding</code> และไม่ต้องเขียน data เอง) ส่งให้ <code>schemaToForm(schema, data?)</code> จาก{' '}
        <code>libs/schema.ts</code> จะได้ <code>{'{ form, data }'}</code>: <code>form</code> คือ controls ที่เติม{' '}
        <code>databinding</code> แล้ว และ <code>data</code> สร้างจาก <code>value</code> (ถ้าส่ง data เดิมมาด้วย ค่าเดิมชนะ)
        ส่วน <code>formToSchema(form, data)</code> ย้อนกลับ: เอาค่าใน data ใส่คืนเป็น <code>value</code>{' '}
        <code>schemaToData(schema, data?)</code> คืนเฉพาะ data
      </p>
      <ul>
        <li>key ใน data = <code>databinding</code> ถ้าเขียนไว้ ไม่งั้นใช้ <code>id</code></li>
        <li><code>date_range</code> ได้ key <code>{'{id}_from'}</code> และ <code>{'{id}_to'}</code> (ค่าจาก <code>value_from</code> / <code>value_to</code>)</li>
        <li>แถวของ <code>matrix</code> ได้ key <code>{'{id}_1'}</code>, <code>{'{id}_2'}</code> ... (ค่าจาก <code>value</code> ของแถว)</li>
        <li>ช่อง "อื่น ๆ" ของตัวเลือก (<code>{'other: {}'}</code>) ได้ key <code>{'{key}_other'}</code></li>
        <li>control ที่ไม่มี <code>id</code> และไม่มี <code>databinding</code> (และ label, button, badge) ไม่ถูกผูก ค่าอยู่ใน <code>value</code> ตามเดิม</li>
        <li>
          container ทุกชนิดเก็บลูกใน <code>controls</code>: <code>container</code>, <code>grid</code>, <code>flex</code>, <code>card</code>{' '}
          และ <code>accordion</code> / <code>steps</code> ที่ลูกต้องเป็น node <code>accordion_item</code> / <code>step</code> (มี <code>title</code> และ{' '}
          <code>controls</code> ของตัวเอง) ทุก node ต้องมี <code>type</code> ไม่งั้นจะ throw <code>Unsupported control type</code>
        </li>
        <li>หน้า Demo และ Form Builder (แท็บ JSON) โหลด schema หรือ <code>{'{ "form", "data" }'}</code> ผ่าน <code>parseFormJson</code> และสร้าง control ใหม่ด้วยตัวเดียวกัน (<code>newSchemaControl</code> → <code>schemaToForm</code>)</li>
      </ul>
      <p>
        ทุก component สืบจาก <code>Component</code> (จัดการ <code>id</code> และ <code>style</code> จาก JSON): ตัวที่ใส่ control อื่นสืบผ่าน{' '}
        <code>Container</code> (grid, flex, card, accordion, steps) ตัวที่รับข้อมูลสืบผ่าน <code>Control</code> (label, ช่องแสดง <code>*</code> และข้อความ error)
        ส่วน label, button, badge ใช้ <code>Component</code> ตรง ๆ
      </p>
      <div className="row g-3">
        <div className="col-lg-4">
          <h4 className="h6">schema (ใส่แค่ id + value)</h4>
          <pre className="rounded mb-0" style={{ maxHeight: 420 }}>{JSON.stringify(schemaExample, null, 2)}</pre>
        </div>
        <div className="col-lg-4">
          <h4 className="h6">ฟอร์มที่สร้างจาก schema (แก้ได้)</h4>
          <div className="border rounded p-3">
            <FormBuilder form={form} onChange={setForm} data={data} onDataChange={setData} />
          </div>
        </div>
        <div className="col-lg-4">
          <h4 className="h6">data และ formToSchema (อัปเดตตามที่กรอก)</h4>
          <pre className="rounded mb-0" style={{ maxHeight: 420 }}>
            {JSON.stringify(data, null, 2)}
            {`\n\n// formToSchema(form, data)\n${JSON.stringify(formToSchema(form, data), null, 2)}`}
          </pre>
        </div>
      </div>
    </section>
  )
}

function VisibleIfSection() {
  const [form, setForm] = useState<FormDocument>(visibleIfExample.form)
  const [data, setData] = useState<FormData>(visibleIfExample.data)
  const errors = validateForm(form, data)

  return (
    <section id="doc-visible_if" className="mb-5">
      <h3 className="h4 mt-4">แสดง/ซ่อนตามเงื่อนไข (<code>visible_if</code>)</h3>
      <p>
        ใส่ <code>visible_if</code> ใน control ใดก็ได้ (รวมถึงกล่อง/การ์ด ซึ่งจะซ่อนทุกอย่างข้างใน) ให้แสดงเฉพาะเมื่อคำตอบใน
        data ตรงเงื่อนไข <code>field</code> คือ key ใน data ส่วนช่องตัวเลือกเทียบกับชื่อตัวเลือก
      </p>
      <ul>
        <li><code>{'{ "field": "gender", "equals": "อื่น ๆ" }'}</code> ตอบ "อื่น ๆ" → แสดง</li>
        <li><code>{'{ "field": "disease", "not_equals": "ไม่มี" }'}</code> ตอบแล้วและไม่ใช่ "ไม่มี" → แสดง (ยังไม่ตอบ = ซ่อน)</li>
        <li><code>{'{ "field": "education", "in": ["ปริญญาโท", "ปริญญาเอก"] }'}</code> ตอบข้อใดข้อหนึ่ง → แสดง</li>
        <li><code>{'{ "field": "phone", "filled": true }'}</code> กรอกแล้ว → แสดง (<code>false</code> = ยังว่าง → แสดง)</li>
        <li><code>{'[ {...}, {...} ]'}</code> ทุกข้อต้องจริง</li>
      </ul>
      <p>
        ช่องที่ถูกซ่อนไม่ถูกตรวจ required/รูปแบบ และค่าใน data ยังอยู่ (เปลี่ยนใจกลับมาค่าเดิมยังอยู่)
        อ้าง key ที่ไม่มีใน data หรือใส่เงื่อนไขไม่ครบ/เกิน 1 แบบจะ throw error
      </p>
      <div className="row g-3">
        <div className="col-lg-6">
          <h4 className="h6">ตัวอย่างที่ใช้งานได้จริง</h4>
          <div className="border rounded p-3">
            <FormBuilder form={form} onChange={setForm} data={data} onDataChange={setData} />
            <div className="small text-body-secondary mt-3" role="status">
              validateForm: {errors.length === 0 ? 'ผ่าน' : errors.map((e) => `${e.id}: ${e.message}`).join(', ')}
            </div>
          </div>
        </div>
        <div className="col-lg-6">
          <h4 className="h6">data (อัปเดตตามการแก้ไข)</h4>
          <pre className="rounded mb-0" style={{ maxHeight: 420 }}>{JSON.stringify(data, null, 2)}</pre>
        </div>
      </div>
    </section>
  )
}

export default function ControlDocument() {
  return (
    <div>
      <h2>Control documentation</h2>
      <p>
        ฟอร์มคือ JSON ที่มีอาร์เรย์ <code>controls</code> ส่งให้{' '}
        <code>{'<FormBuilder form={form} onChange={setForm} />'}</code>{' '}
        ค่าที่ผู้ใช้กรอกจะถูกเขียนกลับเข้า <code>value</code> ของ control นั้น ๆ แล้วเรียก{' '}
        <code>onChange</code> ด้วยเอกสารใหม่ (ไม่แก้ข้อมูลเดิม) สไตล์ใช้ Bootstrap 5.3 จาก CDN
        ส่วน checkbox, radio และ dropdown เป็น div ที่เขียนเอง (ไม่ใช้ input/select ของเบราว์เซอร์)
      </p>
      <pre>{`{ "controls": [ { "type": "textbox", "id": "name", "label": "ชื่อ", "value": "" } ] }`}</pre>

      <h3 className="h4 mt-4">Data binding</h3>
      <p>
        control ที่มี <code>databinding</code> จะอ่าน/เขียนค่าจาก <code>data</code> ที่ส่งให้{' '}
        <code>{'<FormBuilder data={data} onDataChange={setData} />'}</code> โดยค่าใน data ชนะ{' '}
        <code>value</code> ที่เขียนใน control เสมอ ถ้า key ไม่มีใน data หรือชนิดไม่ตรงจะ throw error
        ช่องข้อความใช้ <code>{'{ "type": "string", "value": "..." }'}</code> ส่วนตัวเลือกใช้{' '}
        <code>{'{ "type": "number", "is_array": 1, "options": [...], "value": [0, 1] }'}</code>{' '}
        (<code>options</code> ใน data ชนะ <code>options</code> ใน control) ส่วนวันที่ใช้{' '}
        <code>{'{ "type": "number", "value": 25681118 }'}</code> เวลาใช้ <code>1430</code>{' '}
        และวันเวลาใช้ <code>256811181430</code>
      </p>

      <h3 className="h4 mt-4">Validation (required)</h3>
      <p>
        ช่องกรอกและช่องตัวเลือก (textbox, number, date, date_range, time, datetime, textarea, dropdown, checkbox_group, option, matrix, switch, rating) ตั้ง{' '}
        <code>{'"required": true'}</code> ได้ จะมี <span className="text-danger">*</span> หลัง label
        และถ้าค่าว่าง (สำหรับ switch คือยังปิดอยู่) จะแสดงข้อความสีแดงใต้ช่อง (เปลี่ยนข้อความด้วย <code>required_message</code>)
        ข้อความจะขึ้นหลังผู้ใช้แก้ช่องนั้น หรือขึ้นทุกช่องพร้อมกันเมื่อส่ง{' '}
        <code>{'<FormBuilder showErrors />'}</code> (เช่น หลังกดปุ่มส่ง) ตรวจทั้งฟอร์มด้วย{' '}
        <code>validateForm(form, data)</code> จาก <code>libs/validation.ts</code> ซึ่งคืนรายการ{' '}
        <code>{'{ id, message }'}</code> (อาร์เรย์ว่าง = ผ่าน)
      </p>
      <p>
        textbox และ textarea ตรวจเพิ่มได้ด้วย <code>min_length</code> / <code>max_length</code>,{' '}
        <code>format</code> (email, phone_th, thai_id, postcode_th, digits) และ <code>pattern</code> (regex)
        ตรวจตามลำดับ ห้ามว่าง → ความยาว → รูปแบบ แล้วแสดงข้อความแรกที่ไม่ผ่าน ค่าว่างที่ไม่ required ถือว่าผ่าน
      </p>

      <h3 className="h4 mt-4">disabled กับ readonly</h3>
      <p>
        ทั้งสองแก้ค่าไม่ได้ และ<strong>ไม่ถูกตรวจ</strong> (required/รูปแบบ) เพราะผู้ใช้แก้ไม่ได้อยู่แล้ว ต่างกันที่
        <code>disabled</code> = สีจาง กด/โฟกัสไม่ได้ ("ตอนนี้ใช้ไม่ได้") ส่วน <code>readonly</code> = หน้าตาปกติ
        โฟกัส/คัดลอกได้ ("ดูได้แต่แก้ไม่ได้") ช่องวันที่/เวลาแบบ readonly จะซ่อนปุ่ม 📅 ใส่ทีละช่องได้ หรือทั้งฟอร์มด้วย{' '}
        <code>{'<FormBuilder readonly />'}</code> (เช่น หน้าเจ้าหน้าที่ดูใบสมัคร) ซึ่งจะไม่แสดงข้อความเตือนด้วย
      </p>

      <VisibleIfSection />

      <SchemaSection />

      <h3 className="h4 mt-4">Properties ที่ทุก control ใช้ร่วมกัน</h3>
      <PropTable props={commonProps} />

      <ul className="list-inline">
        {controlDocs.map((doc) => (
          <li key={doc.type} className="list-inline-item">
            <a href={`#doc-${doc.type}`}>{doc.type}</a>
          </li>
        ))}
      </ul>

      {controlDocs.map((doc) => <ControlSection key={doc.type} doc={doc} />)}
    </div>
  )
}
