import assert from 'node:assert/strict'
import { test } from 'node:test'

import { allTime, DAY, figuresFrom, figuresOf, onceEach } from '../src/count.js'

const NOW = new Date(2026, 11, 24, 12).getTime()
const HOUR = 3_600_000
// Hours before now
const one = (id, from, to) => ({ id, from: NOW - from * HOUR, to: NOW - to * HOUR })
const inHours = ({ work, clock, most }) => [work / HOUR, clock / HOUR, most]

test('AI time adds every agent, real time counts each moment once', () => {
  assert.deepEqual(inHours(figuresFrom([[one('a', 5, 2)], [one('b', 4, 1)], [one('c', 3, 2)]], 0, NOW)), [7, 4, 3])
})

test('one agent never counts twice in the same moment, and agents that take turns are one at once', () => {
  assert.deepEqual(inHours(figuresFrom([[one('a', 5, 2), one('b', 3, 1)], [one('c', 1, 0)]], 0, NOW)), [5, 5, 1])
})

test('each range counts only the part of a stretch inside it', () => {
  const f = figuresOf([[one('a', 13, 11)], [one('b', 7 * 24 + 1, 7 * 24 - 2)], [one('c', 60 * 24 + 1, 60 * 24)]], NOW)
  assert.deepEqual(Object.values(f).map(range => range.work / HOUR), [1, 4, 5, 6])
})

test('the same stretch in a copied chat counts once, where it is longest', () => {
  const agents = onceEach([[one('a', 5, 4)], [one('a', 5, 3), one('b', 2, 1)], [one('b', 2, 1)]])
  assert.deepEqual(agents.map(all => all.map(({ id }) => id)), [['a', 'b']])
  assert.equal(figuresFrom(agents, 0, NOW).work, 3 * HOUR)
})

test('all time keeps what was sent before when old chats are gone', () => {
  const before = { work: 100, clock: 50, most: 8 }
  assert.deepEqual(allTime({ work: 40, clock: 30, most: 3 }, before, { work: 5, clock: 4, most: 2 }), { work: 105, clock: 54, most: 8 })
  assert.deepEqual(allTime({ work: 140, clock: 70, most: 9 }, before, { work: 5, clock: 4, most: 2 }), { work: 140, clock: 70, most: 9 })
  assert.deepEqual(allTime({ work: 40, clock: 30, most: 3 }, undefined), { work: 40, clock: 30, most: 3 })
  assert.equal(DAY, 24 * HOUR)
})
