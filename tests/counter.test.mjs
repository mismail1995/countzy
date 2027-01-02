import { WPM } from './content.js'

const SPACE_ALL = /[\s\u200B\uFEFF]/gu
const HAS_WORD_CHAR = /[\p{L}\p{N}]/u
const UPPERCASE = /\p{Lu}/u
const LOWERCASE = /\p{Ll}/u
const PERIOD_MARKER = '\uE000'
const SEGMENTERS = new Map()

function getSegmenter(locale, granularity) {
  if (typeof Intl === 'undefined' || !Intl.Segmenter) return null
  const key = `${locale}:${granularity}`
  if (!SEGMENTERS.has(key)) SEGMENTERS.set(key, new Intl.Segmenter(locale, { granularity }))
  return SEGMENTERS.get(key)
}

export function detectTextLanguage(text) {
  if (/[\u3040-\u30ff]/u.test(text)) return 'ja'
  if (/[\u4e00-\u9fff]/u.test(text)) return 'zh'
  if (/[\uac00-\ud7af]/u.test(text)) return 'ko'
  if (/[\u0900-\u097f]/u.test(text)) return 'hi'
  if (/[\u0600-\u06ff\u0750-\u077f]/u.test(text)) {
    return /[ٹڈڑںھہےپچژگکی]/u.test(text) ? 'ur' : 'ar'
  }
  if (/[\u0400-\u04ff]/u.test(text)) return 'ru'
  return 'en'
}

const HAS_EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u

function countWords(text, locale) {
  if (!text.trim()) return 0
  const segmenter = getSegmenter(locale, 'word')
  if (segmenter) {
    return [...segmenter.segment(text)].filter((part) => part.isWordLike || HAS_EMOJI.test(part.segment)).length
  }
  return text.trim().split(/\s+/u).filter((part) => HAS_WORD_CHAR.test(part) || HAS_EMOJI.test(part)).length
}

function protectNonTerminalPeriods(text) {
  return text
    .replace(/\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e)\./giu, (match) => match.replace(/\./gu, PERIOD_MARKER))
    .replace(/\b(?:[A-Za-z]\.){2,}/gu, (match) => match.replace(/\./gu, PERIOD_MARKER))
    .replace(/(\d)\.(\d)/gu, (_match, left, right) => left + PERIOD_MARKER + right)
}

function countSentences(text, locale) {
  if (!text.trim()) return 0
  const protectedText = protectNonTerminalPeriods(text)

  if (['zh', 'ja', 'ko'].includes(locale) && typeof Intl !== 'undefined' && Intl.Segmenter) {
    const segmenter = getSegmenter(locale, 'sentence')
    if (segmenter) return [...segmenter.segment(protectedText)].filter((part) => part.segment.trim()).length
  }

  const terminators = protectedText.match(/[.!?…؟۔。！？]+(?=(?:["'”’»）)\]}]+)?(?:\s|$))/gu)
  return terminators ? terminators.length : 0
}

export function analyze(text, requestedLocale = 'auto') {
  const locale = requestedLocale === 'auto' ? detectTextLanguage(text) : requestedLocale
  const charsArray = [...text]
  const graphemeSegmenter = getSegmenter(locale, 'grapheme')
  const countGraphemes = (value) => {
    if (graphemeSegmenter) return [...graphemeSegmenter.segment(value)].length

    // Keep common visible grapheme clusters intact in browsers without Intl.Segmenter.
    let count = 0
    let regionalIndicatorRun = 0
    let joinNext = false
    let previousWasCarriageReturn = false
    for (const character of value) {
      const codePoint = character.codePointAt(0)
      if (codePoint === 0x0A && previousWasCarriageReturn) {
        previousWasCarriageReturn = false
        continue
      }
      previousWasCarriageReturn = codePoint === 0x0D
      const isRegionalIndicator = codePoint >= 0x1F1E6 && codePoint <= 0x1F1FF
      const isEmojiModifier = codePoint >= 0x1F3FB && codePoint <= 0x1F3FF
      const isVariationSelector = codePoint >= 0xFE00 && codePoint <= 0xFE0F
        || codePoint >= 0xE0100 && codePoint <= 0xE01EF
      const isExtend = /[\p{Mark}\p{Grapheme_Extend}]/u.test(character)
        || isEmojiModifier || isVariationSelector

      if (count === 0) {
        count = 1
      } else if (!isExtend && codePoint !== 0x200D && !joinNext) {
        if (!(isRegionalIndicator && regionalIndicatorRun % 2 === 1)) count += 1
      }

      if (isRegionalIndicator) regionalIndicatorRun += 1
      else if (!isExtend && codePoint !== 0x200D) regionalIndicatorRun = 0
      joinNext = codePoint === 0x200D
    }
    return count
  }
  const words = countWords(text, locale)
  const chars = countGraphemes(text)
  const charsNoSpace = countGraphemes(text.replace(SPACE_ALL, ''))
  const capitalLetters = charsArray.filter((ch) => UPPERCASE.test(ch)).length
  const smallLetters = charsArray.filter((ch) => LOWERCASE.test(ch)).length
  const sentences = countSentences(text, locale)
  const paragraphs = text.trim() ? text.trim().split(/(?:\r\n|\r|\n)\s*(?:\r\n|\r|\n)+/u).filter((paragraph) => paragraph.trim()).length : 0
  const lines = text === '' ? 0 : text.split(/\r\n|\r|\n/u).length
  const spaces = (text.match(/[ \u00a0]/gu) || []).length
  const readingSeconds = words === 0 ? 0 : ['zh', 'ja', 'ko'].includes(locale)
    ? Math.max(1, Math.round((charsNoSpace / 500) * 60))
    : Math.max(1, Math.round((words / WPM) * 60))
  return { words, chars, charsNoSpace, capitalLetters, smallLetters, sentences, paragraphs, lines, spaces, readingSeconds, detectedLanguage: locale }
}

export function formatReading(seconds) {
  if (seconds <= 0) return '0 sec'
  if (seconds < 60) return seconds + ' sec'
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return s ? m + ' min ' + s + ' sec' : m + ' min'
}


test('splits zero-width spaces and BOMs as word separators without Intl.Segmenter', () => {
  const originalSegmenter = Intl.Segmenter
  try {
    Intl.Segmenter = undefined
    assert.equal(analyze('hello\u200Bworld\uFEFFagain').words, 3)
  } finally {
    Intl.Segmenter = originalSegmenter
  }
})
