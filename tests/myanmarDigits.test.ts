import test from 'node:test'
import assert from 'node:assert/strict'
import { formatNumber, toMyanmarDigits } from '../src/lib/myanmarDigits.ts'

test('toMyanmarDigits converts ASCII digits and preserves other characters', () => {
  assert.equal(toMyanmarDigits(0), '၀')
  assert.equal(toMyanmarDigits('0123456789'), '၀၁၂၃၄၅၆၇၈၉')
  assert.equal(toMyanmarDigits('Score 85% · 12/15'), 'Score ၈၅% · ၁၂/၁၅')
  assert.equal(toMyanmarDigits('SL-7KQ9MX'), 'SL-၇KQ၉MX')
})

test('formatNumber respects the preference and leaves off-mode unchanged', () => {
  assert.equal(formatNumber(42, false), '42')
  assert.equal(formatNumber(42, true), '၄၂')
  assert.equal(formatNumber('90%', true), '၉၀%')
})
