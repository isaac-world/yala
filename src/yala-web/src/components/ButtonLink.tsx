import type { LinkProps } from 'react-router'
import { Link } from 'react-router'

import { buttonClassName, type ButtonSize, type ButtonVariant } from './buttonClass.ts'

type ButtonLinkProps = LinkProps & {
  variant?: ButtonVariant
  size?: ButtonSize
}

export function ButtonLink({ variant = 'primary', size = 'comfort', className = '', ...props }: ButtonLinkProps) {
  return <Link className={`${buttonClassName(variant, size)} ${className}`} {...props} />
}
