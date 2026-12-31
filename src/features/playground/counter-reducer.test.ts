import { expect, it } from 'vitest'
import { counterReducer, initialCounter } from './counter-reducer'

it('undoes changes and ignores undo with no history', () => {
  const two = counterReducer(counterReducer(initialCounter, { type: 'add', amount: 1 }), { type: 'add', amount: 1 })
  expect(two.value).toBe(2)
  expect(counterReducer(two, { type: 'undo' })).toEqual({ value: 1, history: [0] })
  expect(counterReducer(initialCounter, { type: 'undo' })).toBe(initialCounter)
})
