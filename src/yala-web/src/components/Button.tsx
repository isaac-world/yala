import type { ButtonHTMLAttributes, Ref } from 'react'

import { buttonClassName, type ButtonSize, type ButtonVariant } from './buttonClass.ts'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  ref?: Ref<HTMLButtonElement>
}

export function Button({
  variant = 'quiet',
  size = 'touch',
  className = '',
  type = 'button',
  ref,
  ...props
}: ButtonProps) {
  return <button ref={ref} type={type} className={`${buttonClassName(variant, size)} ${className}`} {...props} />
}
