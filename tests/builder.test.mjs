import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let server
let tree
let newControl
let schema
let layout
let FormBuilder
let PropertyPanel
let DesignCanvas
let ControlPalette
let TreePanel
let FormGraph
let moduleModel

before(async () => {
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  TreePanel = (await server.ssrLoadModule('/src/builder/components/TreePanel.tsx')).default
  FormGraph = (await server.ssrLoadModule('/src/module/FormGraph.tsx')).default
  moduleModel = await server.ssrLoadModule('/src/module/moduleModel.ts')
  tree = await server.ssrLoadModule('/src/componenets/libs/controlTree.ts')
  newControl = await server.ssrLoadModule('/src/componenets/libs/newControl.ts')
  schema = await server.ssrLoadModule('/src/componenets/libs/schema.ts')
  layout = await server.ssrLoadModule('/src/componenets/libs/gridLayout.ts')
  FormBuilder = (await server.ssrLoadModule('/src/componenets/libs/Formbuilder.tsx')).default
  PropertyPanel = (await server.ssrLoadModule('/src/builder/components/PropertyPanel.tsx')).default
  DesignCanvas = (await server.ssrLoadModule('/src/builder/components/DesignCanvas.tsx')).default
  ControlPalette = (await server.ssrLoadModule('/src/builder/components/ControlPalette.tsx')).default
})

after(async () => {
  if (server) await server.close()
})

const ALL_TYPES = [
  'textbox', 'textarea', 'number', 'rating', 'date', 'date_range', 'time', 'datetime',
  'dropdown', 'checkbox_group', 'option', 'matrix', 'switch', 'label', 'button', 'badge',
  'container', 'grid', 'flex', 'card', 'accordion', 'steps',
]

// Builds a form the way the Form Builder does: every control is created with
// newSchemaControl, bound by schemaToForm and inserted into its parent by path.
function build(steps) {
  let form = { controls: [] }
  let data = {}
  for (const { type, parent = [], cell } of steps) {
    const id = tree.uniqueId(form, data, type)
    const made = newControl.newSchemaControl({
      type, id, label: 'L', options: ['a', 'b'], rows: ['r1'], cell,
    })
    const bound = schema.schemaToForm({ controls: [made] }, data)
    form = { ...form, controls: tree.insertAt(form.controls, parent, bound.form.controls[0]) }
    data = bound.data
  }
  return { form, data }
}

test('every palette type can be created, bound and rendered, alone and inside a container', () => {
  const palette = renderToStaticMarkup(React.createElement(ControlPalette))
  for (const type of ALL_TYPES) {
    assert.equal(newControl.isNewControlType(type), true, type)
    const { form, data } = build([{ type: 'container' }, { type, parent: [0] }])
    assert.doesNotThrow(
      () => renderToStaticMarkup(React.createElement(FormBuilder, { form, data, onChange: () => {}, onDataChange: () => {} })),
      type,
    )
  }
  // The palette offers every container and the badge.
  for (const name of ['(container)', '(grid)', 'Flex', '(card)', '(accordion)', '(steps)', '(badge)']) {
    assert.ok(palette.includes(name), `palette lists ${name}`)
  }
})

test('containers and display controls need no key; controls with data do', () => {
  for (const type of ['label', 'button', 'badge', 'container', 'grid', 'flex', 'card', 'accordion', 'steps']) {
    assert.equal(newControl.needsKey(type), false, type)
  }
  for (const type of ['textbox', 'matrix', 'switch', 'date_range', 'option']) {
    assert.equal(newControl.needsKey(type), true, type)
  }
  const grid = newControl.newSchemaControl({ type: 'grid', id: 'g' })
  assert.deepEqual(grid, { id: 'g', type: 'grid', columns: 2, rows: 2, controls: [] })
  assert.deepEqual(newControl.newSchemaControl({ type: 'accordion', id: 'a' }).controls, [
    { type: 'accordion_item', title: 'แผง 1', open: true, controls: [] },
  ])
  assert.deepEqual(newControl.newSchemaControl({ type: 'steps', id: 's' }).controls, [
    { type: 'step', title: 'ขั้นที่ 1', controls: [] },
  ])
})

test('controlTree reads, updates, inserts and removes controls by path at any depth', () => {
  const { form, data } = build([
    { type: 'grid' },
    { type: 'accordion', parent: [0], cell: { colno: 0, rowno: 0 } },
    { type: 'textbox', parent: [0, 0, 0] },
    { type: 'textbox', parent: [0] },
  ])
  assert.equal(tree.getAt(form.controls, [0, 0, 0, 0]).type, 'textbox')
  assert.equal(tree.getAt(form.controls, [0, 0, 0]).type, 'accordion_item')
  assert.equal(tree.getAt(form.controls, [5]), undefined)

  const renamed = tree.updateAt(form.controls, [0, 0, 0, 0], (control) => ({ ...control, label: 'changed' }))
  assert.equal(tree.getAt(renamed, [0, 0, 0, 0]).label, 'changed')
  assert.equal(tree.getAt(form.controls, [0, 0, 0, 0]).label, 'L')

  assert.throws(() => tree.insertAt(form.controls, [0, 1], { type: 'label', text: 'x' }), /has no children/)
  assert.throws(() => tree.removeAt(form.controls, [0, 9]), /No control at path 9/)

  // Removing the accordion removes the data of the textbox inside it, not the other textbox.
  const removed = tree.removeFromForm(form, data, [0, 0])
  assert.deepEqual(Object.keys(removed.data), ['textbox_2'])
  assert.equal(tree.getAt(removed.form.controls, [0]).controls.length, 1)

  assert.equal(tree.samePath([0, 1], [0, 1]), true)
  assert.equal(tree.samePath([0], null), false)
  assert.equal(tree.isInside([0, 1, 2], [0, 1]), true)
  assert.equal(tree.isInside([0, 2], [0, 1]), false)
})

test('grid helpers find free cells and report overlapping or outside cells', () => {
  const kids = [{ colno: 0, rowno: 0, colspan: 2 }, { colno: 0, rowno: 1 }]
  assert.deepEqual(layout.freeGridCells(kids, 2, 2), [{ colno: 1, rowno: 1 }])
  assert.equal(layout.gridProblem(kids, 2, 2), null)
  assert.match(layout.gridProblem(kids, 1, 2), /exceeds 1 cols/)
  assert.match(layout.gridProblem([...kids, { colno: 1, rowno: 0 }], 2, 2), /more than one control/)
  assert.match(layout.gridProblem([{ colno: 0, rowno: 3 }], 2, 2), /exceeds 2 rows/)
})

test('PropertyPanel renders for every control type, container properties included', () => {
  const panel = (control, props = {}) => renderToStaticMarkup(
    React.createElement(PropertyPanel, { control, data: {}, onControlChange: () => {}, onClose: () => {}, ...props }),
  )
  for (const type of ALL_TYPES) {
    const { form, data } = build([{ type }])
    assert.doesNotThrow(() => panel(form.controls[0], { data }), type)
  }
  const grid = panel({ type: 'grid', id: 'g', columns: 3, rows: 2, controls: [] })
  assert.match(grid, /id="prop-columns"[^>]*value="3"/)
  assert.match(grid, /id="prop-grid-rows"[^>]*value="2"/)
  assert.match(panel({ type: 'flex', id: 'f', is_horizontal: 1, controls: [] }), /id="prop-horizontal"/)
  assert.match(panel({ type: 'card', id: 'c', controls: [] }), /id="prop-header"/)
  assert.match(panel({ type: 'accordion_item', title: 'T', controls: [] }), /id="prop-item-title"/)
  assert.match(panel({ type: 'step', title: 'S', controls: [] }), /id="prop-step-title"/)
  // The position fields appear only for a control that sits in a grid.
  const label = { type: 'label', id: 'l', text: 'x', colno: 0, rowno: 1 }
  assert.doesNotMatch(panel(label), /prop-colno/)
  assert.match(panel(label, { gridContext: { columns: 2, rows: 2, others: [] } }), /id="prop-colno"/)
  assert.match(panel(null), /เลือกองค์ประกอบ/)
})

test('DesignCanvas shows nested containers with their children and drop zones', () => {
  const { form, data } = build([
    { type: 'grid' },
    { type: 'card', parent: [0], cell: { colno: 0, rowno: 0 } },
    { type: 'textbox', parent: [0, 0] },
    { type: 'steps' },
  ])
  const html = renderToStaticMarkup(React.createElement(DesignCanvas, {
    form, data, selectedPath: [0, 0, 0], onSelect: () => {}, onFormChange: () => {}, onDataChange: () => {},
  }))
  for (const type of ['grid', 'card', 'textbox', 'steps', 'step']) assert.ok(html.includes(`<strong>${type}</strong>`), type)
  assert.match(html, /dc-node selected/)
  assert.match(html, /\+ เพิ่มขั้น/)
  // 3 other grid cells are free; the card has an end drop zone; the form has a root one.
  assert.equal(html.match(/R\dC\d/g).length, 3)
  assert.match(html, /วาง control ที่นี่/)
  assert.match(html, /วางที่ระดับบนสุดของฟอร์ม/)
})

const withForm = (key, name, controls = []) => ({ controls: [{ type: 'form', id: key, name, controls }] })

test('a form is a container: it renders, validates and converts like any other', () => {
  const form = withForm('f1', 'ฟอร์ม', [{ type: 'textbox', id: 'a', label: 'A', required: true, value: '' }])
  const html = renderToStaticMarkup(React.createElement(FormBuilder, { form, onChange: () => {} }))
  assert.match(html, /id="a"/)
  const { form: bound, data } = schema.schemaToForm(form)
  assert.equal(bound.controls[0].controls[0].databinding, 'a')
  assert.deepEqual(schema.formToSchema(bound, data), form)
  assert.deepEqual(tree.getAt(form.controls, [0, 0]).id, 'a')
  assert.equal(tree.isContainerType('form'), true)
})

test('the form root cannot be deleted from the canvas and offers no top-level drop zone', () => {
  const form = withForm('f1', 'ฟอร์ม')
  const html = renderToStaticMarkup(React.createElement(DesignCanvas, {
    form, data: {}, selectedPath: null, onSelect: () => {}, onFormChange: () => {}, onDataChange: () => {},
  }))
  assert.ok(html.includes('<strong>form</strong>'))
  assert.doesNotMatch(html, /aria-label="ลบ form/)
  assert.doesNotMatch(html, /วางที่ระดับบนสุดของฟอร์ม/)
  assert.match(html, /วาง control ที่นี่/)
})

test('PropertyPanel edits the name of a form but never its key', () => {
  const html = renderToStaticMarkup(React.createElement(PropertyPanel, {
    control: { type: 'form', id: 'f1', name: 'ฟอร์ม', controls: [] }, data: {}, onControlChange: () => {}, onClose: () => {},
  }))
  assert.match(html, /id="prop-form-name"[^>]*value="ฟอร์ม"/)
  assert.match(html, /id="prop-id"[^>]*disabled=""[^>]*value="f1"|id="prop-id"[^>]*value="f1"[^>]*disabled=""/)
})

test('TreePanel lists nested controls as a tree and marks the selected one', () => {
  const form = withForm('f1', 'ฟอร์ม', [
    { type: 'card', id: 'c', controls: [{ type: 'grid', id: 'g', columns: 1, controls: [{ type: 'label', id: 'l', text: 'deep' }] }] },
  ])
  const html = renderToStaticMarkup(React.createElement(TreePanel, { controls: form.controls, selectedPath: [0, 0, 0, 0], onSelect: () => {} }))
  for (const type of ['form', 'card', 'grid', 'label']) assert.ok(html.includes(`<span class="tree-type">${type}</span>`), type)
  assert.equal(html.match(/tree-row selected/g).length, 1)
  assert.match(html, /<span class="tree-name">deep<\/span>/)
})

test('module: forms get an immutable key, can be renamed, moved and related', () => {
  let mod = moduleModel.createModule('hr', 'HR')
  assert.throws(() => moduleModel.createModule('1bad', 'x'), /Key/)
  mod = moduleModel.addForm(mod, 'employee', 'พนักงาน')
  mod = moduleModel.addForm(mod, 'department', 'แผนก', 300, 40)
  mod = moduleModel.addForm(mod, 'project', 'โครงการ', 40, 200)
  assert.throws(() => moduleModel.addForm(mod, 'employee', 'ซ้ำ'), /มีอยู่แล้ว/)
  assert.deepEqual(moduleModel.formKeys(mod), ['employee', 'department', 'project'])

  mod = moduleModel.renameForm(mod, 'employee', 'พนักงานใหม่')
  assert.equal(moduleModel.formName(mod.forms[0]), 'พนักงานใหม่')
  assert.equal(moduleModel.formKey(mod.forms[0]), 'employee')
  mod = moduleModel.moveForm(mod, 'project', -5, 123.4)
  assert.deepEqual([mod.forms[2].x, mod.forms[2].y], [0, 123])

  mod = moduleModel.addRelation(mod, 'department', 'employee')
  mod = moduleModel.addRelation(mod, 'employee', 'project', 'many_to_many')
  assert.throws(() => moduleModel.addRelation(mod, 'department', 'employee'), /already related/)
  assert.throws(() => moduleModel.addRelation(mod, 'employee', 'employee'), /itself/)
  assert.throws(() => moduleModel.addRelation(mod, 'employee', 'nope'), /No form/)
  mod = moduleModel.setRelationType(mod, 'department->employee', 'one_to_many')
  assert.deepEqual(mod.relations.map((r) => [r.from, r.to, r.type]), [
    ['department', 'employee', 'one_to_many'], ['employee', 'project', 'many_to_many'],
  ])

  // Saving an edited form keeps its key; a different key is refused.
  const edited = withForm('employee', 'พนักงานใหม่', [{ type: 'textbox', id: 'fname', label: 'ชื่อ', value: 'pop' }])
  const bound = schema.schemaToForm(edited)
  mod = moduleModel.saveForm(mod, 'employee', bound.form, bound.data)
  assert.throws(() => moduleModel.saveForm(mod, 'employee', withForm('other', 'x'), {}), /must keep its key/)

  // Removing a form removes its relations.
  const removed = moduleModel.removeForm(mod, 'employee')
  assert.deepEqual(moduleModel.formKeys(removed), ['department', 'project'])
  assert.equal(removed.relations.length, 0)

  // The backend gets each form's schema (values inline) and data, plus the relations.
  const payload = moduleModel.modulePayload(mod)
  assert.equal(payload.forms[0].schema.controls[0].controls[0].value, 'pop')
  assert.deepEqual(payload.forms[0].data, { fname: { type: 'string', value: 'pop' } })
  assert.deepEqual(payload.relations[1], { from: 'employee', to: 'project', type: 'many_to_many' })
})

test('modules survive a round trip through storage and bad storage is ignored', () => {
  const store = {}
  const storage = { getItem: (key) => store[key] ?? null, setItem: (key, value) => { store[key] = value } }
  assert.deepEqual(moduleModel.loadModules(storage), [])
  const mod = moduleModel.addForm(moduleModel.createModule('m', 'M'), 'f', 'F')
  moduleModel.saveModules(storage, [mod])
  assert.deepEqual(moduleModel.loadModules(storage), [mod])
  store['formsystem.modules'] = '{not json'
  assert.deepEqual(moduleModel.loadModules(storage), [])
  store['formsystem.modules'] = JSON.stringify([{ key: 'x', name: 'x', forms: [{ form: { controls: [] } }], relations: [] }])
  assert.deepEqual(moduleModel.loadModules(storage), [])
})

test('FormGraph draws every node and relation label', () => {
  const html = renderToStaticMarkup(React.createElement(FormGraph, {
    nodes: [{ key: 'a', name: 'เอ', x: 10, y: 10 }, { key: 'b', name: 'บี', x: 300, y: 10 }],
    relations: [{ id: 'a->b', from: 'a', to: 'b', type: 'one_to_many' }],
    selectedKey: 'a', selectedRelation: null,
    onSelect: () => {}, onSelectRelation: () => {}, onMove: () => {}, onConnect: () => {},
  }))
  assert.equal(html.match(/data-form-key=/g).length, 2)
  assert.match(html, /fg-node selected/)
  assert.match(html, />1:M</)
  assert.match(html, /<line /)
})
