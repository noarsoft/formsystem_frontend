import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let server
let schema
let FormBuilder
let editor
let newControl
let docsModule

before(async () => {
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  docsModule = await server.ssrLoadModule('/src/form/document/docs.ts')
  schema = await server.ssrLoadModule('/src/componenets/libs/schema.ts')
  editor = await server.ssrLoadModule('/src/demo/editor.ts')
  newControl = await server.ssrLoadModule('/src/componenets/libs/newControl.ts')
  FormBuilder = (await server.ssrLoadModule('/src/componenets/libs/Formbuilder.tsx')).default
})

after(async () => {
  if (server) await server.close()
})

const sample = {
  controls: [{
    type: 'grid', id: 'g', columns: 2,
    controls: [
      { type: 'textbox', id: 'fname', label: 'Name', value: 'pop', colno: 0, rowno: 0 },
      { type: 'checkbox_group', id: 'hobby', options: ['a', 'b', 'c'], value: [0, 1, 1], other: { value: 'x' } },
      { type: 'date_range', id: 'stay', value_from: 25681118 },
      { type: 'matrix', id: 'q', columns: ['yes', 'no'], rows: [{ label: 'r1', value: [1, 0] }, { label: 'r2' }] },
      { type: 'switch', id: 'ok' },
      { type: 'label', text: 'hello' },
      {
        type: 'accordion', id: 'acc',
        controls: [{ type: 'accordion_item', title: 'T', open: true, controls: [{ type: 'number', id: 'age', value: 7 }] }],
      },
      { type: 'steps', id: 'st', controls: [{ type: 'step', title: 'S', controls: [{ type: 'textarea', id: 'note' }] }] },
    ],
  }],
}

test('schemaToForm binds every input control and builds data from the values', () => {
  const { form, data } = schema.schemaToForm(sample)
  assert.deepEqual(data, {
    fname: { type: 'string', value: 'pop' },
    hobby: { type: 'number', is_array: 1, options: ['a', 'b', 'c'], value: [0, 1, 1] },
    hobby_other: { type: 'string', value: 'x' },
    stay_from: { type: 'number', value: 25681118 },
    stay_to: { type: 'number', value: null },
    q_1: { type: 'number', is_array: 1, options: ['yes', 'no'], value: [1, 0] },
    q_2: { type: 'number', is_array: 1, options: ['yes', 'no'], value: [0, 0] },
    ok: { type: 'number', value: 0 },
    age: { type: 'number', value: 7 },
    note: { type: 'string', value: '' },
  })
  const [grid] = form.controls
  assert.equal(grid.controls[0].databinding, 'fname')
  assert.equal('value' in grid.controls[0], false)
  assert.equal(grid.controls[0].colno, 0)
  assert.equal(grid.controls[1].other.databinding, 'hobby_other')
  assert.equal(grid.controls[2].databinding_to, 'stay_to')
  assert.equal(grid.controls[3].rows[1].databinding, 'q_2')
  assert.equal(grid.controls[5].databinding, undefined)
  assert.equal(grid.controls[6].controls[0].controls[0].databinding, 'age')
  assert.equal(grid.controls[7].controls[0].controls[0].databinding, 'note')
  assert.equal(sample.controls[0].controls[0].databinding, undefined)
})

test('the generated form renders with the generated data', () => {
  const { form, data } = schema.schemaToForm(sample)
  const html = renderToStaticMarkup(
    React.createElement(FormBuilder, { form, data, onChange: () => {}, onDataChange: () => {} }),
  )
  assert.match(html, /value="pop"/)
})

test('existing data wins over the default value and is kept', () => {
  const existing = { fname: { type: 'string', value: 'ann' }, extra: { type: 'string', value: 'keep' } }
  const { data } = schema.schemaToForm(sample, existing)
  assert.equal(data.fname.value, 'ann')
  assert.equal(data.extra.value, 'keep')
  assert.equal(schema.schemaToData(sample, existing).fname.value, 'ann')
})

test('formToSchema turns form + data back into the schema', () => {
  const { form, data } = schema.schemaToForm(sample)
  assert.deepEqual(schema.formToSchema(form, data), {
    controls: [{
      ...sample.controls[0],
      controls: sample.controls[0].controls.map((control) => (
        control.type === 'matrix'
          ? { ...control, rows: [{ label: 'r1', value: [1, 0] }, { label: 'r2', value: [0, 0] }] }
          : control.type === 'date_range' ? { ...control, value_to: null }
            : control.type === 'switch' ? { ...control, value: 0 }
              : control.type === 'textarea' ? { ...control, value: '' }
                : control
      )).map((control) => (
        control.type === 'steps'
          ? { ...control, controls: [{ type: 'step', title: 'S', controls: [{ type: 'textarea', id: 'note', value: '' }] }] }
          : control
      )),
    }],
  })
})

test('formToSchema picks up what the user typed and keeps explicit keys', () => {
  const form = { controls: [{ type: 'textbox', id: 'a', databinding: 'custom' }] }
  const out = schema.formToSchema(form, { custom: { type: 'string', value: 'hi' } })
  assert.deepEqual(out.controls[0], { type: 'textbox', id: 'a', databinding: 'custom', value: 'hi' })
  assert.deepEqual(schema.schemaToData(out), { custom: { type: 'string', value: 'hi' } })
})

test('accordion and steps only accept typed item / step nodes', () => {
  const render = (control) => renderToStaticMarkup(
    React.createElement(FormBuilder, { form: { controls: [control] }, onChange: () => {} }),
  )
  assert.throws(
    () => render({ type: 'accordion', id: 'a', controls: [{ title: 'x', controls: [] }] }),
    /can only contain "accordion_item"/,
  )
  assert.throws(
    () => render({ type: 'steps', id: 's', controls: [{ title: 'x', controls: [] }] }),
    /can only contain "step"/,
  )
})

test('parseFormJson reads a schema or a form + data pair and rejects bad input', () => {
  const fromSchema = schema.parseFormJson(JSON.stringify({ controls: [{ type: 'textbox', id: 'a', value: 'x' }] }))
  assert.deepEqual(fromSchema.data, { a: { type: 'string', value: 'x' } })
  assert.equal(fromSchema.form.controls[0].databinding, 'a')

  const pair = { form: { controls: [{ type: 'textbox', id: 'a', databinding: 'k' }] }, data: { k: { type: 'string', value: 'v' } } }
  assert.deepEqual(schema.parseFormJson(JSON.stringify(pair)), pair)

  assert.throws(() => schema.parseFormJson('{oops'), /Invalid JSON/)
  assert.throws(() => schema.parseFormJson('{"a":1}'), /Expected/)
  // A node without a type (e.g. { controls: [ { controls: [...] } ] }) is not a control.
  assert.throws(() => schema.parseFormJson('{"controls":[{"controls":[]}]}'), /Unsupported control type: undefined/)
  assert.throws(
    () => schema.parseFormJson(JSON.stringify({ controls: [{ type: 'accordion', controls: [{ title: 'x', controls: [] }] }] })),
    /can only contain "accordion_item"/,
  )
  assert.throws(
    () => schema.parseFormJson(JSON.stringify({ form: { controls: [{ type: 'textbox', databinding: 'missing' }] }, data: {} })),
    /bound to "missing"/,
  )
})

test('the Demo editor and the Form Builder create controls through the same schema flow', () => {
  const spec = {
    type: 'option', id: 'size', label: 'Size', options: ['S', 'M'], other: true, cell: { colno: 0, rowno: 0 },
  }
  const made = newControl.newSchemaControl(spec)
  assert.deepEqual(made, {
    id: 'size', colno: 0, rowno: 0, label: 'Size', type: 'option', options: ['S', 'M', 'อื่น ๆ'], other: {},
  })
  const { form, data } = schema.schemaToForm({ controls: [made] })
  assert.equal(form.controls[0].databinding, 'size')
  assert.deepEqual(form.controls[0].other, { databinding: 'size_other' })
  assert.deepEqual(Object.keys(data), ['size', 'size_other'])
  // Item and step nodes are created by their accordion / steps, not added on their own.
  assert.equal(newControl.isNewControlType('accordion_item'), false)
  assert.throws(() => newControl.newSchemaControl({ ...spec, options: [] }), /at least one option/)
})

test('listControls and removeControl reach controls inside accordion items and steps', () => {
  const { form, data } = schema.schemaToForm({
    controls: [{
      type: 'grid', id: 'g', columns: 1,
      controls: [{
        type: 'accordion', id: 'acc',
        controls: [{ type: 'accordion_item', title: 'T', controls: [{ type: 'textbox', id: 'inner', value: 'x' }] }],
      }],
    }],
  })
  assert.deepEqual(editor.listControls(form).map((item) => item.control.type), ['accordion', 'accordion_item', 'textbox'])
  const removed = editor.removeControl(form, data, [0, 0, 0])
  assert.deepEqual(Object.keys(removed.data), [])
})

test('the documented schema example generates a form that renders and round-trips', () => {
  const docs = docsModule
  const { form, data } = schema.schemaToForm(docs.schemaExample)
  assert.deepEqual(Object.keys(data), ['fname', 'gender', 'stay_from', 'stay_to', 'news'])
  assert.doesNotThrow(() => renderToStaticMarkup(
    React.createElement(FormBuilder, { form, data, onChange: () => {}, onDataChange: () => {} }),
  ))
  assert.deepEqual(schema.schemaToForm(schema.formToSchema(form, data)).data, data)
})

test('schema errors name the control or key', () => {
  assert.throws(
    () => schema.schemaToForm({ controls: [{ type: 'dropdown', id: 'd' }] }),
    /Control "d" needs options/,
  )
  assert.throws(
    () => schema.formToSchema({ controls: [{ type: 'textbox', id: 't', databinding: 't' }] }, {}),
    /bound to "t" but the data has no such field/,
  )
  assert.throws(
    () => schema.formToSchema(
      { controls: [{ type: 'textbox', id: 't', databinding: 't' }] },
      { t: { type: 'number', value: 1 } },
    ),
    /must be a string field/,
  )
})
