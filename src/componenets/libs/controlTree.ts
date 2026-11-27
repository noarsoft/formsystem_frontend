// Path-based helpers for the control tree. A path is the list of indexes through the nested
// `controls` arrays, e.g. [0, 2, 1] = the 2nd control of the 3rd control of the first control.
// Accordion items and steps pages are controls too, so every container works the same way.
// All functions return new objects; the inputs are never changed.
import type { ControlConfig, FormData, FormDocument } from './controlTypes'
import { visibleIfFields } from './visibility'

export const CONTAINER_TYPES = [
  'container', 'form', 'grid', 'flex', 'card', 'accordion', 'steps', 'accordion_item', 'step',
] as const

export type ContainerType = (typeof CONTAINER_TYPES)[number]

export function isContainerType(type: string): type is ContainerType {
  return (CONTAINER_TYPES as readonly string[]).includes(type)
}

// The controls a control holds (empty for controls that cannot hold any).
export function children(control: ControlConfig): ControlConfig[] {
  switch (control.type) {
    case 'container':
    case 'form':
    case 'grid':
    case 'flex':
    case 'accordion':
    case 'steps':
    case 'accordion_item':
    case 'step':
      return control.controls
    case 'card':
      return control.controls ?? []
    default:
      return []
  }
}

export function walk(controls: ControlConfig[], visit: (control: ControlConfig) => void) {
  for (const control of controls) {
    visit(control)
    walk(children(control), visit)
  }
}

// Data keys a control (and everything inside it) reads or writes.
export function bindingsOf(controls: ControlConfig[]): string[] {
  const keys: string[] = []
  walk(controls, (control) => {
    for (const key of ['databinding', 'databinding_from', 'databinding_to'] as const) {
      const value = (control as Partial<Record<typeof key, string>>)[key]
      if (value !== undefined) keys.push(value)
    }
    if ((control.type === 'dropdown' || control.type === 'checkbox_group' || control.type === 'option')
      && control.other?.databinding !== undefined) {
      keys.push(control.other.databinding)
    }
    if (control.type === 'matrix') {
      for (const row of control.rows) if (row.databinding !== undefined) keys.push(row.databinding)
    }
  })
  return keys
}

// type_1, type_2, … : the first id not used by a control or a data key.
export function uniqueId(form: FormDocument, data: FormData, type: string): string {
  const taken = new Set(Object.keys(data))
  walk(form.controls, (control) => {
    if (control.id !== undefined) taken.add(control.id)
  })
  for (let n = 1; ; n++) {
    const id = `${type}_${n}`
    // Also keep clear of keys derived from the id (date_range_1_from, matrix_1_1, …).
    if (![...taken].some((key) => key === id || key.startsWith(`${id}_`))) return id
  }
}

export function getAt(controls: ControlConfig[], path: number[]): ControlConfig | undefined {
  const [index, ...rest] = path
  const target = controls[index]
  if (target === undefined || rest.length === 0) return target
  return getAt(children(target), rest)
}

export function samePath(a: number[] | null, b: number[] | null): boolean {
  return a !== null && b !== null && a.length === b.length && a.every((index, i) => index === b[i])
}

// True when `path` is `ancestor` itself or lies inside it.
export function isInside(path: number[] | null, ancestor: number[]): boolean {
  return path !== null && path.length >= ancestor.length && ancestor.every((index, i) => index === path[i])
}

// Replaces the control at `path` with update(control).
export function updateAt(controls: ControlConfig[], path: number[], update: (control: ControlConfig) => ControlConfig): ControlConfig[] {
  const [index, ...rest] = path
  const target = controls[index]
  if (target === undefined) throw new Error(`No control at path ${path.join('.')}`)
  if (rest.length === 0) return controls.map((control, i) => (i === index ? update(target) : control))
  if (!isContainerType(target.type)) throw new Error(`Control at path ${path.join('.')} has no children`)
  const inner = updateAt(children(target), rest, update)
  return controls.map((control, i) => (i === index ? { ...target, controls: inner } as ControlConfig : control))
}

// Appends `control` to the controls of the container at `parentPath` ([] = the top level).
export function insertAt(controls: ControlConfig[], parentPath: number[], control: ControlConfig): ControlConfig[] {
  if (parentPath.length === 0) return [...controls, control]
  return updateAt(controls, parentPath, (parent) => {
    if (!isContainerType(parent.type)) throw new Error(`Control at path ${parentPath.join('.')} has no children`)
    return { ...parent, controls: [...children(parent), control] } as ControlConfig
  })
}

export function removeAt(controls: ControlConfig[], path: number[]): { controls: ControlConfig[], removed: ControlConfig } {
  const [i, ...rest] = path
  const target = controls[i]
  if (target === undefined) throw new Error(`No control at path ${path.join('.')}`)
  if (rest.length === 0) return { controls: controls.filter((_, j) => j !== i), removed: target }
  if (!isContainerType(target.type)) throw new Error(`Control at path ${path.join('.')} has no children`)
  const inner = removeAt(children(target), rest)
  return {
    controls: controls.map((c, j) => (j === i ? { ...target, controls: inner.controls } as ControlConfig : c)),
    removed: inner.removed,
  }
}

// The data without the keys that only `removed` bound to or read in visible_if: keys that a
// remaining control still binds to or reads are kept.
export function pruneData(remaining: ControlConfig[], removed: ControlConfig, data: FormData): FormData {
  const stillUsed = new Set(bindingsOf(remaining))
  walk(remaining, (control) => visibleIfFields(control).forEach((key) => stillUsed.add(key)))
  const candidates = new Set(bindingsOf([removed]))
  walk([removed], (control) => visibleIfFields(control).forEach((key) => candidates.add(key)))
  return Object.fromEntries(
    Object.entries(data).filter(([key]) => stillUsed.has(key) || !candidates.has(key)),
  ) as FormData
}

// Removes the control at `path` (with everything inside it) and the data keys only it used.
export function removeFromForm(form: FormDocument, data: FormData, path: number[]): { form: FormDocument, data: FormData } {
  const { controls, removed } = removeAt(form.controls, path)
  return { form: { ...form, controls }, data: pruneData(controls, removed, data) }
}
