import type { ButtonHTMLAttributes } from 'react'

import { buttonClass } from './buttonClass.ts'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof buttonClass
}

export function Button({ variant = 'quiet', className = '', type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={`${buttonClass[variant]} ${className}`} {...props} />
}
