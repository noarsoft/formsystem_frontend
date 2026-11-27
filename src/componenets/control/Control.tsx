import Component from '../Component'
import type { ComponentProps } from '../Component'
import type { ReactNode } from 'react'

export interface ControlProps extends Omit<ComponentProps, 'children'> {
  id: string
  label?: string
  // Adds a red * after the label.
  required?: boolean
  // Validation message shown under the control (its element id is `${id}-error`).
  error?: string
  // A control made of several elements (switch, rating, matrix, choice list): the label heads
  // the group (aria-labelledby) instead of pointing at one input with htmlFor.
  group?: boolean
  children: ReactNode
}

export function RequiredMark() {
  return <span className="text-danger ms-1" aria-hidden="true">*</span>
}

// "12/100" under a text field that has max_length.
export function CharCounter({ id, length, max }: { id: string, length: number, max?: number }) {
  if (max === undefined) return null
  return (
    <div id={`${id}-count`} className={`form-text text-end mt-1${length > max ? ' text-danger' : ''}`}>
      {length}/{max}
    </div>
  )
}

export function FieldError({ id, error }: { id: string, error?: string }) {
  if (!error) return null
  return <div id={`${id}-error`} className="invalid-feedback d-block">{error}</div>
}

export default function Control({ id, className, label, style, required, error, group, children }: ControlProps) {
  const text = <>{label}{required && <RequiredMark />}</>
  return (
    <Component className={className} style={style}>
      {label && (group
        ? <div id={`${id}-label`} className="form-label">{text}</div>
        : <label id={`${id}-label`} className="form-label" htmlFor={id}>{text}</label>)}
      {children}
      <FieldError id={id} error={error} />
    </Component>
  )
}
