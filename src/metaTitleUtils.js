export function countGraphemesFallback(value) {
  const points = Array.from(value)
  let count = 0
  let joinNext = false
  let regionalRun = 0

  for (const point of points) {
    if (point === '\u200D') {
      joinNext = true
      continue
    }

    const isMark = /\p{M}/u.test(point)
      || /[\uFE00-\uFE0F\u{E0100}-\u{E01EF}\u{1F3FB}-\u{1F3FF}\u20E3]/u.test(point)

    if (isMark || joinNext) {
      joinNext = false
      continue
    }

    if (/\p{Regional_Indicator}/u.test(point)) {
      if (regionalRun % 2 === 0) count += 1
      regionalRun += 1
      continue
    }

    regionalRun = 0
    count += 1
  }

  return count
}

export function countTitleCharacters(value) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value)].length
  }
  return countGraphemesFallback(value)
}

export function countTitleWords(value) {
  return (value.trim().match(/[\\p{L}\\p{N}]+(?:['’][\\p{L}\\p{N}]+)*/gu) || []).length
}
