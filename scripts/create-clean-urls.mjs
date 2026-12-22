import { copyFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const routes = [
  ['admin.html', 'admin/index.html'],
  ['about.html', 'about/index.html'],
  ['contact.html', 'contact/index.html'],
  ['privacy-policy.html', 'privacy-policy/index.html'],
  ['terms-of-use.html', 'terms-of-use/index.html'],
  ['disclaimer.html', 'disclaimer/index.html'],
  ['essay-word-counter.html', 'essay-word-counter/index.html'],
  ['character-counter.html', 'character-counter/index.html'],
  ['sentence-counter.html', 'sentence-counter/index.html'],
  ['read-time-calculator.html', 'read-time-calculator/index.html'],
  ['meta-description-checker.html', 'meta-description-checker/index.html'],
  ['meta-title-counter.html', 'meta-title-counter/index.html'],
  ['seo-character-counter.html', 'seo-character-counter/index.html'],
  ['social-media-character-counter.html', 'social-media-character-counter/index.html'],
  ['blog/how-to-count-words-in-an-essay.html', 'blog/how-to-count-words-in-an-essay/index.html'],
  ['blog/word-count-vs-character-count.html', 'blog/word-count-vs-character-count/index.html'],
  ['blog/how-to-write-clear-sentences.html', 'blog/how-to-write-clear-sentences/index.html'],
]

for (const [source, destination] of routes) {
  const destinationPath = join('dist', destination)
  await mkdir(dirname(destinationPath), { recursive: true })
  await copyFile(join('dist', source), destinationPath)
}

console.log(`Created ${routes.length} clean URL entry pages.`)
