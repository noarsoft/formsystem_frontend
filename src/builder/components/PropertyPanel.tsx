import { useState } from 'react'
import type { ReactNode } from 'react'
import { children } from '../../componenets/libs/controlTree'
import type { ControlConfig, FormData, MatrixConfig } from '../../componenets/libs/controlTypes'
import { gridProblem } from '../../componenets/libs/gridLayout'
import type { GridPosition } from '../../componenets/libs/gridLayout'
import { borderWithColorToken, resolveBorderColorToken, resolveColorToken, STYLE_COLOR_TOKENS } from '../../componenets/libs/componentStyle'

// The grid a control sits in: its position is editable and checked against the grid.
export interface GridContext {
  columns: number
  rows?: number
  // Positions of the other controls in the same grid.
  others: GridPosition[]
}

interface PropertyPanelProps {
  control: ControlConfig | null
  data: FormData
  gridContext?: GridContext
  // The changed control, and the new data when the change also affects data fields (options, matrix).
  onControlChange: (control: ControlConfig, data?: FormData) => void
  onClose: () => void
}

const INPUT_TYPES = [
  'textbox', 'textarea', 'number', 'date', 'date_range', 'time', 'datetime', 'rating', 'matrix', 'switch',
  'dropdown', 'checkbox_group', 'option',
]
const PLACEHOLDER_TYPES = ['textbox', 'textarea', 'number', 'date', 'date_range', 'time', 'datetime']
const TEXT_TYPES = ['label', 'button', 'badge', 'switch']
const VARIANTS = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'light', 'dark']
const GAPS = ['0', '1', '2', '3', '4', '5']
const STYLE_FIELDS: { key: string, label: string, hint: string }[] = [
  { key: 'padding', label: 'Padding', hint: 'เช่น 8 หรือ 1rem' },
  { key: 'margin', label: 'Margin', hint: 'เช่น 0 0 1rem' },
  { key: 'font_size', label: 'ขนาดตัวอักษร', hint: 'เช่น 18 หรือ 1.2em' },
]

type Bag = Record<string, unknown>

function Section({ title, children: content }: { title: string, children: ReactNode }) {
  return (
    <div className="property-section">
      <h4 className="property-section-title">{title}</h4>
      {content}
    </div>
  )
}

function TextInput({ id, label, value, placeholder, disabled, onChange }: {
  id: string, label: string, value: string, placeholder?: string, disabled?: boolean, onChange?: (value: string) => void
}) {
  return (
    <div className="property-field">
      <label htmlFor={id}>{label}</label>
      <input
        type="text"
        id={id}
        className="form-control"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.value)}
      />
    </div>
  )
}

function NumberInput({ id, label, value, min, max, onChange }: {
  id: string, label: string, value: number | undefined, min?: number, max?: number, onChange: (value: number | undefined) => void
}) {
  return (
    <div className="property-field">
      <label htmlFor={id}>{label}</label>
      <input
        type="number"
        id={id}
        className="form-control"
        value={value ?? ''}
        min={min}
        max={max}
        onChange={(event) => onChange(event.target.value === '' ? undefined : Number(event.target.value))}
      />
    </div>
  )
}

function Checkbox({ id, label, checked, onChange }: {
  id: string, label: string, checked: boolean, onChange: (checked: boolean) => void
}) {
  return (
    <div className="property-checkbox">
      <input type="checkbox" id={id} checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <label htmlFor={id}>{label}</label>
    </div>
  )
}

function Select({ id, label, value, choices, onChange }: {
  id: string, label: string, value: string, choices: [string, string][], onChange: (value: string) => void
}) {
  return (
    <div className="property-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="form-control" value={value} onChange={(event) => onChange(event.target.value)}>
        {choices.map(([choice, text]) => <option key={choice} value={choice}>{text}</option>)}
      </select>
    </div>
  )
}

const variantChoices: [string, string][] = VARIANTS.map((variant) => [variant, variant])
const gapChoices: [string, string][] = [['', 'ค่าเริ่มต้น (3)'], ...GAPS.map((gap): [string, string] => [gap, gap])]
const styleColorChoices: [string, string][] = [
  ['', 'ค่าเริ่มต้นของธีม'],
  ...STYLE_COLOR_TOKENS.map((token): [string, string] => [
    `var(${token})`,
    token.replace('--color-', '').replaceAll('-', ' '),
  ]),
]

export default function PropertyPanel({ control, data, gridContext, onControlChange, onClose }: PropertyPanelProps) {
  // A rejected change (e.g. a grid size that would cut off a control) and why.
  const [notice, setNotice] = useState<string | null>(null)

  if (!control) {
    return (
      <div className="property-panel">
        <div className="property-empty">
          <div className="property-empty-icon">📝</div>
          <p className="property-empty-text">
            เลือกองค์ประกอบในฟอร์ม
            <br />
            เพื่อแก้ไขคุณสมบัติ
          </p>
        </div>
      </div>
    )
  }

  const type: string = control.type
  const bag = control as unknown as Bag
  const str = (field: string) => (typeof bag[field] === 'string' ? bag[field] as string : '')
  const num = (field: string) => (typeof bag[field] === 'number' ? bag[field] as number : undefined)
  const flag = (field: string) => bag[field] === true
  const commit = (next: Bag, nextData?: FormData) => {
    setNotice(null)
    onControlChange(next as unknown as ControlConfig, nextData)
  }
  // Unset values (undefined, false, '') are removed so the JSON stays short; keepEmpty is for
  // required text such as a title.
  const set = (field: string, value: unknown, keepEmpty = false) => {
    const next: Bag = { ...bag }
    if (value === undefined || value === false || (value === '' && !keepEmpty)) delete next[field]
    else next[field] = value
    commit(next)
  }

  const isInput = INPUT_TYPES.includes(type)
  const style = (bag.style ?? {}) as Bag
  const setStyle = (key: string, value: string) => {
    const next: Bag = { ...style }
    if (value === '') delete next[key]
    else next[key] = /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value
    set('style', Object.keys(next).length > 0 ? next : undefined)
  }

  // ---- grid size and the position of a control inside a grid
  const setGridSize = (field: 'columns' | 'rows', value: number | undefined) => {
    if (value === undefined) return
    const next = { ...bag, [field]: value } as Bag & { columns: number, rows?: number }
    const problem = gridProblem(children(control) as GridPosition[], next.columns, next.rows)
    if (problem) {
      setNotice(`ปรับเป็น ${value} ไม่ได้: ${problem}`)
      return
    }
    commit(next)
  }
  const setPlacement = (field: keyof GridPosition, value: number | undefined) => {
    if (!gridContext || value === undefined) return
    const position: GridPosition = {
      colno: num('colno'), rowno: num('rowno'), colspan: num('colspan'), rowspan: num('rowspan'), [field]: value,
    }
    const problem = gridProblem([...gridContext.others, position], gridContext.columns, gridContext.rows)
    if (problem) {
      setNotice(problem)
      return
    }
    set(field, value)
  }

  // ---- choice options: the data field keeps the same options and one 0/1 per option
  const changeOptions = (options: string[], adjust: (value: number[]) => number[]) => {
    const next: Bag = { ...bag, options }
    const key = bag.databinding
    const field = typeof key === 'string' ? data[key] : undefined
    if (typeof key === 'string' && field?.type === 'number' && field.is_array === 1) {
      commit(next, { ...data, [key]: { ...field, options, value: adjust(field.value) } })
      return
    }
    if (Array.isArray(bag.value)) next.value = adjust(bag.value as number[])
    commit(next)
  }
  const options = Array.isArray(bag.options) ? bag.options as string[] : null

  // ---- matrix: every row has its own data field with the columns as options
  const changeColumns = (matrix: MatrixConfig, columns: string[], adjust: (value: number[]) => number[]) => {
    const nextData: FormData = { ...data }
    for (const row of matrix.rows) {
      const field = row.databinding === undefined ? undefined : data[row.databinding]
      if (row.databinding !== undefined && field?.type === 'number' && field.is_array === 1) {
        nextData[row.databinding] = { ...field, options: columns, value: adjust(field.value) }
      }
    }
    const rows = matrix.rows.map((row) => (row.databinding === undefined && row.value ? { ...row, value: adjust(row.value) } : row))
    commit({ ...bag, columns, rows }, nextData)
  }
  const addMatrixRow = (matrix: MatrixConfig) => {
    const taken = new Set([...Object.keys(data), ...matrix.rows.map((row) => row.databinding)])
    let n = matrix.rows.length + 1
    while (taken.has(`${matrix.id ?? 'matrix'}_${n}`)) n++
    const key = `${matrix.id ?? 'matrix'}_${n}`
    commit(
      { ...bag, rows: [...matrix.rows, { label: `คำถาม ${matrix.rows.length + 1}`, databinding: key }] },
      { ...data, [key]: { type: 'number', is_array: 1, options: matrix.columns, value: matrix.columns.map(() => 0) } },
    )
  }
  const removeMatrixRow = (matrix: MatrixConfig, index: number) => {
    const key = matrix.rows[index].databinding
    const nextData: FormData = { ...data }
    if (key !== undefined) delete nextData[key]
    commit({ ...bag, rows: matrix.rows.filter((_, i) => i !== index) }, nextData)
  }
  const matrix = control.type === 'matrix' ? control : null

  return (
    <div className="property-panel">
      <div className="property-panel-header">
        <h3 className="property-panel-title">คุณสมบัติ</h3>
        <button type="button" className="property-panel-close" onClick={onClose}>
          ✕
        </button>
      </div>

      {notice && <div role="alert" className="alert alert-warning small py-2 mb-3">{notice}</div>}

      <Section title="ทั่วไป">
        <TextInput id="prop-type" label="ประเภท" value={type} disabled />
        <TextInput
          id="prop-id"
          label={type === 'form' ? 'Key ของฟอร์ม (ตั้งตอนสร้าง แก้ไม่ได้)' : 'ID'}
          value={control.id ?? ''}
          disabled
        />
        {isInput && (
          <TextInput id="prop-label" label="ชื่อฟิลด์" value={str('label')} onChange={(value) => set('label', value)} />
        )}
        {typeof bag.databinding === 'string' && (
          <TextInput id="prop-databinding" label="Key (databinding)" value={bag.databinding} disabled />
        )}
        {PLACEHOLDER_TYPES.includes(type) && (
          <TextInput id="prop-placeholder" label="Placeholder" value={str('placeholder')} onChange={(value) => set('placeholder', value)} />
        )}
        {TEXT_TYPES.includes(type) && (
          <TextInput id="prop-text" label="ข้อความ" value={str('text')} onChange={(value) => set('text', value, true)} />
        )}
      </Section>

      {gridContext && (
        <Section title="ตำแหน่งใน Grid">
          <NumberInput id="prop-colno" label="คอลัมน์ (colno เริ่มที่ 0)" value={num('colno')} min={0} onChange={(value) => setPlacement('colno', value)} />
          <NumberInput id="prop-rowno" label="แถว (rowno เริ่มที่ 0)" value={num('rowno')} min={0} onChange={(value) => setPlacement('rowno', value)} />
          <NumberInput id="prop-colspan" label="กินกี่คอลัมน์ (colspan)" value={num('colspan') ?? 1} min={1} onChange={(value) => setPlacement('colspan', value)} />
          <NumberInput id="prop-rowspan" label="กินกี่แถว (rowspan)" value={num('rowspan') ?? 1} min={1} onChange={(value) => setPlacement('rowspan', value)} />
        </Section>
      )}

      {type === 'grid' && (
        <Section title="ตาราง (Grid)">
          <NumberInput id="prop-columns" label="จำนวนคอลัมน์" value={num('columns')} min={1} onChange={(value) => setGridSize('columns', value)} />
          <NumberInput id="prop-grid-rows" label="จำนวนแถว" value={num('rows')} min={1} onChange={(value) => setGridSize('rows', value)} />
          <Select id="prop-gap" label="ระยะห่างช่อง (gap)" value={String(num('gap') ?? '')} choices={gapChoices} onChange={(value) => set('gap', value === '' ? undefined : Number(value))} />
        </Section>
      )}

      {type === 'form' && (
        <Section title="ฟอร์ม (Form)">
          <TextInput id="prop-form-name" label="ชื่อฟอร์ม (name)" value={str('name')} onChange={(value) => set('name', value, true)} />
          <Select id="prop-gap" label="ระยะห่าง (gap)" value={String(num('gap') ?? '')} choices={gapChoices} onChange={(value) => set('gap', value === '' ? undefined : Number(value))} />
        </Section>
      )}

      {type === 'container' && (
        <Section title="กล่อง (Container)">
          <Select id="prop-gap" label="ระยะห่าง (gap)" value={String(num('gap') ?? '')} choices={gapChoices} onChange={(value) => set('gap', value === '' ? undefined : Number(value))} />
        </Section>
      )}

      {type === 'flex' && (
        <Section title="Flex">
          <Select
            id="prop-horizontal"
            label="ทิศทางเรียง"
            value={String(num('is_horizontal') ?? 0)}
            choices={[['0', 'แนวตั้ง'], ['1', 'แนวนอน']]}
            onChange={(value) => set('is_horizontal', Number(value), true)}
          />
          <Select id="prop-gap" label="ระยะห่าง (gap)" value={String(num('gap') ?? '')} choices={gapChoices} onChange={(value) => set('gap', value === '' ? undefined : Number(value))} />
          <Checkbox id="prop-wrap" label="ขึ้นบรรทัดใหม่เมื่อเต็ม (wrap)" checked={flag('wrap')} onChange={(value) => set('wrap', value)} />
          <Select
            id="prop-align"
            label="จัดแนวตั้งฉาก (align)"
            value={str('align')}
            choices={[['', 'ค่าเริ่มต้น'], ['start', 'start'], ['center', 'center'], ['end', 'end'], ['stretch', 'stretch']]}
            onChange={(value) => set('align', value)}
          />
          <Select
            id="prop-justify"
            label="จัดแนวตามทิศทาง (justify)"
            value={str('justify')}
            choices={[['', 'ค่าเริ่มต้น'], ['start', 'start'], ['center', 'center'], ['end', 'end'], ['between', 'between'], ['around', 'around']]}
            onChange={(value) => set('justify', value)}
          />
        </Section>
      )}

      {type === 'card' && (
        <Section title="การ์ด (Card)">
          <TextInput id="prop-header" label="หัวการ์ด (header)" value={str('header')} onChange={(value) => set('header', value)} />
          <TextInput id="prop-title" label="ชื่อเรื่อง (title)" value={str('title')} onChange={(value) => set('title', value)} />
          <TextInput id="prop-subtitle" label="ชื่อรอง (subtitle)" value={str('subtitle')} onChange={(value) => set('subtitle', value)} />
          <TextInput id="prop-card-text" label="ข้อความ (text)" value={str('text')} onChange={(value) => set('text', value)} />
          <TextInput id="prop-footer" label="ท้ายการ์ด (footer)" value={str('footer')} onChange={(value) => set('footer', value)} />
        </Section>
      )}

      {type === 'accordion' && (
        <Section title="Accordion">
          <Checkbox id="prop-always-open" label="เปิดได้หลายแผงพร้อมกัน (always_open)" checked={flag('always_open')} onChange={(value) => set('always_open', value)} />
          <p className="property-field-hint">เพิ่ม/ลบแผงที่ปุ่มบนตัว accordion ในพื้นที่ออกแบบ</p>
        </Section>
      )}

      {type === 'accordion_item' && (
        <Section title="แผง (Accordion item)">
          <TextInput id="prop-item-title" label="ชื่อแผง (title)" value={str('title')} onChange={(value) => set('title', value, true)} />
          <Checkbox id="prop-open" label="เปิดไว้ตอนเริ่ม (open)" checked={flag('open')} onChange={(value) => set('open', value)} />
        </Section>
      )}

      {type === 'steps' && (
        <Section title="Steps">
          <TextInput id="prop-submit-text" label="ข้อความปุ่มส่ง (submit_text)" value={str('submit_text')} onChange={(value) => set('submit_text', value)} />
          <p className="property-field-hint">เพิ่ม/ลบขั้นที่ปุ่มบนตัว steps ในพื้นที่ออกแบบ</p>
        </Section>
      )}

      {type === 'step' && (
        <Section title="ขั้น (Step)">
          <TextInput id="prop-step-title" label="ชื่อขั้น (title)" value={str('title')} onChange={(value) => set('title', value, true)} />
        </Section>
      )}

      {(type === 'button' || type === 'badge') && (
        <Section title="รูปแบบ">
          <Select id="prop-variant" label="สี (variant)" value={str('variant') || 'primary'} choices={variantChoices} onChange={(value) => set('variant', value)} />
          {type === 'button' && (
            <Checkbox id="prop-outline" label="แบบเส้นขอบ (outline)" checked={flag('outline')} onChange={(value) => set('outline', value)} />
          )}
          {type === 'badge' && (
            <Checkbox id="prop-pill" label="ขอบมน (pill)" checked={flag('pill')} onChange={(value) => set('pill', value)} />
          )}
        </Section>
      )}

      {isInput && (
        <Section title="การตรวจสอบ">
          <Checkbox id="prop-required" label="จำเป็นต้องกรอก (Required)" checked={flag('required')} onChange={(value) => set('required', value)} />
          {flag('required') && (
            <TextInput
              id="prop-required-message"
              label="ข้อความแจ้งเตือน"
              value={str('required_message')}
              placeholder="กรุณากรอกข้อมูล"
              onChange={(value) => set('required_message', value)}
            />
          )}

          {(type === 'textbox' || type === 'textarea') && (
            <>
              <NumberInput id="prop-min-length" label="ความยาวขั้นต่ำ" value={num('min_length')} min={0} onChange={(value) => set('min_length', value)} />
              <NumberInput id="prop-max-length" label="ความยาวสูงสุด" value={num('max_length')} min={0} onChange={(value) => set('max_length', value)} />
            </>
          )}
          {type === 'textbox' && (
            <Select
              id="prop-format"
              label="รูปแบบ"
              value={str('format')}
              choices={[
                ['', 'ไม่กำหนด'], ['email', 'อีเมล'], ['phone_th', 'เบอร์โทรศัพท์ไทย'], ['thai_id', 'เลขบัตรประชาชน'],
                ['postcode_th', 'รหัสไปรษณีย์'], ['digits', 'ตัวเลขเท่านั้น'],
              ]}
              onChange={(value) => set('format', value)}
            />
          )}

          {type === 'number' && (
            <>
              <NumberInput id="prop-min" label="ค่าต่ำสุด" value={num('min')} onChange={(value) => set('min', value)} />
              <NumberInput id="prop-max" label="ค่าสูงสุด" value={num('max')} onChange={(value) => set('max', value)} />
              <NumberInput id="prop-decimals" label="ทศนิยม" value={num('decimals') ?? 0} min={0} onChange={(value) => set('decimals', value ?? 0)} />
              <TextInput id="prop-unit" label="หน่วย" value={str('unit')} placeholder="เช่น บาท, กก." onChange={(value) => set('unit', value)} />
            </>
          )}
        </Section>
      )}

      {options && (
        <Section title="ตัวเลือก">
          {options.map((option, index) => (
            <div key={index} className="property-field">
              <label htmlFor={`prop-option-${index}`}>ตัวเลือก {index + 1}</label>
              <div className="input-group">
                <input
                  type="text"
                  id={`prop-option-${index}`}
                  className="form-control"
                  value={option}
                  onChange={(event) => changeOptions(options.map((o, i) => (i === index ? event.target.value : o)), (value) => value)}
                />
                <button
                  type="button"
                  className="btn btn-outline-danger"
                  aria-label={`ลบตัวเลือก ${index + 1}`}
                  onClick={() => changeOptions(options.filter((_, i) => i !== index), (value) => value.filter((_, i) => i !== index))}
                  disabled={options.length <= 1}
                >
                  🗑️
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-sm btn-outline-primary w-100"
            onClick={() => changeOptions([...options, `ตัวเลือก ${options.length + 1}`], (value) => [...value, 0])}
          >
            + เพิ่มตัวเลือก
          </button>

          {type === 'dropdown' && (
            <div className="mt-3">
              <Checkbox id="prop-multiple" label="เลือกได้หลายตัวเลือก" checked={flag('multiple')} onChange={(value) => set('multiple', value)} />
            </div>
          )}
          {(type === 'checkbox_group' || type === 'option') && (
            <div className="mt-3">
              <Checkbox id="prop-inline" label="เรียงแนวนอน (inline)" checked={flag('inline')} onChange={(value) => set('inline', value)} />
            </div>
          )}
        </Section>
      )}

      {matrix && (
        <>
          <Section title="คำถาม (Rows)">
            {matrix.rows.map((row, index) => (
              <div key={index} className="mb-3" style={{ border: '1px solid var(--color-outline-variant)', borderRadius: '4px', padding: '0.75rem' }}>
                <TextInput
                  id={`prop-row-${index}`}
                  label={`คำถาม ${index + 1}`}
                  value={row.label}
                  placeholder="ข้อความคำถาม"
                  onChange={(value) => commit({ ...bag, rows: matrix.rows.map((r, i) => (i === index ? { ...r, label: value } : r)) })}
                />
                {row.databinding !== undefined && (
                  <TextInput id={`prop-row-key-${index}`} label="Key" value={row.databinding} disabled />
                )}
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger w-100"
                  onClick={() => removeMatrixRow(matrix, index)}
                  disabled={matrix.rows.length <= 1}
                >
                  🗑️ ลบคำถาม
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-sm btn-outline-primary w-100" onClick={() => addMatrixRow(matrix)}>
              + เพิ่มคำถาม
            </button>
          </Section>

          <Section title="คำตอบ (Columns)">
            {matrix.columns.map((column, index) => (
              <div key={index} className="property-field">
                <label htmlFor={`prop-column-${index}`}>คำตอบ {index + 1}</label>
                <div className="input-group">
                  <input
                    type="text"
                    id={`prop-column-${index}`}
                    className="form-control"
                    value={column}
                    onChange={(event) => changeColumns(matrix, matrix.columns.map((c, i) => (i === index ? event.target.value : c)), (value) => value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-danger"
                    aria-label={`ลบคำตอบ ${index + 1}`}
                    onClick={() => changeColumns(matrix, matrix.columns.filter((_, i) => i !== index), (value) => value.filter((_, i) => i !== index))}
                    disabled={matrix.columns.length <= 1}
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              className="btn btn-sm btn-outline-primary w-100"
              onClick={() => changeColumns(matrix, [...matrix.columns, `ตัวเลือก ${matrix.columns.length + 1}`], (value) => [...value, 0])}
            >
              + เพิ่มคำตอบ
            </button>
            <div className="mt-3">
              <Checkbox id="prop-matrix-multiple" label="เลือกได้หลายคำตอบต่อคำถาม" checked={flag('multiple')} onChange={(value) => set('multiple', value)} />
            </div>
          </Section>
        </>
      )}

      {type === 'rating' && (
        <Section title="การแสดงผล">
          <Select
            id="prop-display"
            label="รูปแบบ"
            value={str('display') || 'star'}
            choices={[['star', 'ดาว'], ['number', 'ตัวเลข']]}
            onChange={(value) => set('display', value, true)}
          />
          <NumberInput id="prop-rating-min" label="คะแนนต่ำสุด" value={num('min') ?? 1} onChange={(value) => set('min', value ?? 1, true)} />
          <NumberInput id="prop-rating-max" label="คะแนนสูงสุด" value={num('max') ?? 5} onChange={(value) => set('max', value ?? 5, true)} />
        </Section>
      )}

      {isInput && (
        <Section title="สถานะ">
          <Checkbox id="prop-disabled" label="ปิดการใช้งาน (Disabled)" checked={flag('disabled')} onChange={(value) => set('disabled', value)} />
          <Checkbox id="prop-readonly" label="อ่านอย่างเดียว (Readonly)" checked={flag('readonly')} onChange={(value) => set('readonly', value)} />
        </Section>
      )}

      <Section title="สไตล์ (style)">
        <Select
          id="prop-style-color"
          label="สีตัวอักษร"
          value={resolveColorToken(style.color, '--color-text-base')}
          choices={styleColorChoices}
          onChange={(value) => setStyle('color', value)}
        />
        <Select
          id="prop-style-border"
          label="สีเส้นขอบ"
          value={resolveBorderColorToken(style.border ?? style.boarder)}
          choices={styleColorChoices}
          onChange={(value) => setStyle('border', value ? borderWithColorToken(style.border ?? style.boarder, value) : '')}
        />
        <p className="property-field-hint">เลือกสีจาก Figma tokens เท่านั้น; สีอิสระเดิมจะถูกจับคู่กับ token ที่ใกล้เคียง</p>
        {STYLE_FIELDS.map((field) => (
          <TextInput
            key={field.key}
            id={`prop-style-${field.key}`}
            label={field.label}
            value={style[field.key] === undefined ? '' : String(style[field.key])}
            placeholder={field.hint}
            onChange={(value) => setStyle(field.key, value)}
          />
        ))}
      </Section>
    </div>
  )
}
