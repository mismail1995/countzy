import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze, formatReading } from '../src/counter.js'

test('counts words, characters and whitespace', () => {
  const result = analyze('Hello world')
  assert.equal(result.words, 2)
  assert.equal(result.chars, 11)
  assert.equal(result.charsNoSpace, 10)
  assert.equal(result.spaces, 1)
})

test('does not count standalone punctuation as words', () => {
  const result = analyze('Hello & — world!')
  assert.equal(result.words, 2)
})

test('counts uppercase and lowercase Unicode letters', () => {
  const result = analyze('ABC abc Ää')
  assert.equal(result.capitalLetters, 4)
  assert.equal(result.smallLetters, 4)
})

test('counts an emoji as one character', () => {
  const result = analyze('Hi 😀')
  assert.equal(result.chars, 4)
  assert.equal(result.charsNoSpace, 3)
})

test('recognizes Urdu sentence punctuation', () => {
  const result = analyze('یہ پہلا جملہ ہے۔ یہ دوسرا جملہ ہے؟')
  assert.equal(result.sentences, 2)
})

test('does not split common abbreviations or decimal numbers', () => {
  const result = analyze('Dr. Ali has 3.5 books. He reads them.')
  assert.equal(result.sentences, 2)
})

test('counts non-empty lines as paragraphs and preserves blank lines in line count', () => {
  const result = analyze('First line\n\nSecond line')
  assert.equal(result.paragraphs, 2)
  assert.equal(result.lines, 3)
})

test('returns zero reading time for empty text and formats durations', () => {
  assert.equal(analyze('').readingSeconds, 0)
  assert.equal(formatReading(0), '0 sec')
  assert.equal(formatReading(45), '45 sec')
  assert.equal(formatReading(60), '1 min')
  assert.equal(formatReading(125), '2 min 5 sec')
})
