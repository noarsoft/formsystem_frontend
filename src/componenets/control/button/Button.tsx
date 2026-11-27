import Component from '../../Component'
import type { ComponentProps } from '../../Component'
import type { Variant } from '../../libs/controlTypes'

interface ButtonProps extends Omit<ComponentProps, 'children'> {
  text: string
  variant?: Variant
  outline?: boolean
  disabled?: boolean
  onClick?: () => void
}

export default function Button({
  id, className, text, variant = 'primary', outline = false, disabled, style, onClick,
}: ButtonProps) {
  return (
    <Component id={id} className={className} style={style}>
      <button
        type="button"
        className={`btn btn-${outline ? 'outline-' : ''}${variant}`}
        disabled={disabled}
        onClick={onClick}
      >
        {text}
      </button>
    </Component>
  )
}
