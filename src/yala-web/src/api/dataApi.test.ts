import { expect, test } from 'vitest'

import { fileNameFromDisposition } from './dataApi.ts'

test('reads the export file name from Content-Disposition', () => {
  expect(fileNameFromDisposition(null)).toBe('yala-export.json')
  expect(fileNameFromDisposition('attachment; filename="yala-export-2026-11-24.json"')).toBe(
    'yala-export-2026-11-24.json',
  )
  expect(
    fileNameFromDisposition(
      "attachment; filename=yala-export-2026-11-24.json; filename*=UTF-8''yala-export-2026-11-24.json",
    ),
  ).toBe('yala-export-2026-11-24.json')
})
