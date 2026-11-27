import type { KeyboardEvent } from 'react'
import Control from '../Control'
import type { ControlProps } from '../Control'
import { invalidProps } from '../../libs/validation'
import '../controls.css'

interface SwitchProps extends Omit<ControlProps, 'children' | 'group'> {
  // Text next to the switch, e.g. "ยินยอมให้เก็บข้อมูล".
  text?: string
  // 1 = on, 0 = off.
  value: 0 | 1
  disabled?: boolean
  // View only: can be focused and copied, not changed.
  readOnly?: boolean
  onChange: (value: 0 | 1) => void
}

// A div-based on/off switch (role="switch") so it can be styled freely, like the other choices.
export default function Switch({
  id, className, label, text, value, disabled, readOnly, required, error, style, onChange,
}: SwitchProps) {
  const checked = value === 1
  const toggle = () => {
    if (!disabled && !readOnly) onChange(checked ? 0 : 1)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      toggle()
    }
  }
  const labelledBy = [label && `${id}-label`, text && `${id}-text`].filter(Boolean).join(' ')
  const classes = [
    'fs-switch',
    checked && 'is-checked',
    disabled && 'is-disabled',
    readOnly && 'is-readonly',
    error && 'is-invalid',
  ].filter(Boolean).join(' ')

  return (
    <Control id={id} className={className} label={label} style={style} required={required} error={error} group>
      <div
        id={id}
        role="switch"
        aria-checked={checked}
        aria-disabled={disabled || undefined}
        aria-readonly={readOnly || undefined}
        aria-labelledby={labelledBy || undefined}
        tabIndex={disabled ? -1 : 0}
        className={classes}
        {...invalidProps(id, required, error)}
        onClick={toggle}
        onKeyDown={onKeyDown}
      >
        <span className="fs-switch-track" aria-hidden="true"><span className="fs-switch-knob" /></span>
        {text && <span id={`${id}-text`}>{text}</span>}
      </div>
    </Control>
  )
}
