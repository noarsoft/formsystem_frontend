import { useState } from 'react'
import FormBuilderEditor from '../builder/FormBuilderEditor'
import FormGraph from './FormGraph'
import {
  addForm, addRelation, createModule, formKey, formName, formKeys, keyProblem, loadModules, modulePayload,
  moveForm, relationId, removeForm, removeRelation, renameForm, renameModule, RELATION_TYPES, saveForm,
  saveModules, setRelationType,
} from './moduleModel'
import type { FormModule, RelationType } from './moduleModel'

type View = { kind: 'list' } | { kind: 'module', key: string } | { kind: 'form', module: string, form: string }

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function ModuleList({ modules, onOpen, onCreate, onDelete }: {
  modules: FormModule[]
  onOpen: (key: string) => void
  onCreate: (key: string, name: string) => void
  onDelete: (key: string) => void
}) {
  const [key, setKey] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const create = () => {
    const problem = keyProblem(key, modules.map((mod) => mod.key)) ?? (name.trim() === '' ? 'กรุณากรอกชื่อโมดูล' : null)
    if (problem) {
      setError(problem)
      return
    }
    onCreate(key, name.trim())
    setKey('')
    setName('')
    setError(null)
  }

  return (
    <div className="container-fluid py-3">
      <h1 className="h4">โมดูล</h1>
      <p className="text-body-secondary">
        โมดูลคือกลุ่มของฟอร์มที่เกี่ยวข้องกัน สร้างโมดูลก่อน แล้วสร้างฟอร์มในโมดูลและโยงความสัมพันธ์ระหว่างฟอร์ม
      </p>

      <div className="border rounded p-3 mb-4" style={{ maxWidth: 640 }}>
        <h2 className="h6">สร้างโมดูลใหม่</h2>
        <div className="row g-2">
          <div className="col-sm-5">
            <label htmlFor="module-key" className="form-label small mb-1">Key (ตั้งแล้วแก้ไม่ได้)</label>
            <input id="module-key" className="form-control" value={key} placeholder="เช่น hr_system" onChange={(event) => { setKey(event.target.value); setError(null) }} />
          </div>
          <div className="col-sm-7">
            <label htmlFor="module-name" className="form-label small mb-1">ชื่อโมดูล</label>
            <input id="module-name" className="form-control" value={name} placeholder="เช่น ระบบบุคลากร" onChange={(event) => { setName(event.target.value); setError(null) }} />
          </div>
        </div>
        {error && <div role="alert" className="text-danger small mt-2">{error}</div>}
        <button type="button" className="btn btn-primary mt-3" onClick={create}>สร้างโมดูล</button>
      </div>

      {modules.length === 0 ? (
        <p className="text-body-secondary">ยังไม่มีโมดูล</p>
      ) : (
        <table className="table table-sm align-middle" style={{ maxWidth: 800 }}>
          <thead><tr><th>Key</th><th>ชื่อ</th><th>ฟอร์ม</th><th aria-label="จัดการ" /></tr></thead>
          <tbody>
            {modules.map((mod) => (
              <tr key={mod.key}>
                <td><code>{mod.key}</code></td>
                <td>{mod.name}</td>
                <td>{mod.forms.length}</td>
                <td className="text-end">
                  <button type="button" className="btn btn-sm btn-primary me-2" onClick={() => onOpen(mod.key)}>เปิด</button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    aria-label={`ลบโมดูล ${mod.key}`}
                    onClick={() => confirm(`ลบโมดูล ${mod.name} และทุกฟอร์มข้างใน?`) && onDelete(mod.key)}
                  >
                    ลบ
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

function ModuleView({ mod, onChange, onBack, onOpenForm }: {
  mod: FormModule
  onChange: (mod: FormModule) => void
  onBack: () => void
  onOpenForm: (key: string) => void
}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [selectedRelation, setSelectedRelation] = useState<string | null>(null)
  const [newKey, setNewKey] = useState('')
  const [newName, setNewName] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const selected = mod.forms.find((item) => formKey(item) === selectedKey)
  const nodes = mod.forms.map((item) => ({ key: formKey(item), name: formName(item), x: item.x, y: item.y }))
  const labelFor = (key: string) => mod.forms.find((item) => formKey(item) === key)

  // Runs a change that may be rejected (e.g. a duplicate key) and shows why.
  const attempt = (change: () => FormModule) => {
    try {
      onChange(change())
      setMessage(null)
      return true
    } catch (error) {
      setMessage(errorText(error))
      return false
    }
  }

  const add = () => {
    const count = mod.forms.length
    const added = attempt(() => addForm(mod, newKey, newName.trim() || newKey, 40 + (count % 3) * 230, 40 + Math.floor(count / 3) * 120))
    if (added) {
      setSelectedKey(newKey)
      setNewKey('')
      setNewName('')
    }
  }

  const download = () => {
    const blob = new Blob([JSON.stringify(modulePayload(mod), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${mod.key}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="container-fluid py-3">
      <div className="d-flex align-items-center gap-3 mb-3 flex-wrap">
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onBack}>← โมดูลทั้งหมด</button>
        <code title="Key ของโมดูล แก้ไม่ได้">{mod.key}</code>
        <input
          className="form-control"
          style={{ maxWidth: 320 }}
          aria-label="ชื่อโมดูล"
          value={mod.name}
          onChange={(event) => onChange(renameModule(mod, event.target.value))}
        />
        <button type="button" className="btn btn-sm btn-outline-primary ms-auto" onClick={download}>Export JSON (schema + data)</button>
      </div>

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="border rounded p-2 mb-3">
            <div className="row g-2 align-items-end">
              <div className="col-sm-4">
                <label htmlFor="form-key" className="form-label small mb-1">Key ของฟอร์ม (ตั้งแล้วแก้ไม่ได้)</label>
                <input id="form-key" className="form-control form-control-sm" value={newKey} placeholder="เช่น employee" onChange={(event) => { setNewKey(event.target.value); setMessage(null) }} />
              </div>
              <div className="col-sm-5">
                <label htmlFor="form-name" className="form-label small mb-1">ชื่อฟอร์ม</label>
                <input id="form-name" className="form-control form-control-sm" value={newName} placeholder="เช่น ข้อมูลพนักงาน" onChange={(event) => setNewName(event.target.value)} />
              </div>
              <div className="col-sm-3">
                <button type="button" className="btn btn-sm btn-primary w-100" onClick={add}>เพิ่มฟอร์ม</button>
              </div>
            </div>
            {message && <div role="alert" className="text-danger small mt-2">{message}</div>}
          </div>

          <FormGraph
            nodes={nodes}
            relations={mod.relations}
            selectedKey={selectedKey}
            selectedRelation={selectedRelation}
            onSelect={(key) => { setSelectedKey(key); setSelectedRelation(null) }}
            onSelectRelation={setSelectedRelation}
            onMove={(key, x, y) => onChange(moveForm(mod, key, x, y))}
            onConnect={(from, to) => {
              if (attempt(() => addRelation(mod, from, to))) setSelectedRelation(relationId(from, to))
            }}
          />
          <p className="small text-body-secondary mt-2">
            ลากกล่องเพื่อย้าย · ลากจุด ● ของกล่องไปวางบนอีกกล่องเพื่อเชื่อมความสัมพันธ์ (ทิศทาง จาก → ไป)
          </p>
        </div>

        <div className="col-lg-4">
          <h2 className="h6">ฟอร์มที่เลือก</h2>
          {selected ? (
            <div className="border rounded p-3 mb-3">
              <label htmlFor="selected-form-name" className="form-label small mb-1">ชื่อฟอร์ม</label>
              <input
                id="selected-form-name"
                className="form-control mb-2"
                value={formName(selected)}
                onChange={(event) => attempt(() => renameForm(mod, formKey(selected), event.target.value))}
              />
              <div className="small mb-3">Key: <code>{formKey(selected)}</code> (แก้ไม่ได้)</div>
              <button type="button" className="btn btn-primary btn-sm me-2" onClick={() => onOpenForm(formKey(selected))}>
                แก้ไขฟอร์ม (Form Builder)
              </button>
              <button
                type="button"
                className="btn btn-outline-danger btn-sm"
                onClick={() => {
                  if (!confirm(`ลบฟอร์ม ${formName(selected)} และความสัมพันธ์ที่เกี่ยวข้อง?`)) return
                  onChange(removeForm(mod, formKey(selected)))
                  setSelectedKey(null)
                }}
              >
                ลบฟอร์ม
              </button>
            </div>
          ) : (
            <p className="text-body-secondary small">คลิกกล่องฟอร์มเพื่อเลือก</p>
          )}

          <h2 className="h6">ความสัมพันธ์ ({mod.relations.length})</h2>
          {mod.relations.length === 0 ? (
            <p className="text-body-secondary small">ยังไม่มี ลากจากจุด ● ของฟอร์มหนึ่งไปวางบนอีกฟอร์ม</p>
          ) : (
            <table className="table table-sm align-middle">
              <tbody>
                {mod.relations.map((relation) => (
                  <tr key={relation.id} className={relation.id === selectedRelation ? 'table-primary' : undefined}>
                    <td>
                      <code>{relation.from}</code> → <code>{relation.to}</code>
                      <div className="small text-body-secondary">
                        {labelFor(relation.from) ? formName(labelFor(relation.from)!) : ''} → {labelFor(relation.to) ? formName(labelFor(relation.to)!) : ''}
                      </div>
                    </td>
                    <td style={{ width: 110 }}>
                      <select
                        className="form-select form-select-sm"
                        aria-label={`ชนิดความสัมพันธ์ ${relation.from} ไป ${relation.to}`}
                        value={relation.type}
                        onChange={(event) => onChange(setRelationType(mod, relation.id, event.target.value as RelationType))}
                      >
                        {RELATION_TYPES.map((item) => <option key={item.type} value={item.type}>{item.label} {item.name}</option>)}
                      </select>
                    </td>
                    <td className="text-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        aria-label={`ลบความสัมพันธ์ ${relation.from} ไป ${relation.to}`}
                        onClick={() => onChange(removeRelation(mod, relation.id))}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <details className="mt-3">
            <summary>JSON ที่จะส่ง backend (schema + data)</summary>
            <pre className="mt-2" style={{ maxHeight: 320 }}>{JSON.stringify(modulePayload(mod), null, 2)}</pre>
          </details>
        </div>
      </div>
    </div>
  )
}

// Modules -> a module's forms and how they relate -> the Form Builder for one form.
// Modules are kept in localStorage until there is a backend to save them to.
export default function ModulePage() {
  const [modules, setModules] = useState<FormModule[]>(() => loadModules(localStorage))
  const [view, setView] = useState<View>({ kind: 'list' })

  const update = (next: FormModule[]) => {
    setModules(next)
    saveModules(localStorage, next)
  }
  const replace = (mod: FormModule) => update(modules.map((candidate) => (candidate.key === mod.key ? mod : candidate)))

  if (view.kind === 'list') {
    return (
      <ModuleList
        modules={modules}
        onOpen={(key) => setView({ kind: 'module', key })}
        onCreate={(key, name) => update([...modules, createModule(key, name)])}
        onDelete={(key) => update(modules.filter((mod) => mod.key !== key))}
      />
    )
  }

  const mod = modules.find((candidate) => candidate.key === (view.kind === 'module' ? view.key : view.module))
  if (!mod) return <ModuleList modules={modules} onOpen={(key) => setView({ kind: 'module', key })} onCreate={() => {}} onDelete={() => {}} />

  if (view.kind === 'module') {
    return (
      <ModuleView
        mod={mod}
        onChange={replace}
        onBack={() => setView({ kind: 'list' })}
        onOpenForm={(form) => setView({ kind: 'form', module: mod.key, form })}
      />
    )
  }

  const item = mod.forms.find((candidate) => formKey(candidate) === view.form)
  if (!item || !formKeys(mod).includes(view.form)) return null
  return (
    <FormBuilderEditor
      key={`${mod.key}/${view.form}`}
      initialForm={item.form}
      initialData={item.data}
      onSave={(form, data) => replace(saveForm(mod, view.form, form, data))}
      onBack={(form, data) => {
        replace(saveForm(mod, view.form, form, data))
        setView({ kind: 'module', key: mod.key })
      }}
    />
  )
}
