// Pure helpers for the Demo page's form editor: add a control to the grid, remove one.
// A new control is built by newSchemaControl() and bound by schemaToForm(), the same flow
// the Form Builder uses.
import type { ControlConfig, FormData, FormDocument, GridConfig, TextFormat } from '../componenets/libs/controlTypes'
import { children, pruneData, removeAt, uniqueId } from '../componenets/libs/controlTree'
import { freeGridCells } from '../componenets/libs/gridLayout'
import type { Cell } from '../componenets/libs/gridLayout'
import { newSchemaControl, OTHER_OPTION } from '../componenets/libs/newControl'
import { schemaToForm } from '../componenets/libs/schema'

export { OTHER_OPTION }
export { bindingsOf, uniqueId } from '../componenets/libs/controlTree'

export const ADDABLE_TYPES = [
  { type: 'textbox', name: 'ช่องข้อความ (textbox)' },
  { type: 'textarea', name: 'ข้อความหลายบรรทัด (textarea)' },
  { type: 'number', name: 'ตัวเลข (number)' },
  { type: 'rating', name: 'ให้คะแนน (rating)' },
  { type: 'date', name: 'วันที่ (date)' },
  { type: 'date_range', name: 'ช่วงวันที่ (date_range)' },
  { type: 'time', name: 'เวลา (time)' },
  { type: 'datetime', name: 'วันและเวลา (datetime)' },
  { type: 'dropdown', name: 'ดรอปดาวน์ (dropdown)' },
  { type: 'checkbox_group', name: 'ติ๊กได้หลายข้อ (checkbox_group)' },
  { type: 'option', name: 'เลือกข้อเดียว (option)' },
  { type: 'matrix', name: 'ตารางคำถาม (matrix)' },
  { type: 'switch', name: 'สวิตช์ (switch)' },
  { type: 'label', name: 'ข้อความกำกับ (label)' },
] as const

export type AddableType = (typeof ADDABLE_TYPES)[number]['type']

export const CHOICE_TYPES: readonly AddableType[] = ['dropdown', 'checkbox_group', 'option']

export type { Cell }

export interface NewControl {
  type: AddableType
  label: string
  required: boolean
  // Choice controls only.
  options: string[]
  cell: Cell
  // textbox only: a ready-made format such as phone_th.
  format?: TextFormat
  // matrix only: the question of each row (`options` are its columns).
  rows?: string[]
  // dropdown / checkbox_group / option: add "อื่น ๆ" with a "โปรดระบุ" text box.
  other?: boolean
}

// The editor works on the first grid at the top of the form.
export function findGrid(form: FormDocument): { index: number, grid: GridConfig } {
  const index = form.controls.findIndex((control) => control.type === 'grid')
  if (index < 0) throw new Error('The demo editor needs a grid at the top level of the form')
  return { index, grid: form.controls[index] as GridConfig }
}

// Cells of the grid not covered by any positioned child (spans included).
export function freeCells(grid: GridConfig): Cell[] {
  return freeGridCells(grid.controls, grid.columns, grid.rows ?? 1)
}

// Adds the control to the grid cell (a row past the last one grows the grid) and creates its
// data keys. Returns new objects; the inputs are not changed.
export function addControl(form: FormDocument, data: FormData, input: NewControl) {
  const { index, grid } = findGrid(form)
  const { colno, rowno } = input.cell
  if (!Number.isInteger(colno) || colno < 0 || colno >= grid.columns || !Number.isInteger(rowno) || rowno < 0) {
    throw new Error(`Cell (colno ${colno}, rowno ${rowno}) is outside the grid`)
  }
  const rows = grid.rows ?? 1
  if (rowno < rows && !freeCells(grid).some((cell) => cell.colno === colno && cell.rowno === rowno)) {
    throw new Error(`Cell (colno ${colno}, rowno ${rowno}) is already used`)
  }
  const id = uniqueId(form, data, input.type)
  const schema = newSchemaControl({
    type: input.type, id, label: input.label, required: input.required, options: input.options,
    rows: input.rows, format: input.format, other: input.other, cell: input.cell,
  })
  const bound = schemaToForm({ controls: [schema] }, data)
  const nextGrid: GridConfig = {
    ...grid,
    rows: Math.max(rows, rowno + 1),
    controls: [...grid.controls, bound.form.controls[0]],
  }
  return {
    id,
    form: { ...form, controls: form.controls.map((c, i) => (i === index ? nextGrid : c)) },
    data: bound.data,
  }
}

export interface ListedControl {
  // Indexes from the grid's controls down through nested `controls`.
  path: number[]
  depth: number
  control: ControlConfig
}

// Every control inside the grid, parents before their children.
export function listControls(form: FormDocument): ListedControl[] {
  const list: ListedControl[] = []
  const visit = (controls: ControlConfig[], path: number[]) => {
    controls.forEach((control, i) => {
      list.push({ path: [...path, i], depth: path.length, control })
      visit(children(control), [...path, i])
    })
  }
  visit(findGrid(form).grid.controls, [])
  return list
}

// Removes the control at `path` (with everything inside it). Data keys it bound to or read in
// visible_if are removed too, unless a remaining control still binds to or reads them.
export function removeControl(form: FormDocument, data: FormData, path: number[]) {
  const { index, grid } = findGrid(form)
  const { controls, removed } = removeAt(grid.controls, path)
  const nextForm = { ...form, controls: form.controls.map((c, i) => (i === index ? { ...grid, controls } : c)) }
  return { form: nextForm, data: pruneData(nextForm.controls, removed, data) }
}
