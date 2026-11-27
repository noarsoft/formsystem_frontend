// A module groups forms and says how they relate. Everything here is plain data and pure
// functions (every function returns a new module); the Module page and, later, the backend
// share it. A form is { form, data } like everywhere else: `form.controls[0]` is its `form`
// control, whose `id` is the form's key (set once, never changed) and `name` its title.
import type { FormConfig, FormData, FormDocument } from '../componenets/libs/controlTypes'
import { formToSchema } from '../componenets/libs/schema'

export type RelationType = 'one_to_one' | 'one_to_many' | 'many_to_one' | 'many_to_many'

export const RELATION_TYPES: { type: RelationType, label: string, name: string }[] = [
  { type: 'one_to_one', label: '1:1', name: 'หนึ่งต่อหนึ่ง' },
  { type: 'one_to_many', label: '1:M', name: 'หนึ่งต่อหลาย' },
  { type: 'many_to_one', label: 'M:1', name: 'หลายต่อหนึ่ง' },
  // Many-to-many; the backend keeps it in a link (junction) table: 1 form -> many links <- 1 form.
  { type: 'many_to_many', label: '1M:M1', name: 'หลายต่อหลาย (ผ่านตารางเชื่อม)' },
]

export interface ModuleForm {
  form: FormDocument
  data: FormData
  // Position of the form's node on the module's graph.
  x: number
  y: number
}

// `from` and `to` are form keys; the relation reads from -> to (1:M = one `from` has many `to`).
export interface ModuleRelation {
  id: string
  from: string
  to: string
  type: RelationType
}

export interface FormModule {
  key: string
  name: string
  forms: ModuleForm[]
  relations: ModuleRelation[]
}

const KEY_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*$/

// null when the key can be used, else the reason it cannot.
export function keyProblem(key: string, taken: string[]): string | null {
  if (key.trim() === '') return 'กรุณากรอก Key'
  if (!KEY_PATTERN.test(key)) return 'Key ต้องขึ้นต้นด้วยตัวอักษรหรือ _ และประกอบด้วย a-z, A-Z, 0-9, _ เท่านั้น'
  if (taken.includes(key)) return 'Key นี้มีอยู่แล้ว กรุณาใช้ Key อื่น'
  return null
}

export function formRoot(item: ModuleForm): FormConfig {
  const root = item.form.controls[0]
  if (root?.type !== 'form') throw new Error('A module form must start with a "form" control')
  return root
}

export const formKey = (item: ModuleForm): string => formRoot(item).id ?? ''
export const formName = (item: ModuleForm): string => formRoot(item).name

export function formKeys(mod: FormModule): string[] {
  return mod.forms.map(formKey)
}

function find(mod: FormModule, key: string): ModuleForm {
  const item = mod.forms.find((candidate) => formKey(candidate) === key)
  if (!item) throw new Error(`No form "${key}" in module "${mod.key}"`)
  return item
}

function replace(mod: FormModule, key: string, update: (item: ModuleForm) => ModuleForm): FormModule {
  find(mod, key)
  return { ...mod, forms: mod.forms.map((item) => (formKey(item) === key ? update(item) : item)) }
}

export function createModule(key: string, name: string): FormModule {
  const problem = keyProblem(key, [])
  if (problem) throw new Error(problem)
  return { key, name, forms: [], relations: [] }
}

export function renameModule(mod: FormModule, name: string): FormModule {
  return { ...mod, name }
}

export function addForm(mod: FormModule, key: string, name: string, x = 40, y = 40): FormModule {
  const problem = keyProblem(key, formKeys(mod))
  if (problem) throw new Error(problem)
  const form: FormDocument = { controls: [{ type: 'form', id: key, name, controls: [] }] }
  return { ...mod, forms: [...mod.forms, { form, data: {}, x, y }] }
}

// Removes the form and every relation that touches it.
export function removeForm(mod: FormModule, key: string): FormModule {
  find(mod, key)
  return {
    ...mod,
    forms: mod.forms.filter((item) => formKey(item) !== key),
    relations: mod.relations.filter((relation) => relation.from !== key && relation.to !== key),
  }
}

export function renameForm(mod: FormModule, key: string, name: string): FormModule {
  return replace(mod, key, (item) => ({
    ...item,
    form: { ...item.form, controls: [{ ...formRoot(item), name }, ...item.form.controls.slice(1)] },
  }))
}

export function moveForm(mod: FormModule, key: string, x: number, y: number): FormModule {
  return replace(mod, key, (item) => ({ ...item, x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) }))
}

// Stores the edited form and data. The key of a form never changes, so a form whose root key
// differs is rejected.
export function saveForm(mod: FormModule, key: string, form: FormDocument, data: FormData): FormModule {
  const root = form.controls[0]
  if (root?.type !== 'form' || root.id !== key) throw new Error(`The form must keep its key "${key}"`)
  return replace(mod, key, (item) => ({ ...item, form, data }))
}

export function relationId(from: string, to: string): string {
  return `${from}->${to}`
}

export function addRelation(mod: FormModule, from: string, to: string, type: RelationType = 'one_to_many'): FormModule {
  find(mod, from)
  find(mod, to)
  if (from === to) throw new Error('A form cannot be related to itself')
  const id = relationId(from, to)
  if (mod.relations.some((relation) => relation.id === id)) throw new Error(`"${from}" is already related to "${to}"`)
  return { ...mod, relations: [...mod.relations, { id, from, to, type }] }
}

export function setRelationType(mod: FormModule, id: string, type: RelationType): FormModule {
  if (!mod.relations.some((relation) => relation.id === id)) throw new Error(`No relation "${id}"`)
  return { ...mod, relations: mod.relations.map((relation) => (relation.id === id ? { ...relation, type } : relation)) }
}

export function removeRelation(mod: FormModule, id: string): FormModule {
  return { ...mod, relations: mod.relations.filter((relation) => relation.id !== id) }
}

// What the backend receives: per form its JSON schema (id + value defaults, see schema.ts)
// and its data, plus how the forms relate.
export function modulePayload(mod: FormModule) {
  return {
    key: mod.key,
    name: mod.name,
    forms: mod.forms.map((item) => ({
      key: formKey(item),
      name: formName(item),
      schema: formToSchema(item.form, item.data),
      data: item.data,
      position: { x: item.x, y: item.y },
    })),
    relations: mod.relations.map(({ from, to, type }) => ({ from, to, type })),
  }
}

const STORAGE_KEY = 'formsystem.modules'

// Modules saved by saveModules; anything unreadable is ignored.
export function loadModules(storage: Pick<Storage, 'getItem'>): FormModule[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter((mod): mod is FormModule => (
      typeof mod?.key === 'string' && typeof mod.name === 'string' && Array.isArray(mod.forms) && Array.isArray(mod.relations)
      && mod.forms.every((item: ModuleForm) => item?.form?.controls?.[0]?.type === 'form')
    ))
  } catch {
    return []
  }
}

export function saveModules(storage: Pick<Storage, 'setItem'>, modules: FormModule[]): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(modules))
}
