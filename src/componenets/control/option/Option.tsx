import ChoiceList from '../ChoiceList'
import type { ControlProps } from '../Control'
import type { OtherInputProps } from '../OtherInput'

interface OptionProps extends Omit<ControlProps, 'children' | 'group'> {
  options: string[]
  value: number[]
  inline?: boolean
  other?: OtherInputProps
  disabled?: boolean
  readOnly?: boolean
  onToggle: (index: number) => void
}

// Single selection: choosing an option clears the others.
export default function Option(props: OptionProps) {
  return <ChoiceList kind="radio" {...props} />
}
