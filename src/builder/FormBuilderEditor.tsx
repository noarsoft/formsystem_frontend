import { useState } from 'react'
import { children, getAt, samePath, updateAt } from '../componenets/libs/controlTree'
import type { FormDocument, FormData } from '../componenets/libs/controlTypes'
import FormBuilder from '../componenets/libs/Formbuilder'
import SchemaPanel from '../demo/SchemaPanel'
import ControlPalette from './components/ControlPalette'
import DesignCanvas from './components/DesignCanvas'
import PropertyPanel from './components/PropertyPanel'
import type { GridContext } from './components/PropertyPanel'
import TreePanel from './components/TreePanel'
import './builder.css'

interface FormBuilderEditorProps {
  initialForm?: FormDocument
  initialData?: FormData
  onSave?: (form: FormDocument, data: FormData) => void
  // Shows a back button; it receives the current form and data so nothing is lost.
  onBack?: (form: FormDocument, data: FormData) => void
}

export default function FormBuilderEditor({
  initialForm,
  initialData,
  onSave,
  onBack,
}: FormBuilderEditorProps) {
  const [form, setForm] = useState<FormDocument>(initialForm || {
    controls: [{ type: 'form', id: 'form', name: 'ฟอร์มใหม่', controls: [] }],
  })

  const [data, setData] = useState<FormData>(initialData || {})
  // The selected control, as indexes through the nested `controls` (see controlTree.ts).
  const [selectedPath, setSelectedPath] = useState<number[] | null>(null)
  const [mode, setMode] = useState<'design' | 'preview' | 'json'>('design')
  const [side, setSide] = useState<'controls' | 'tree'>('controls')

  const root = form.controls[0]
  const rootKey = root?.type === 'form' ? root.id : undefined

  const selected = selectedPath ? getAt(form.controls, selectedPath) : undefined

  // When the selected control sits in a grid, its position is editable and checked against the grid.
  let gridContext: GridContext | undefined
  if (selectedPath && selectedPath.length > 1) {
    const parent = getAt(form.controls, selectedPath.slice(0, -1))
    if (parent?.type === 'grid') {
      gridContext = {
        columns: parent.columns,
        rows: parent.rows,
        others: children(parent).filter((_, index) => index !== selectedPath[selectedPath.length - 1]),
      }
    }
  }

  const handleSave = () => {
    if (onSave) {
      onSave(form, data)
    }
    alert('บันทึกฟอร์มสำเร็จ!')
  }

  const handleExportJSON = () => {
    const json = JSON.stringify({ form, data }, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'form-export.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="form-builder-editor">
      {/* Header */}
      <div className="builder-header">
        <div className="d-flex align-items-center gap-3">
          {onBack && (
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onBack(form, data)}>
              ← กลับไปโมดูล
            </button>
          )}
          <h1 className="h4 mb-0">
            Form Builder
            {root?.type === 'form' && (
              <span className="fs-6 text-body-secondary ms-2">
                {root.name} <code>{root.id}</code>
              </span>
            )}
          </h1>
        </div>
        <div className="builder-actions">
          <div className="btn-group" role="group">
            <button
              type="button"
              className={`btn btn-sm ${mode === 'design' ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => setMode('design')}
            >
              <span className="me-1">✏️</span> ออกแบบ
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'preview' ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => setMode('preview')}
            >
              <span className="me-1">👁️</span> ดูตัวอย่าง
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'json' ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => setMode('json')}
            >
              <span className="me-1">{'{ }'}</span> JSON
            </button>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-success"
            onClick={handleSave}
          >
            <span className="me-1">💾</span> บันทึก
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={handleExportJSON}
          >
            <span className="me-1">📥</span> Export JSON
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="builder-content">
        {mode === 'design' ? (
          <>
            {/* Left Sidebar - Control Palette */}
            <aside className="builder-sidebar">
              <div className="btn-group btn-group-sm w-100 mb-3" role="group" aria-label="แผงด้านซ้าย">
                <button
                  type="button"
                  className={`btn ${side === 'controls' ? 'btn-secondary' : 'btn-outline-secondary'}`}
                  onClick={() => setSide('controls')}
                >
                  Controls
                </button>
                <button
                  type="button"
                  className={`btn ${side === 'tree' ? 'btn-secondary' : 'btn-outline-secondary'}`}
                  onClick={() => setSide('tree')}
                >
                  โครงสร้าง (Tree)
                </button>
              </div>
              {side === 'controls' ? (
                <ControlPalette />
              ) : (
                <TreePanel controls={form.controls} selectedPath={selectedPath} onSelect={setSelectedPath} />
              )}
            </aside>

            {/* Center - Canvas */}
            <main className="builder-canvas">
              <DesignCanvas
                form={form}
                data={data}
                selectedPath={selectedPath}
                onSelect={(path) => {
                  if (!samePath(path, selectedPath)) setSelectedPath(path)
                }}
                onFormChange={setForm}
                onDataChange={setData}
              />
            </main>

            {/* Right Sidebar - Properties */}
            <aside className="builder-properties">
              <PropertyPanel
                key={selectedPath ? selectedPath.join('.') : 'none'}
                control={selected ?? null}
                data={data}
                gridContext={gridContext}
                onControlChange={(updated, nextData) => {
                  if (!selectedPath) return
                  setForm({ ...form, controls: updateAt(form.controls, selectedPath, () => updated) })
                  if (nextData) setData(nextData)
                }}
                onClose={() => setSelectedPath(null)}
              />
            </aside>
          </>
        ) : mode === 'preview' ? (
          /* Preview Mode */
          <div className="builder-preview">
            <div className="preview-container">
              <FormBuilder
                form={form}
                onChange={setForm}
                data={data}
                onDataChange={setData}
              />
            </div>
            <div className="preview-data">
              <h3 className="h5">ข้อมูลที่กรอก (Data)</h3>
              <pre>{JSON.stringify(data, null, 2)}</pre>
            </div>
          </div>
        ) : (
          /* JSON Mode: the schema / form / data views, and loading a schema into the builder */
          <div className="builder-preview">
            <div className="preview-container">
              <SchemaPanel
                form={form}
                data={data}
                onLoad={(nextForm, nextData) => {
                  const nextRoot = nextForm.controls[0]
                  if (nextRoot?.type !== 'form' || nextRoot.id !== rootKey) {
                    throw new Error(`control ตัวแรกต้องเป็น form ที่มี id "${rootKey}" (key ของฟอร์มเปลี่ยนไม่ได้)`)
                  }
                  setForm(nextForm)
                  setData(nextData)
                  setSelectedPath(null)
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
