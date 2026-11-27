import ChoiceList from '../ChoiceList'
import type { ControlProps } from '../Control'
import type { OtherInputProps } from '../OtherInput'

interface CheckboxGroupProps extends Omit<ControlProps, 'children' | 'group'> {
  options: string[]
  value: number[]
  inline?: boolean
  other?: OtherInputProps
  disabled?: boolean
  readOnly?: boolean
  onToggle: (index: number) => void
}

// Multiple selection: any number of options can be checked.
export default function CheckboxGroup(props: CheckboxGroupProps) {
  return <ChoiceList kind="checkbox" {...props} />
}
