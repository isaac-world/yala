import { logTypeColor } from '../tracks/palette.ts'

type LogTypeSwatchProps = {
  color: string
  size?: 'dot' | 'chip'
  title?: string
}

export function LogTypeSwatch({ color, size = 'chip', title }: LogTypeSwatchProps) {
  const paint = logTypeColor(color)
  const dimension = size === 'dot' ? 'size-dot' : 'size-chip'
  return (
    <span
      aria-hidden="true"
      title={title}
      data-color={paint.key ?? color}
      className={`${dimension} shrink-0 rounded-full`}
      style={paint.swatch}
    />
  )
}
