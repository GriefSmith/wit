import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const tokens = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8')

const aliases = [
  'background-color',
  'border-radius',
  'border-width',
  'box-shadow',
  'card-background-color',
  'card-border-color',
  'card-sectioning-background-color',
  'code-background-color',
  'code-color',
  'color',
  'contrast',
  'contrast-background',
  'contrast-hover-background',
  'contrast-inverse',
  'del-color',
  'dropdown-background-color',
  'dropdown-border-color',
  'dropdown-hover-background-color',
  'font-family',
  'font-family-monospace',
  'font-weight',
  'form-element-active-background-color',
  'form-element-background-color',
  'form-element-border-color',
  'form-element-color',
  'form-element-selected-background-color',
  'h1-color',
  'h2-color',
  'h3-color',
  'h4-color',
  'h5-color',
  'h6-color',
  'inverse',
  'line-height',
  'mark-background-color',
  'mark-color',
  'modal-overlay-background-color',
  'muted-border-color',
  'muted-color',
  'outline-width',
  'primary',
  'primary-background',
  'primary-focus',
  'primary-hover',
  'primary-hover-background',
  'primary-inverse',
  'secondary',
  'secondary-background',
  'secondary-border',
  'secondary-hover-background',
  'secondary-hover-border',
  'secondary-inverse',
  'spacing',
  'text-selection-color',
]

test('the palette defines the metrics Pico used to own', () => {
  assert.match(tokens, /--wit-radius:\s*2px\s*;/)
  assert.match(tokens, /--wit-line-height:\s*1\.65\s*;/)
  assert.match(tokens, /--wit-border-width:\s*0\.0625rem\s*;/)
  assert.match(tokens, /--wit-spacing:\s*1rem\s*;/)
  assert.match(tokens, /--wit-inverse:\s*#fff\s*;/)
  assert.match(tokens, /--wit-paper:\s*#f7f4eb\s*;/)
  assert.match(tokens, /--wit-font-sidebar:/)
  assert.match(tokens, /--wit-font-editor:/)
  assert.match(tokens, /--wit-font-code:/)
})

test('every Pico alias points at a wit token', () => {
  for (const name of aliases) {
    const rule = tokens.match(new RegExp(`--pico-${name}\\s*:\\s*([^;]+);`))
    assert.ok(rule, `missing --pico-${name}`)
    assert.match(rule[1], /^var\(--wit-[a-z0-9-]+\)$/, `--pico-${name} is ${rule[1]}`)
  }
})

const indexCss = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const chromeCss = readFileSync(new URL('../src/chrome.css', import.meta.url), 'utf8')

test('theme selectors assign wit names, and the header secondary override may still assign Pico names', () => {
  const withoutHeaderOverride = indexCss.replace(
    /\.wit-app-header-save button\.secondary\s*\{[^}]*\}/,
    '',
  )
  assert.equal(withoutHeaderOverride.match(/--pico-[a-z0-9-]+\s*:/g), null)
})

test('chrome.css only reads Pico names that tokens.css aliases', () => {
  const reads = [...chromeCss.matchAll(/var\(--pico-([a-z0-9-]+)/g)].map((match) => match[1])
  for (const name of reads) {
    assert.match(tokens, new RegExp(`--pico-${name}\\s*:`), `chrome.css reads --pico-${name}`)
  }
})

test('Pine still sets the dark accent fill directly', () => {
  assert.match(indexCss, /--wit-accent-bg-dark:\s*#1f6a44\s*;/)
})
