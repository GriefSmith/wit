import assert from 'node:assert/strict'
import { test } from 'node:test'

import { missingPageFallbackSuppressed } from '../src/lib/missingPageFallback.ts'
import { pagesRootFieldError } from '../src/lib/pagesRoot.ts'

test('pagesRootFieldError rejects a blank path', () => {
  assert.equal(pagesRootFieldError(''), 'Enter a folder path.')
  assert.equal(pagesRootFieldError('   '), 'Enter a folder path.')
  assert.equal(pagesRootFieldError('/Users/you/notes'), null)
})

test('missingPageFallbackSuppressed follows the folder-change flag', () => {
  assert.equal(missingPageFallbackSuppressed(true), true)
  assert.equal(missingPageFallbackSuppressed(false), false)
})
