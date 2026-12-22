import test from 'node:test'
import assert from 'node:assert/strict'
import { isBlankPress } from '../src/shared/card-flip.ts'

const div = (className = '') => ({ tagName: 'DIV', className })

test('blank space and plain text on the back face flip the card back', () => {
  assert.equal(isBlankPress([]), true, 'the back face itself')
  assert.equal(isBlankPress([div('focus-main')]), true)
  assert.equal(isBlankPress([{ tagName: 'H2' }, div('focus-session-copy'), div('focus-main')]), true)
  assert.equal(isBlankPress([{ tagName: 'span' }, { tagName: 'header', className: 'focus-details-header' }]), true)
})

test('controls, popovers, hints, lists and text selection do not flip', () => {
  assert.equal(isBlankPress([{ tagName: 'svg' }, { tagName: 'BUTTON' }, div('focus-actions')]), false)
  assert.equal(isBlankPress([{ tagName: 'INPUT' }]), false)
  assert.equal(
    isBlankPress([{ tagName: 'STRONG' }, div(), { tagName: 'DETAILS', className: 'focus-concurrent' }]),
    false
  )
  assert.equal(isBlankPress([div('focus-more-menu'), div('focus-more')]), false)
  assert.equal(
    isBlankPress([{ tagName: 'SPAN' }, { tagName: 'ASIDE', className: 'first-use-hint hint-completion' }]),
    false
  )
  assert.equal(isBlankPress([div(), { tagName: 'DIV', role: 'switch' }]), false)
  assert.equal(isBlankPress([{ tagName: 'DIV', editable: true }]), false)
  assert.equal(isBlankPress([div('focus-main')], false), false, 'text selection')
  assert.equal(isBlankPress([div('focus-more-trigger-label')]), true, 'class match is whole-word')
})
