// The one place that knows what a newly added control looks like. It returns a schema control
// (an `id` and the defaults, no `databinding`); pass it through schemaToForm() to bind it and
// get its data fields. The Demo editor and the Form Builder both create controls this way.
import type { ControlConfig, TextFormat } from './controlTypes'

export const OTHER_OPTION = 'อื่น ๆ'

export type NewControlType =
  | 'textbox' | 'textarea' | 'number' | 'rating' | 'date' | 'date_range' | 'time' | 'datetime'
  | 'dropdown' | 'checkbox_group' | 'option' | 'matrix' | 'switch' | 'label' | 'button' | 'badge'
  | 'container' | 'grid' | 'flex' | 'card' | 'accordion' | 'steps'

const NEW_TYPES: readonly string[] = [
  'textbox', 'textarea', 'number', 'rating', 'date', 'date_range', 'time', 'datetime',
  'dropdown', 'checkbox_group', 'option', 'matrix', 'switch', 'label', 'button', 'badge',
  'container', 'grid', 'flex', 'card', 'accordion', 'steps',
]

export function isNewControlType(type: string): type is NewControlType {
  return NEW_TYPES.includes(type)
}

// Types that hold no data and need no key: containers and display-only controls.
const KEYLESS_TYPES: readonly string[] = ['label', 'button', 'badge', 'container', 'grid', 'flex', 'card', 'accordion', 'steps']

// True when the new control has data, so the user must choose its key.
export function needsKey(type: NewControlType): boolean {
  return !KEYLESS_TYPES.includes(type)
}

export interface NewControlSpec {
  type: NewControlType
  id: string
  // The field's label; the `text` of a label, button or badge.
  label?: string
  required?: boolean
  // Choice controls: the options. Matrix: its columns.
  options?: string[]
  // Matrix: the question of each row.
  rows?: string[]
  // Textbox: a ready-made format such as phone_th.
  format?: TextFormat
  // Choice controls: add "อื่น ๆ" as the last option with a "โปรดระบุ" text box.
  other?: boolean
  // Position in the parent grid.
  cell?: { colno: number, rowno: number }
}

export function newSchemaControl(spec: NewControlSpec): ControlConfig {
  const { type, id, label = '', required, options = [], rows = [], format, other, cell } = spec
  const base = { id, ...cell }
  switch (type) {
    case 'label':
      return { ...base, type, text: label || 'ข้อความ' }
    case 'button':
      return { ...base, type, text: label || 'ปุ่ม' }
    case 'badge':
      return { ...base, type, text: label || 'ป้าย' }
    case 'container':
      return { ...base, type, controls: [] }
    case 'grid':
      return { ...base, type, columns: 2, rows: 2, controls: [] }
    case 'flex':
      return { ...base, type, is_horizontal: 0, controls: [] }
    case 'card':
      return { ...base, type, header: label || 'การ์ด', controls: [] }
    case 'accordion':
      return { ...base, type, controls: [{ type: 'accordion_item', title: 'แผง 1', open: true, controls: [] }] }
    case 'steps':
      return { ...base, type, controls: [{ type: 'step', title: 'ขั้นที่ 1', controls: [] }] }
    default:
      break
  }

  const input = { ...base, label, ...(required ? { required: true } : {}) }
  switch (type) {
    case 'textbox':
      return { ...input, type, ...(format ? { format } : {}) }
    case 'rating':
      return { ...input, type, display: 'star', min: 1, max: 5 }
    case 'dropdown':
    case 'checkbox_group':
    case 'option': {
      if (options.length === 0) throw new Error('A choice control needs at least one option')
      const all = other ? [...options.filter((option) => option !== OTHER_OPTION), OTHER_OPTION] : options
      return { ...input, type, options: all, ...(other ? { other: {} } : {}) }
    }
    case 'matrix':
      if (options.length === 0 || rows.length === 0) throw new Error('A matrix needs at least one row and one column')
      return { ...input, type, columns: options, rows: rows.map((row) => ({ label: row })) }
    default:
      return { ...input, type }
  }
}
