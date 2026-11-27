// Converts between a schema and a form + data pair.
//
// A schema is a FormDocument whose input controls are identified by `id` and carry their
// default in `value` (no `databinding` needed). The data key of a control is
// `databinding ?? id`; keys that are derived from the id:
//   date_range  -> `${id}_from` / `${id}_to`
//   matrix row  -> `${id}_${row number}`
//   other text  -> `${key}_other`
//
//   schemaToForm: schema (+ existing data) -> form with `databinding` + data (value = default)
//   formToSchema: form + data -> schema (data values go back inline as `value`)
//
// Controls without an id or databinding stay unbound and keep their inline value.
import type { ControlConfig, FormData, FormDocument } from './controlTypes'
import { validateForm } from './validation'

type Field = FormData[string]

// Every control type the renderer knows; the Record makes the compiler flag a missing one.
const CONTROL_TYPES: Record<ControlConfig['type'], true> = {
  textbox: true, date: true, date_range: true, time: true, datetime: true, textarea: true, number: true,
  rating: true, matrix: true, switch: true, label: true, dropdown: true, checkbox_group: true, option: true,
  button: true, container: true, form: true, grid: true, flex: true, accordion: true, accordion_item: true, steps: true,
  step: true, card: true, badge: true,
}

function without<T extends object>(object: T, ...keys: string[]): T {
  const copy = { ...object } as Record<string, unknown>
  for (const key of keys) delete copy[key]
  return copy as T
}

function mapChildren(control: ControlConfig, map: (controls: ControlConfig[]) => ControlConfig[]): ControlConfig {
  switch (control.type) {
    case 'container':
    case 'form':
    case 'grid':
    case 'flex':
    case 'accordion':
    case 'steps':
    case 'accordion_item':
    case 'step':
      if (!Array.isArray(control.controls)) throw new Error(`Control "${name(control)}" needs a "controls" list`)
      return { ...control, controls: map(control.controls) } as ControlConfig
    case 'card':
      return control.controls ? { ...control, controls: map(control.controls) } : control
    default:
      return control
  }
}

function transform(controls: ControlConfig[], convert: (control: ControlConfig) => ControlConfig): ControlConfig[] {
  return controls.map((control) => convert(mapChildren(control, (children) => transform(children, convert))))
}

function name(control: ControlConfig): string {
  return control.id ?? control.type
}

// Throws when a control (at any depth) has no known `type`, or an accordion / steps holds
// something other than its item / step nodes. FormBuilder would throw the same errors later.
export function checkControls(controls: ControlConfig[]): void {
  for (const control of controls) {
    if (!Object.keys(CONTROL_TYPES).includes(String(control.type))) {
      throw new Error(`Unsupported control type: ${String(control.type)}`)
    }
    const node = control.type === 'accordion' ? 'accordion_item' : control.type === 'steps' ? 'step' : null
    for (const child of node === null ? [] : (control as { controls: ControlConfig[] }).controls) {
      if (child.type !== node) throw new Error(`Control "${name(control)}" can only contain "${node}" nodes (got "${String(child.type)}")`)
    }
    mapChildren(control, (children) => {
      checkControls(children)
      return children
    })
  }
}

// ---------------------------------------------------------------- schema -> form + data

function bind(control: ControlConfig, out: FormData): ControlConfig {
  // Existing data wins over the schema's default.
  const add = (key: string, field: Field) => {
    if (out[key] === undefined) out[key] = field
  }
  const keyOf = (databinding: string | undefined, suffix = '') =>
    databinding ?? (control.id === undefined ? undefined : control.id + suffix)

  switch (control.type) {
    case 'textbox':
    case 'textarea': {
      const key = keyOf(control.databinding)
      if (key === undefined) return control
      add(key, { type: 'string', value: control.value ?? '' })
      return { ...without(control, 'value'), databinding: key }
    }
    case 'number':
    case 'rating':
    case 'date':
    case 'time':
    case 'datetime': {
      const key = keyOf(control.databinding)
      if (key === undefined) return control
      add(key, { type: 'number', value: control.value ?? null })
      return { ...without(control, 'value'), databinding: key }
    }
    case 'switch': {
      const key = keyOf(control.databinding)
      if (key === undefined) return control
      add(key, { type: 'number', value: control.value ?? 0 })
      return { ...without(control, 'value'), databinding: key }
    }
    case 'date_range': {
      const from = keyOf(control.databinding_from, '_from')
      const to = keyOf(control.databinding_to, '_to')
      if (from === undefined && to === undefined) return control
      if (from === undefined || to === undefined) {
        throw new Error(`Control "${name(control)}" must set both databinding_from and databinding_to, or neither`)
      }
      add(from, { type: 'number', value: control.value_from ?? null })
      add(to, { type: 'number', value: control.value_to ?? null })
      return { ...without(control, 'value_from', 'value_to'), databinding_from: from, databinding_to: to }
    }
    case 'dropdown':
    case 'checkbox_group':
    case 'option': {
      const key = keyOf(control.databinding)
      if (key === undefined) return control
      const options = control.options
      if (options === undefined) throw new Error(`Control "${name(control)}" needs options to be bound to "${key}"`)
      add(key, { type: 'number', is_array: 1, options, value: control.value ?? options.map(() => 0) })
      const bound = { ...without(control, 'value'), databinding: key }
      if (control.other === undefined) return bound
      const otherKey = control.other.databinding ?? `${key}_other`
      add(otherKey, { type: 'string', value: control.other.value ?? '' })
      return { ...bound, other: { ...without(control.other, 'value'), databinding: otherKey } }
    }
    case 'matrix':
      return {
        ...control,
        rows: control.rows.map((row, index) => {
          const key = keyOf(row.databinding, `_${index + 1}`)
          if (key === undefined) return row
          add(key, { type: 'number', is_array: 1, options: control.columns, value: row.value ?? control.columns.map(() => 0) })
          return { ...without(row, 'value'), databinding: key }
        }),
      }
    default:
      return control
  }
}

export function schemaToForm(schema: FormDocument, data: FormData = {}): { form: FormDocument, data: FormData } {
  checkControls(schema.controls)
  const out: FormData = { ...data }
  return { form: { ...schema, controls: transform(schema.controls, (control) => bind(control, out)) }, data: out }
}

// The data a schema describes: its default values added to the existing data (which wins).
export function schemaToData(schema: FormDocument, data: FormData = {}): FormData {
  return schemaToForm(schema, data).data
}

// ---------------------------------------------------------------- form + data -> schema

function read(control: ControlConfig, key: string, data: FormData, kind: 'string' | 'number' | 'choice'): Field {
  const field = data[key]
  if (!field) {
    throw new Error(`Control "${name(control)}" is bound to "${key}" but the data has no such field`)
  }
  const ok = kind === 'string' ? field.type === 'string'
    : kind === 'choice' ? field.type === 'number' && field.is_array === 1
      : field.type === 'number' && field.is_array !== 1
  if (!ok) {
    const what = kind === 'string' ? 'a string field' : kind === 'choice' ? 'a number array field' : 'a number field'
    throw new Error(`Data binding "${key}" must be ${what}`)
  }
  return field
}

function unbind(control: ControlConfig, data: FormData): ControlConfig {
  // A key that equals what binding would derive is dropped, so the schema stays short.
  const drop = (key: string, derived: string | undefined) => (key === derived ? ['databinding'] : [])
  switch (control.type) {
    case 'textbox':
    case 'textarea': {
      const key = control.databinding
      if (key === undefined) return control
      return { ...without(control, ...drop(key, control.id)), value: read(control, key, data, 'string').value as string }
    }
    case 'number':
    case 'rating':
    case 'date':
    case 'time':
    case 'datetime': {
      const key = control.databinding
      if (key === undefined) return control
      return { ...without(control, ...drop(key, control.id)), value: read(control, key, data, 'number').value as number | null }
    }
    case 'switch': {
      const key = control.databinding
      if (key === undefined) return control
      return { ...without(control, ...drop(key, control.id)), value: read(control, key, data, 'number').value as 0 | 1 }
    }
    case 'date_range': {
      const { databinding_from: from, databinding_to: to } = control
      if (from === undefined && to === undefined) return control
      if (from === undefined || to === undefined) {
        throw new Error(`Control "${name(control)}" must set both databinding_from and databinding_to, or neither`)
      }
      const id = control.id
      return {
        ...without(
          control,
          ...(id !== undefined && from === `${id}_from` ? ['databinding_from'] : []),
          ...(id !== undefined && to === `${id}_to` ? ['databinding_to'] : []),
        ),
        value_from: read(control, from, data, 'number').value as number | null,
        value_to: read(control, to, data, 'number').value as number | null,
      }
    }
    case 'dropdown':
    case 'checkbox_group':
    case 'option': {
      const key = control.databinding
      if (key === undefined) return control
      const field = read(control, key, data, 'choice')
      if (field.type !== 'number' || field.is_array !== 1) return control
      const plain = {
        ...without(control, ...drop(key, control.id)),
        options: field.options ?? control.options,
        value: field.value,
      }
      const other = control.other
      if (other?.databinding === undefined) return plain
      const text = read(control, other.databinding, data, 'string').value as string
      return {
        ...plain,
        other: { ...without(other, ...drop(other.databinding, `${key}_other`)), value: text },
      }
    }
    case 'matrix':
      return {
        ...control,
        rows: control.rows.map((row, index) => {
          if (row.databinding === undefined) return row
          const field = read(control, row.databinding, data, 'choice')
          const derived = control.id === undefined ? undefined : `${control.id}_${index + 1}`
          return { ...without(row, ...drop(row.databinding, derived)), value: field.value as number[] }
        }),
      }
    default:
      return control
  }
}

export function formToSchema(form: FormDocument, data: FormData): FormDocument {
  return { ...form, controls: transform(form.controls, (control) => unbind(control, data)) }
}

// ---------------------------------------------------------------- JSON text -> form + data

// Reads pasted / uploaded JSON, which is either a schema ({ "controls": [...] }) or a ready
// pair ({ "form": ..., "data": ... }, used as it is). Throws a readable error when the JSON is
// not valid, has an unknown control type, or a binding does not match the data.
export function parseFormJson(text: string): { form: FormDocument, data: FormData } {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (error) {
    throw new Error(`Invalid JSON: ${(error as Error).message}`, { cause: error })
  }
  const root = parsed as { form?: FormDocument, data?: FormData, controls?: unknown } | null
  if (typeof root !== 'object' || root === null) throw new Error('Expected a JSON object')

  let result: { form: FormDocument, data: FormData }
  if (root.form !== undefined) {
    if (typeof root.form !== 'object' || root.form === null || !Array.isArray(root.form.controls)) {
      throw new Error('"form" must be { "controls": [...] }')
    }
    checkControls(root.form.controls)
    result = { form: root.form, data: root.data ?? {} }
  } else if (Array.isArray(root.controls)) {
    result = schemaToForm(root as FormDocument)
  } else {
    throw new Error('Expected { "controls": [...] } or { "form": ..., "data": ... }')
  }
  // Reads every bound value and visible_if, so a mismatch fails here instead of while rendering.
  validateForm(result.form, result.data)
  return result
}
