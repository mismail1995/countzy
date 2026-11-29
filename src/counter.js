import { WPM } from './content.js'

// Space-like characters: normal whitespace, plus zero-width space and byte-order mark.
const SPACE = /[\s\u200B\uFEFF]+/
const SPACE_ALL = /[\s\u200B\uFEFF]/g
// A "real" word contains at least one letter or number (any language).
const HAS_WORD_CHAR = /[\p{L}\p{N}]/u
const UPPERCASE = /\p{Lu}/u
const LOWERCASE = /\p{Ll}/u
// Token that ends with sentence punctuation (English + Urdu/Arabic), optional closing quote/bracket.
const SENTENCE_END = /^(.*?)([.!?…۔؟]+)(["'”’»)\]]*)$/u
const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs',
  'e.g', 'i.e', 'cf', 'fig', 'approx', 'inc', 'ltd',
])

function tokens(text) {
  return text.split(SPACE).filter(Boolean)
}

function countSentencesInBlock(block) {
  const toks = tokens(block)
  let count = 0
  let pending = false // have we seen a real word since the last sentence ended?
  for (let i = 0; i < toks.length; i++) {
    const tok = toks[i]
    if (HAS_WORD_CHAR.test(tok)) pending = true
    const m = tok.match(SENTENCE_END)
    if (!m || !pending) continue
    const stem = m[1].replace(/^[(\"'“‘\[]+/, '')
    const end = m[2]
    const isAbbreviation =
      end === '.' && (ABBREVIATIONS.has(stem.toLowerCase()) || /^\p{Lu}$/u.test(stem))
    const next = toks[i + 1] ? toks[i + 1].replace(/^[(\"'“‘\[]+/, '') : ''
    const isEllipsisInside = /^(\.{3,}|…)$/.test(end) && /^\p{Ll}/u.test(next)
    if (isAbbreviation || isEllipsisInside) continue
    count++
    pending = false
  }
  if (pending) count++ // last sentence without a full stop
  return count
}

export function analyze(text) {
  const charsArray = [...text]
  const words = tokens(text).filter((t) => HAS_WORD_CHAR.test(t)).length
  // [...text] counts real characters, so an emoji counts as 1 (not 2).
  const chars = charsArray.length
  const charsNoSpace = [...text.replace(SPACE_ALL, '')].length
  // Count Unicode uppercase/lowercase letters (including accented letters).
  const capitalLetters = charsArray.filter((ch) => UPPERCASE.test(ch)).length
  const smallLetters = charsArray.filter((ch) => LOWERCASE.test(ch)).length
  // Sentences: counted inside blocks separated by a blank line (so hard-wrapped text is fine).
  const blocks = text.split(/\n\s*\n/).filter((b) => b.trim())
  const sentences = blocks.reduce((sum, b) => sum + countSentencesInBlock(b), 0)
  // Paragraphs: every non-empty line, like Microsoft Word.
  const paragraphs = text.split(/\r\n|\r|\n/).filter((l) => l.trim()).length
  // Lines: text split by line breaks (blank lines count). Spaces: normal and non-breaking spaces.
  const lines = text === '' ? 0 : text.split(/\r\n|\r|\n/).length
  const spaces = (text.match(/[ \u00a0]/g) || []).length
  const readingSeconds = words === 0 ? 0 : Math.max(1, Math.round((words / WPM) * 60))
  return { words, chars, charsNoSpace, capitalLetters, smallLetters, sentences, paragraphs, lines, spaces, readingSeconds }
}

export function formatReading(seconds) {
  if (seconds <= 0) return '0 sec'
  if (seconds < 60) return `${seconds} sec`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return s ? `${m} min ${s} sec` : `${m} min`
}
