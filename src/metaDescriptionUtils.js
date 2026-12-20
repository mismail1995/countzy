export function countDescriptionCharacters(value) {
  const text = String(value ?? '')
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    return [...segmenter.segment(text)].length
  }
  return countDescriptionGraphemesFallback(text)
}

export function countDescriptionGraphemesFallback(value) {
  const points = Array.from(String(value ?? ''))
  let count = 0
  let joinNext = false
  let regionalRun = 0

  for (const point of points) {
    const code = point.codePointAt(0)
    const isMark = /\p{Mark}/u.test(point)
    const isVariation = code >= 0xfe00 && code <= 0xfe0f
    const isSupplementaryVariation = code >= 0xe0100 && code <= 0xe01ef
    const isModifier = code >= 0x1f3fb && code <= 0x1f3ff
    const isRegional = code >= 0x1f1e6 && code <= 0x1f1ff
    const isJoiner = code === 0x200d

    if (isRegional) {
      if (regionalRun % 2 === 0) count += 1
      regionalRun += 1
      joinNext = false
      continue
    }
    regionalRun = 0

    if (isMark || isVariation || isSupplementaryVariation || isModifier || isJoiner) {
      if (isJoiner) joinNext = true
      continue
    }
    if (joinNext) {
      joinNext = false
      continue
    }
    count += 1
  }
  return count
}

export function countDescriptionWords(value) {
  const text = String(value ?? '').trim()
  if (!text) return 0

  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' })
    return [...segmenter.segment(text)].filter((part) => part.isWordLike).length
  }

  const matches = text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)
  return matches?.length || 0
}

export function measureDescriptionPixels(value, context) {
  if (!context) return 0
  context.font = '14px Arial, sans-serif'
  return Math.round(context.measureText(String(value ?? '')).width)
}
