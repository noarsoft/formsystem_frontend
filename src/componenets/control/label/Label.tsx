import Component from '../../Component'
import type { ComponentProps } from '../../Component'

interface LabelProps extends Omit<ComponentProps, 'children'> {
  text: string
  htmlFor?: string
}

export default function Label({ id, className, text, htmlFor, style }: LabelProps) {
  return (
    <Component id={id} className={className} style={style}>
      <label className="form-label mb-0" htmlFor={htmlFor}>{text}</label>
    </Component>
  )
}
