import test from 'node:test'
import assert from 'node:assert/strict'
import {
  formatTeacherAttribution,
  getTeacherFirstName,
  getTeacherHonorific,
  stripLeadingHonorific,
} from '../src/lib/honorific.ts'

test('getTeacherHonorific defaults to Sayar and supports Sayarma', () => {
  assert.deepEqual(getTeacherHonorific(), { en: 'Sayar', my: 'ဆရာ' })
  assert.deepEqual(getTeacherHonorific('sayar'), { en: 'Sayar', my: 'ဆရာ' })
  assert.deepEqual(getTeacherHonorific('sayarma'), { en: 'Sayarma', my: 'ဆရာမ' })
})

test('stripLeadingHonorific avoids duplicated titles', () => {
  assert.equal(stripLeadingHonorific('Sayar Peter'), 'Peter')
  assert.equal(stripLeadingHonorific('Sayarma Hnin'), 'Hnin')
  assert.equal(stripLeadingHonorific('ဆရာမ မချစ်'), 'မချစ်')
  assert.equal(getTeacherFirstName('Sayar Peter'), 'Peter')
})

test('formatTeacherAttribution builds a bilingual prepared-by line', () => {
  assert.equal(
    formatTeacherAttribution('Peter', 'sayar'),
    'Sayar / ဆရာ Peter',
  )
  assert.equal(
    formatTeacherAttribution('Sayarma Hnin', 'sayarma'),
    'Sayarma / ဆရာမ Hnin',
  )
  assert.equal(
    formatTeacherAttribution('', 'sayar'),
    'Sayar / ဆရာ Peter',
  )
})
