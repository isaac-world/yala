import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

import { appearanceStorageKey } from '../src/generated/themes.ts'
import { generateCss, loadTokens, outputsMatch } from './generate-tokens.mjs'

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

test('emits a selector and variables for every theme and mode', () => {
  const css = generateCss(loadTokens())

  expect(css).toContain('[data-theme="quiet-iris"][data-mode="dark"]')
  expect(css).toContain('[data-theme="dusk-plum"][data-mode="light"]')
  expect(css).toContain('--yala-color-accent: #A2A7FF;')
  expect(css).toContain('--yala-color-accent: #7A3F8F;')
  expect(css).toContain('--yala-color-log-sage: #7DC293;')
  const duskDark = css.split('[data-theme="dusk-plum"][data-mode="dark"]')[1]
  expect(duskDark).toContain('--yala-color-log-sage: #7DC293;')
  expect(css).not.toContain('{themes.')
  expect(css).toContain('--yala-motion-fast: 150ms;')
  expect(css).toContain('--yala-motion-hero: 500ms;')
  expect(css).toContain('@theme inline')
  expect(css).toContain('prefers-reduced-motion: reduce')
  expect(css).toContain('.text-h1,\n.text-h-1,')
  expect(css).toContain('font-family: var(--yala-font-display);')
  const uiRule = css.split('.text-body,')[1]?.split('font-family: var(--yala-font-ui);')[0] ?? ''
  expect(uiRule).toContain('.text-eyebrow')
  expect(uiRule).not.toContain('.text-h1')
  expect(css).toContain('@utility text-wordmark {\n  font-family: var(--yala-font-display);')
  expect(css).toContain('Theme.kt')
  expect(css).toContain('Theme.swift')
})

test('keeps the saved appearance key in the boot script and the module', () => {
  const indexHtml = readFileSync(resolve(webRoot, 'index.html'), 'utf8')
  expect(indexHtml).toContain(`var key = ${JSON.stringify(appearanceStorageKey)}`)
  expect(outputsMatch(loadTokens(), indexHtml)).toBe(true)
})
