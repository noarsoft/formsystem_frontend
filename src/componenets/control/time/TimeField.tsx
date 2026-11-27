import PickerField from '../date/PickerField'
import TimeModal from './TimeModal'
import type { ControlProps } from '../Control'
import { formatTimeNumber, parseTimeNumber } from '../../libs/dateValue'

interface TimeFieldProps extends Omit<ControlProps, 'children' | 'group'> {
  // HHMM (1430 = 14:30), or null when empty.
  value: number | null
  placeholder?: string
  minuteStep?: number
  disabled?: boolean
  // View only: can be focused and copied, not changed.
  readOnly?: boolean
  onChange: (value: number | null) => void
}

// Shows the time as HH:mm in a box; the box or the button opens the time picker.
export default function TimeField({
  id, className, label, value, placeholder = 'ชช:นน', minuteStep, disabled, readOnly, required, error, style, onChange,
}: TimeFieldProps) {
  return (
    <PickerField
      id={id}
      className={className}
      label={label}
      text={value === null ? null : formatTimeNumber(value)}
      placeholder={placeholder}
      icon="🕒"
      disabled={disabled}
      readOnly={readOnly}
      required={required}
      error={error}
      style={style}
      renderPicker={(close) => (
        <TimeModal
          id={id}
          value={value === null ? null : parseTimeNumber(value)}
          minuteStep={minuteStep}
          onSelect={(next) => {
            onChange(next)
            close()
          }}
          onClose={close}
        />
      )}
    />
  )
}
