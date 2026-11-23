import type { ButtonHTMLAttributes } from 'react'

import { buttonClassName, type ButtonSize, type ButtonVariant } from './buttonClass.ts'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
}

export function Button({
  variant = 'quiet',
  size = 'touch',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return <button type={type} className={`${buttonClassName(variant, size)} ${className}`} {...props} />
}
