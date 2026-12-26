import type { ComponentProps, KeyboardEvent, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { NumberField } from '@heroui/react'

interface TypedValueReporterProps {
  text: string
  parsedValue: number
  onTyped: (text: string, parsedValue: number) => void
}

// Only a component inside NumberField can see its state change on every keystroke.
const TypedValueReporter = ({ text, parsedValue, onTyped }: TypedValueReporterProps) => {
  const onTypedRef = useRef(onTyped)

  useEffect(() => {
    onTypedRef.current = onTyped
  })

  useEffect(() => {
    onTypedRef.current(text, parsedValue)
  }, [text, parsedValue])

  return null
}

interface LiveNumberFieldProps extends Omit<
  ComponentProps<typeof NumberField>,
  'children' | 'defaultValue' | 'onChange' | 'value'
> {
  children: ReactNode
  value: number
  // `isTyping` is true for a keystroke, and false once the number is final (blur, Enter or a
  // stepper press). An empty field reports NaN.
  onChange: (value: number, isTyping: boolean) => void
}

// HeroUI's NumberField, except `onChange` also fires on every keystroke. On its own it only fires
// on blur, Enter or a stepper press, so a button that depends on the value looks dead until the
// user clicks out of the field. Use this instead of NumberField for any number input.
export const LiveNumberField = ({
  children,
  value,
  minValue,
  maxValue,
  onBlur,
  onChange,
  ...props
}: LiveNumberFieldProps) => {
  // NumberField reformats its text whenever its value changes, which would turn a half-typed "0"
  // into "0.00". So while typing it keeps the value it had at the first keystroke. Wrapped in an
  // object because that value can be NaN (an empty field).
  const [held, setHeld] = useState<{ value: number } | null>(null)
  // The last value reported since typing began, null when not typing.
  const typingRef = useRef<{ reported: number } | null>(null)

  const stopTyping = () => {
    typingRef.current = null
    setHeld(null)
  }

  const handleInput = () => {
    if (typingRef.current) return
    typingRef.current = { reported: value }
    setHeld({ value })
  }

  const handleTyped = (text: string, parsedValue: number) => {
    if (!typingRef.current) return
    // Half-typed text like "-" or "." isn't a number yet. An empty field is a real change.
    if (Number.isNaN(parsedValue) && text !== '') return
    // NumberField only applies its limits once the number is final. NaN passes through both.
    const next = Math.min(Math.max(parsedValue, minValue ?? -Infinity), maxValue ?? Infinity)
    if (Object.is(next, typingRef.current.reported)) return
    typingRef.current.reported = next
    onChange(next, true)
  }

  const handleChange = (next: number) => {
    stopTyping()
    onChange(next, false)
  }

  // NumberField runs its own commit first, which usually ends the typing through `handleChange`. It
  // stays silent when the text goes back to the held value, so report that here if the last
  // keystroke said something else.
  const handleBlur: LiveNumberFieldProps['onBlur'] = event => {
    const reported = typingRef.current?.reported
    if (held && reported !== undefined) {
      stopTyping()
      if (!Object.is(reported, held.value)) onChange(held.value, false)
    }
    onBlur?.(event)
  }

  // Escape closes the surrounding modal or popover, and removing a focused input doesn't fire
  // React's onBlur, so the typed number would be lost. Blurring first commits it as usual.
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && event.target instanceof HTMLInputElement) event.target.blur()
  }

  return (
    <NumberField
      {...props}
      maxValue={maxValue}
      minValue={minValue}
      value={held ? held.value : value}
      onBlur={handleBlur}
      onChange={handleChange}
    >
      {({ state }) => (
        <div className='contents' onInput={handleInput} onKeyDownCapture={handleKeyDown}>
          <TypedValueReporter
            parsedValue={state.numberValue}
            text={state.inputValue}
            onTyped={handleTyped}
          />
          {children}
        </div>
      )}
    </NumberField>
  )
}
