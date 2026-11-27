import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, DragEvent, ReactNode } from 'react'
import {
  children, getAt, insertAt, isContainerType, isInside, removeFromForm, samePath, uniqueId, walk,
} from '../../componenets/libs/controlTree'
import type { ControlConfig, FormData, FormDocument, GridConfig } from '../../componenets/libs/controlTypes'
import { freeGridCells } from '../../componenets/libs/gridLayout'
import type { Cell } from '../../componenets/libs/gridLayout'
import { isNewControlType, needsKey, newSchemaControl } from '../../componenets/libs/newControl'
import type { NewControlType } from '../../componenets/libs/newControl'
import { schemaToData, schemaToForm } from '../../componenets/libs/schema'
import KeyInputModal from './KeyInputModal'

interface DesignCanvasProps {
  form: FormDocument
  data: FormData
  // The selected control: indexes through the nested `controls` from the top of the form.
  selectedPath: number[] | null
  onSelect: (path: number[] | null) => void
  onFormChange: (form: FormDocument) => void
  onDataChange: (data: FormData) => void
}

interface Pending {
  type: NewControlType
  parentPath: number[]
  cell?: Cell
}

const DEFAULT_OPTIONS = ['ตัวเลือก 1', 'ตัวเลือก 2', 'ตัวเลือก 3']
const DEFAULT_ROWS = ['คำถาม 1', 'คำถาม 2']

const nameOf = (control: ControlConfig): string => {
  const bag = control as unknown as Record<string, unknown>
  for (const field of ['name', 'label', 'text', 'title', 'header']) {
    if (typeof bag[field] === 'string' && bag[field] !== '') return bag[field] as string
  }
  return control.id ?? ''
}

// Design surface: every container shows its controls and accepts drops of new controls, so
// containers, grids, cards, accordions and steps can be nested to any depth.
export default function DesignCanvas({
  form, data, selectedPath, onSelect, onFormChange, onDataChange,
}: DesignCanvasProps) {
  const [over, setOver] = useState<string | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const canvas = useRef<HTMLDivElement>(null)

  // A control picked in the tree panel is brought into view on the canvas.
  const selectedKey = selectedPath?.join('.')
  useEffect(() => {
    if (selectedKey === undefined) return
    canvas.current?.querySelector(`[data-path="${selectedKey}"]`)?.scrollIntoView?.({ block: 'nearest' })
  }, [selectedKey])

  const usedNames = () => {
    const names = new Set(Object.keys(data))
    walk(form.controls, (control) => {
      if (control.id !== undefined) names.add(control.id)
    })
    return names
  }

  const create = (type: NewControlType, parentPath: number[], cell?: Cell, key?: string, label?: string) => {
    const id = key ?? uniqueId(form, data, type)
    // Same flow as the Demo editor: a schema control is bound and its data fields created.
    const schema = newSchemaControl({ type, id, label, options: DEFAULT_OPTIONS, rows: DEFAULT_ROWS, cell })
    const fields = Object.keys(schemaToData({ controls: [schema] }))
    const taken = usedNames()
    // A chosen key must be free as a data key, a control id and in every key derived from it.
    const clash = (key === undefined ? fields : [id, ...fields]).find((name) => taken.has(name))
    if (clash) {
      alert(`Key "${clash}" มีอยู่แล้ว กรุณาใช้ Key อื่น`)
      return
    }
    const bound = schemaToForm({ controls: [schema] }, data)
    const parent = parentPath.length > 0 ? getAt(form.controls, parentPath) : undefined
    const count = parent === undefined ? form.controls.length : children(parent).length
    onFormChange({ ...form, controls: insertAt(form.controls, parentPath, bound.form.controls[0]) })
    onDataChange(bound.data)
    onSelect([...parentPath, count])
  }

  const addItem = (path: number[], itemType: 'accordion_item' | 'step') => {
    const parent = getAt(form.controls, path)
    if (!parent) return
    const count = children(parent).length
    const item: ControlConfig = itemType === 'step'
      ? { type: 'step', title: `ขั้นที่ ${count + 1}`, controls: [] }
      : { type: 'accordion_item', title: `แผง ${count + 1}`, controls: [] }
    onFormChange({ ...form, controls: insertAt(form.controls, path, item) })
    onSelect([...path, count])
  }

  const remove = (path: number[]) => {
    const target = getAt(form.controls, path)
    if (!target || !confirm(`ต้องการลบ ${target.type} ${nameOf(target)} (รวมทุกอย่างข้างใน) หรือไม่?`)) return
    const result = removeFromForm(form, data, path)
    onFormChange(result.form)
    onDataChange(result.data)
    const last = path.length - 1
    if (isInside(selectedPath, path)) {
      onSelect(null)
    } else if (selectedPath && selectedPath.length > last && isInside(selectedPath, path.slice(0, last)) && selectedPath[last] > path[last]) {
      // A later sibling moved up one place.
      onSelect(selectedPath.map((index, i) => (i === last ? index - 1 : index)))
    }
  }

  const dragOver = (event: DragEvent, zone: string) => {
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'copy'
    setOver(zone)
  }

  const drop = (event: DragEvent, parentPath: number[], cell?: Cell) => {
    event.preventDefault()
    event.stopPropagation()
    setOver(null)
    const type = event.dataTransfer.getData('controlType')
    if (!isNewControlType(type)) return
    if (needsKey(type)) setPending({ type, parentPath, cell })
    else create(type, parentPath, cell)
  }

  const dropZone = (zone: string, parentPath: number[], text: string, cell?: Cell, style?: CSSProperties) => (
    <div
      key={zone}
      className={`dc-drop${over === zone ? ' drag-over' : ''}`}
      style={style}
      onDragOver={(event) => dragOver(event, zone)}
      onDragLeave={() => setOver(null)}
      onDrop={(event) => drop(event, parentPath, cell)}
    >
      {text}
    </div>
  )

  const renderGrid = (grid: GridConfig, path: number[]): ReactNode => {
    const kids = grid.controls
    const rows = Math.max(grid.rows ?? 1, ...kids.map((kid) => (kid.rowno ?? 0) + (kid.rowspan ?? 1)))
    const placed = kids.flatMap((kid, index) => (kid.colno !== undefined && kid.rowno !== undefined ? [{ kid, index }] : []))
    const loose = kids.flatMap((kid, index) => (kid.colno === undefined || kid.rowno === undefined ? [{ kid, index }] : []))
    const free = freeGridCells(kids, grid.columns, rows)
    return (
      <>
        <div className="dc-grid" style={{ gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))` }}>
          {placed.map(({ kid, index }) => (
            <div
              key={index}
              style={{
                gridColumn: `${(kid.colno ?? 0) + 1} / span ${kid.colspan ?? 1}`,
                gridRow: `${(kid.rowno ?? 0) + 1} / span ${kid.rowspan ?? 1}`,
                minWidth: 0,
              }}
            >
              {renderNode(kid, [...path, index])}
            </div>
          ))}
          {free.map((cell) => dropZone(
            `${path.join('.')}@${cell.colno},${cell.rowno}`,
            path,
            `R${cell.rowno + 1}C${cell.colno + 1}`,
            cell,
            { gridColumn: cell.colno + 1, gridRow: cell.rowno + 1 },
          ))}
        </div>
        {loose.length > 0 && (
          <div className="dc-list mt-2">
            <span className="dc-hint">ไม่ได้กำหนดตำแหน่ง (วางอัตโนมัติ)</span>
            {loose.map(({ kid, index }) => renderNode(kid, [...path, index]))}
          </div>
        )}
      </>
    )
  }

  const renderBody = (control: ControlConfig, path: number[]): ReactNode => {
    if (control.type === 'grid') return renderGrid(control, path)
    const kids = children(control)
    const nodes = kids.map((kid, index) => renderNode(kid, [...path, index]))
    if (control.type === 'accordion' || control.type === 'steps') {
      const itemType = control.type === 'steps' ? 'step' : 'accordion_item'
      return (
        <>
          <div className="dc-list">{nodes}</div>
          <button type="button" className="btn btn-sm btn-outline-primary mt-2" onClick={() => addItem(path, itemType)}>
            {control.type === 'steps' ? '+ เพิ่มขั้น' : '+ เพิ่มแผง'}
          </button>
        </>
      )
    }
    const horizontal = control.type === 'flex' && control.is_horizontal === 1
    return (
      <>
        <div className={`dc-list${horizontal ? ' is-row' : ''}`}>{nodes}</div>
        {dropZone(`${path.join('.')}@end`, path, 'วาง control ที่นี่')}
      </>
    )
  }

  function renderNode(control: ControlConfig, path: number[]): ReactNode {
    const selected = samePath(selectedPath, path)
    const container = isContainerType(control.type)
    const info = control as unknown as Record<string, unknown>
    return (
      <div
        key={path.join('.')}
        data-path={path.join('.')}
        className={`dc-node${container ? ' is-container' : ''}${selected ? ' selected' : ''}`}
        onClick={(event) => {
          event.stopPropagation()
          onSelect(path)
        }}
      >
        <div className="dc-node-head">
          <strong>{control.type}</strong>
          <span className="dc-node-name" title={nameOf(control)}>{nameOf(control)}</span>
          {control.type !== 'form' && (
            <button
              type="button"
              className="dc-node-delete"
              aria-label={`ลบ ${control.type} ${nameOf(control)}`}
              onClick={(event) => {
                event.stopPropagation()
                remove(path)
              }}
            >
              🗑️
            </button>
          )}
        </div>
        {container ? renderBody(control, path) : (
          <div className="dc-hint">
            {typeof info.databinding === 'string' && <div>Key: {info.databinding}</div>}
            {control.type === 'matrix' && <div>{control.rows.length} คำถาม × {control.columns.length} คำตอบ</div>}
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <div ref={canvas} className="design-canvas" onClick={() => onSelect(null)}>
        <h2 className="dc-title">พื้นที่ออกแบบฟอร์ม</h2>
        <div className="dc-list">{form.controls.map((control, index) => renderNode(control, [index]))}</div>
        {form.controls[0]?.type !== 'form' && dropZone('root', [], form.controls.length === 0 ? 'ลาก control มาวางที่นี่' : 'วางที่ระดับบนสุดของฟอร์ม')}
      </div>

      {pending && (
        <KeyInputModal
          controlType={pending.type}
          onSubmit={(key, label) => {
            create(pending.type, pending.parentPath, pending.cell, key, label)
            setPending(null)
          }}
          onCancel={() => setPending(null)}
          existingKeys={[...usedNames()]}
        />
      )}
    </>
  )
}
