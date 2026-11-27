import { useState } from 'react'
import type { FormData, FormDocument } from '../componenets/libs/controlTypes'
import { formToSchema, parseFormJson } from '../componenets/libs/schema'

type View = 'schema' | 'form' | 'data'

const VIEWS: { key: View, name: string, hint: string }[] = [
  { key: 'schema', name: 'Schema', hint: 'control + ค่าเริ่มต้น (value) ไม่มี databinding: ใช้สร้างฟอร์มและ data ใหม่ได้' },
  { key: 'form', name: 'Form', hint: 'controls ที่ผูก databinding แล้ว' },
  { key: 'data', name: 'Data', hint: 'ค่าที่ผู้ใช้กรอก' },
]

interface SchemaPanelProps {
  form: FormDocument
  data: FormData
  // Receives the form + data read from the pasted JSON. Throw to reject it: the message is shown.
  onLoad: (form: FormDocument, data: FormData) => void
}

// The schema -> form + data flow made visible: the same form seen as schema / form / data, and a
// box to load a schema ({ "controls": [...] }) or a { "form", "data" } pair back into the page.
export default function SchemaPanel({ form, data, onLoad }: SchemaPanelProps) {
  const [view, setView] = useState<View>('schema')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  let shown: string
  try {
    shown = JSON.stringify(view === 'schema' ? formToSchema(form, data) : view === 'form' ? form : data, null, 2)
  } catch (failure) {
    shown = `// ${(failure as Error).message}`
  }

  const load = () => {
    try {
      const next = parseFormJson(text)
      onLoad(next.form, next.data)
      setError(null)
      setText('')
    } catch (failure) {
      setError((failure as Error).message)
    }
  }

  return (
    <section className="mt-4" aria-labelledby="schema-panel-title">
      <h2 id="schema-panel-title" className="h4">JSON</h2>
      <ul className="nav nav-pills mb-2">
        {VIEWS.map((item) => (
          <li key={item.key} className="nav-item">
            <button
              type="button"
              className={`nav-link${view === item.key ? ' active' : ''}`}
              aria-current={view === item.key ? 'true' : undefined}
              onClick={() => setView(item.key)}
            >
              {item.name}
            </button>
          </li>
        ))}
      </ul>
      <p className="small text-body-secondary mb-2">{VIEWS.find((item) => item.key === view)?.hint}</p>
      <pre aria-label={view} style={{ maxHeight: 360 }}>{shown}</pre>

      <details className="mt-3">
        <summary>โหลดจาก JSON</summary>
        <p className="small text-body-secondary mt-2">
          วาง schema (<code>{'{ "controls": [...] }'}</code> ใส่แค่ <code>id</code> และ <code>value</code> ของแต่ละช่อง)
          หรือ <code>{'{ "form": ..., "data": ... }'}</code> แล้วกดโหลด จะแทนที่ฟอร์มและ data ปัจจุบัน
        </p>
        <textarea
          className="form-control font-monospace"
          rows={8}
          aria-label="JSON ที่จะโหลด"
          value={text}
          onChange={(event) => {
            setText(event.currentTarget.value)
            setError(null)
          }}
        />
        <button type="button" className="btn btn-outline-primary mt-2" disabled={text.trim() === ''} onClick={load}>
          โหลด
        </button>
        {error && <div role="alert" className="alert alert-danger mt-2 mb-0">{error}</div>}
      </details>
    </section>
  )
}
