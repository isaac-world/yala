import { render } from '@testing-library/react'
import { expect, test } from 'vitest'

import { NavIcon } from './NavIcon.tsx'

test('settings uses a gear outline instead of a sun', () => {
  const { container } = render(<NavIcon name="settings" />)
  const svg = container.querySelector('svg')
  expect(svg).not.toBeNull()
  expect(svg).toHaveAttribute('viewBox', '0 0 24 24')
  expect(svg).toHaveClass('size-icon')
  expect(svg?.querySelector('circle')).toHaveAttribute('r', '3')
  const path = svg?.querySelector('path')
  expect(path?.getAttribute('d')).toContain('12.22 2')
  expect(path?.getAttribute('d')).not.toContain('M12 3.5v2.2')
})
