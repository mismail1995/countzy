import { WPM } from './content.js'

const SPACE = /[\\s\\u200B\\uFEFF]+/u
const SPACE_ALL = /[\\s\\u200B\\uFEFF]/gu
const HAS_WORD_CHAR = /[\\p{L}\\p{N}]/u
const UPPERCASE = /\\p{Lu}/u
const LOWERCASE = /\\p{Ll}/u
const SENTENCE_END = /^(.*?)([.!?…۔؟。！？]+)(["'”’»)\\]]*)$/u
const ABBREVIATIONS = new Set(['mr','mrs','ms','dr','prof','sr','jr','st','vs','e.g','i.e','cf','fig','approx','inc','ltd'])

export function detectTextLanguage(text) {
  if (/[\\u3040-\\u30ff]/u.test(text)) return 'ja'
  if (/[\\u4e00-\\u9fff]/u.test(text)) return 'zh'
  if (/[\\uac00-\\ud7af]/u.test(text)) return 'ko'
  if (/[\\u0900-\\u097f]/u.test(text)) return 'hi'
  if (/[\\u0600-\\u06ff\\u0750-\\u077f]/u.test(text)) {
    return /[ٹڈڑںھہےپچژگکی]/u.test(text) ? 'ur' : 'ar'
  }
  if (/[\\u0400-\\u04ff]/u.test(text)) return 'ru'
  return 'en'
}

function countWords(text, locale) {
  if (!text.trim()) return 0
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter(locale, { granularity: 'word' })
    return [...segmenter.segment(text)].filter((part) => part.isWordLike).length
  }
  return text.split(SPACE).filter((part) => HAS_WORD_CHAR.test(part)).length
}

function countSentences(text, locale) {
  if (!text.trim()) return 0
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter(locale, { granularity: 'sentence' })
    return [...segmenter.segment(text)].filter((part) => part.segment.trim()).length
  }
  return text.split(/(?<=[.!?…۔؟。！？])\\s+/u).filter((part) => part.trim()).length
}

export function analyze(text, requestedLocale = 'auto') {
  const locale = requestedLocale === 'auto' ? detectTextLanguage(text) : requestedLocale
  const charsArray = [...text]
  const words = countWords(text, locale)
  const chars = charsArray.length
  const charsNoSpace = [...text.replace(SPACE_ALL, '')].length
  const capitalLetters = charsArray.filter((ch) => UPPERCASE.test(ch)).length
  const smallLetters = charsArray.filter((ch) => LOWERCASE.test(ch)).length
  const sentences = countSentences(text, locale)
  const paragraphs = text.split(/\\r\\n|\\r|\\n/u).filter((line) => line.trim()).length
  const lines = text === '' ? 0 : text.split(/\\r\\n|\\r|\\n/u).length
  const spaces = (text.match(/[ \\u00a0]/gu) || []).length
  // CJK reading speed is better estimated by characters, not whitespace-delimited words.
  const readingSeconds = words === 0 ? 0 : ['zh','ja','ko'].includes(locale)
    ? Math.max(1, Math.round((charsNoSpace / 500) * 60))
    : Math.max(1, Math.round((words / WPM) * 60))
  return { words, chars, charsNoSpace, capitalLetters, smallLetters, sentences, paragraphs, lines, spaces, readingSeconds, detectedLanguage: locale }
}

export function formatReading(seconds) {
  if (seconds <= 0) return '0 sec'
  if (seconds < 60) return `${seconds} sec`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return s ? `${m} min ${s} sec` : `${m} min`
}
