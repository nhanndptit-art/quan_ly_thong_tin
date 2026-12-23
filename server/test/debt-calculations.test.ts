import assert from 'node:assert/strict'
import test from 'node:test'

import {
  calculateInterest,
  dueInterestPeriods,
  interestBase,
  isDateString,
  monthlyInstallments,
  nextMonthlyDueDate,
} from '../src/debt-calculations.ts'

test('interest periods use the next calendar month and clamp anniversary dates', () => {
  assert.deepEqual(dueInterestPeriods('2026-01-30', 'calendar_month', '2026-03-01'), [
    '2026-02-01',
    '2026-03-01',
  ])
  assert.deepEqual(dueInterestPeriods('2024-01-31', 'anniversary', '2024-03-31'), [
    '2024-02-29',
    '2024-03-31',
  ])
})

test('monthly installments clamp days to the end of each month without drifting', () => {
  assert.deepEqual(monthlyInstallments('2026-01-31', 31, 3), [
    { periodKey: '2026-01', dueDate: '2026-01-31' },
    { periodKey: '2026-02', dueDate: '2026-02-28' },
    { periodKey: '2026-03', dueDate: '2026-03-31' },
  ])
  assert.equal(nextMonthlyDueDate('2026-06-15', 10), '2026-07-10')
})

test('interest rounds to whole VND and uses the selected balance base', () => {
  assert.equal(calculateInterest(10_000, 1), 10)
  assert.equal(calculateInterest(10_050, 1), 10)
  assert.equal(interestBase('simple', 10_000, 2_000), 10_000)
  assert.equal(interestBase('compound', 10_000, 2_000), 12_000)
  assert.equal(interestBase('simple', 0, 2_000), 0)
  assert.equal(interestBase('compound', 0, 2_000), 2_000)
})

test('date validation rejects impossible dates', () => {
  assert.equal(isDateString('2026-02-28'), true)
  assert.equal(isDateString('2026-02-29'), false)
  assert.equal(isDateString('2026-2-09'), false)
})
