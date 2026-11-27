import { useState } from 'react'
import Control from '../Control'
import type { ControlProps } from '../Control'
import Textbox from '../textbox/Textbox'
import Button from '../button/Button'

interface PasswordProps extends Omit<ControlProps, 'children' | 'group'> {
  value: string
  placeholder?: string
  disabled?: boolean
  onChange: (value: string) => void
}

// A Textbox whose text is hidden until the toggle Button is pressed.
export default function Password({
  id, className, label, value, placeholder, disabled, required, error, style, onChange,
}: PasswordProps) {
  const [visible, setVisible] = useState(false)

  return (
    <Control id={id} className={className} label={label} style={style} required={required} error={error}>
      <div className="d-flex gap-2 align-items-start">
        <div className="flex-grow-1">
          <Textbox
            id={id}
            value={value}
            placeholder={placeholder}
            inputType={visible ? 'text' : 'password'}
            disabled={disabled}
            onChange={onChange}
          />
        </div>
        <Button
          text={visible ? 'ซ่อน' : 'แสดง'}
          variant="secondary"
          outline
          onClick={() => setVisible((current) => !current)}
        />
      </div>
    </Control>
  )
}
