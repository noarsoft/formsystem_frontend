import Component from '../../Component'
import type { ComponentProps } from '../../Component'
import type { Variant } from '../../libs/controlTypes'

interface BadgeProps extends Omit<ComponentProps, 'children'> {
  text: string
  variant?: Variant
  pill?: boolean
}

export default function Badge({ id, className, text, variant = 'primary', pill = false, style }: BadgeProps) {
  return (
    <Component id={id} className={className} style={style}>
      <span className={`badge text-bg-${variant}${pill ? ' rounded-pill' : ''}`}>{text}</span>
    </Component>
  )
}
