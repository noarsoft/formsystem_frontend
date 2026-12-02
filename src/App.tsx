import { useEffect, useLayoutEffect, useState } from 'react'
import FormBuilder from './componenets/libs/Formbuilder'
import type { FormData, FormDocument } from './componenets/libs/controlTypes'
import { validateForm } from './componenets/libs/validation'
import controlsJson from './assets/controls.json'
import dataJson from './assets/data.json'
import ControlDocument from './form/document'
import DemoEditor from './demo/DemoEditor'
import SchemaPanel from './demo/SchemaPanel'
import ModulePage from './module/ModulePage'
import Switch from './componenets/control/switch/Switch'
import './App.css'

const initialForm = controlsJson as FormDocument
const initialData = dataJson as FormData
const THEME_PREFERENCE_KEY = 'formsystem.theme'
type ThemePreference = 'system' | 'light' | 'dark'

function storedThemePreference(): ThemePreference {
  const saved = localStorage.getItem(THEME_PREFERENCE_KEY)
  return saved === 'light' || saved === 'dark' ? saved : 'system'
}

function App() {
  const [form, setForm] = useState(initialForm)
  const [data, setData] = useState(initialData)
  const [page, setPage] = useState<'demo' | 'builder' | 'document'>('demo')
  const [themePreference, setThemePreference] = useState(storedThemePreference)
  const [systemPrefersDark, setSystemPrefersDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  // Set by the submit button: from then on every validation error is shown.
  const [submitted, setSubmitted] = useState(false)
  // View the whole form read-only (like staff reviewing a submitted form).
  const [readonly, setReadonly] = useState(false)
  const errors = validateForm(form, data)
  const isDark = themePreference === 'system' ? systemPrefersDark : themePreference === 'dark'

  useLayoutEffect(() => {
    if (themePreference === 'system') {
      document.documentElement.removeAttribute('data-theme')
      localStorage.removeItem(THEME_PREFERENCE_KEY)
      return
    }

    document.documentElement.dataset.theme = themePreference
    localStorage.setItem(THEME_PREFERENCE_KEY, themePreference)
  }, [themePreference])

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const updateSystemTheme = (event: MediaQueryListEvent) => setSystemPrefersDark(event.matches)
    mediaQuery.addEventListener('change', updateSystemTheme)
    return () => mediaQuery.removeEventListener('change', updateSystemTheme)
  }, [])

  return (
    <main>
      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <button type="button" className={`nav-link${page === 'demo' ? ' active' : ''}`} onClick={() => setPage('demo')}>
            Demo
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link${page === 'builder' ? ' active' : ''}`} onClick={() => setPage('builder')}>
            Module / Form Builder
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link${page === 'document' ? ' active' : ''}`} onClick={() => setPage('document')}>
            Document
          </button>
        </li>
        <li className="nav-item ms-auto theme-toggle-item">
          <button
            type="button"
            className="theme-toggle"
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
            aria-pressed={isDark}
            onClick={() => setThemePreference(isDark ? 'light' : 'dark')}
          >
            <span aria-hidden="true">{isDark ? '☀️' : '🌙'}</span>
            <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
          </button>
        </li>
      </ul>

      {page === 'demo' ? (
        <>
          <Switch
            id="demo_readonly"
            text="ดูแบบอ่านอย่างเดียว (readonly ทั้งฟอร์ม)"
            value={readonly ? 1 : 0}
            style={{ margin: '0 0 1rem' }}
            onChange={(value) => setReadonly(value === 1)}
          />
          <FormBuilder
            form={form}
            onChange={setForm}
            data={data}
            onDataChange={setData}
            showErrors={submitted}
            readonly={readonly}
          />
          <button type="button" className="btn btn-primary mt-3" onClick={() => setSubmitted(true)}>
            ส่งข้อมูล
          </button>
          {submitted && (
            <div role="status" className={`alert mt-3 ${errors.length ? 'alert-danger' : 'alert-success'}`}>
              {errors.length ? `กรอกข้อมูลไม่ครบ ${errors.length} ช่อง` : 'ข้อมูลครบถ้วน พร้อมส่ง'}
            </div>
          )}
          <DemoEditor
            form={form}
            data={data}
            onChange={(nextForm, nextData) => {
              setForm(nextForm)
              setData(nextData)
            }}
          />
          <SchemaPanel
            form={form}
            data={data}
            onLoad={(nextForm, nextData) => {
              setForm(nextForm)
              setData(nextData)
              setSubmitted(false)
            }}
          />
        </>
      ) : page === 'builder' ? (
        <ModulePage />
      ) : (
        <ControlDocument />
      )}
    </main>
  )
}

export default App
