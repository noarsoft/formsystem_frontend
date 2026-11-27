import { useState } from 'react'
import type { ReactNode } from 'react'
import { children, isContainerType, samePath } from '../../componenets/libs/controlTree'
import type { ControlConfig } from '../../componenets/libs/controlTypes'

interface TreePanelProps {
  controls: ControlConfig[]
  selectedPath: number[] | null
  onSelect: (path: number[]) => void
}

const nameOf = (control: ControlConfig): string => {
  const bag = control as unknown as Record<string, unknown>
  for (const field of ['name', 'label', 'text', 'title', 'header']) {
    if (typeof bag[field] === 'string' && bag[field] !== '') return bag[field] as string
  }
  return control.id ?? ''
}

// The form as a branching tree, so a control hidden inside layers of containers can still be
// found and selected. Clicking a row selects the control (same selection as the canvas).
export default function TreePanel({ controls, selectedPath, onSelect }: TreePanelProps) {
  // Paths of the branches folded shut.
  const [folded, setFolded] = useState<Set<string>>(new Set())

  const toggle = (key: string) => {
    const next = new Set(folded)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setFolded(next)
  }

  const branch = (list: ControlConfig[], parent: number[]): ReactNode => (
    <ul className="tree-list">
      {list.map((control, index) => {
        const path = [...parent, index]
        const key = path.join('.')
        const kids = children(control)
        const container = isContainerType(control.type)
        const shut = folded.has(key)
        return (
          <li key={key} className="tree-item">
            <div className={`tree-row${samePath(selectedPath, path) ? ' selected' : ''}`}>
              {container && kids.length > 0 ? (
                <button
                  type="button"
                  className="tree-toggle"
                  aria-label={`${shut ? 'ขยาย' : 'ย่อ'} ${control.type} ${nameOf(control)}`}
                  aria-expanded={!shut}
                  onClick={() => toggle(key)}
                >
                  {shut ? '▸' : '▾'}
                </button>
              ) : <span className="tree-toggle" />}
              <button type="button" className="tree-label" onClick={() => onSelect(path)}>
                <span className="tree-type">{control.type}</span>
                <span className="tree-name">{nameOf(control)}</span>
              </button>
            </div>
            {container && kids.length > 0 && !shut && branch(kids, path)}
          </li>
        )
      })}
    </ul>
  )

  return (
    <nav className="tree-panel" aria-label="โครงสร้างฟอร์ม">
      {controls.length === 0 ? <p className="dc-hint">ยังไม่มี control</p> : branch(controls, [])}
    </nav>
  )
}
