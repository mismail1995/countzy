
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { FAQ } from './src/content.js'
import { SEO_PAGES } from './src/seoPages.js'
import { resolve } from 'node:path'

// Copies the FAQ from content.js into the search-engine data (JSON-LD) in index.html.
function faqSchema() {
  return {
    name: 'countzy-faq-schema',
    transformIndexHtml(html, ctx) {
      const filename = ctx?.filename?.split(/[\\/]/).pop() || 'index.html'
      const page = filename === 'index.html' ? null : SEO_PAGES['/' + filename]
      const pageFaq = page?.faq || FAQ
      const items = pageFaq.map(([q, a]) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      }))
      const withFaq = html.replace('__FAQ_ENTITIES__', JSON.stringify(items).replace(/</g, '\\u003c'))
      // Load Google Fonts without blocking the first render; avoid duplicate
      // media/onload attributes when index.html already uses the async pattern.
      return withFaq.replace(
        /<link\\b(?=[^>]*href=["']https:\\/\\/fonts\\.googleapis\\.com\\/css2\\?)[^>]*rel=["']stylesheet["'][^>]*\\/?>/i,
        (tag) => {
          if (/\\bmedia=["']print["']/i.test(tag) && /\\bonload=/i.test(tag)) return tag
          const cleanTag = tag.replace(/\\s*media=["'][^"']*["']/i, '').replace(/\\s*onload=["'][^"']*["']/i, '')
          const asyncTag = cleanTag.replace(/\\s*\\/?>$/, ' media="print" onload="this.media=' + "'" + 'all' + "'" + '" />')
          return asyncTag + String.fromCharCode(10) + '  <noscript>' + cleanTag + '</noscript>'
        }
      )
    },
  }
}

export default defineConfig({
  plugins: [react(), faqSchema()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'index.html'),
        admin: resolve(process.cwd(), 'admin.html'),
        essay: resolve(process.cwd(), 'essay-word-counter.html'),
        sentence: resolve(process.cwd(), 'sentence-counter.html'),
        character: resolve(process.cwd(), 'character-counter.html'),
        readingTime: resolve(process.cwd(), 'read-time-calculator.html'),
        metaDescription: resolve(process.cwd(), 'meta-description-checker.html'),
        metaTitle: resolve(process.cwd(), 'meta-title-counter.html'),
        seoCharacter: resolve(process.cwd(), 'seo-character-counter.html'),
        socialMediaCharacter: resolve(process.cwd(), 'social-media-character-counter.html'),
        privacyPolicy: resolve(process.cwd(), 'privacy-policy.html'),
        disclaimer: resolve(process.cwd(), 'disclaimer.html'),
        termsOfUse: resolve(process.cwd(), 'terms-of-use.html'),
        contact: resolve(process.cwd(), 'contact.html'),
        about: resolve(process.cwd(), 'about.html'),
        blog: resolve(process.cwd(), 'blog/index.html'),
        essayGuide: resolve(process.cwd(), 'blog/how-to-count-words-in-an-essay.html'),
        countGuide: resolve(process.cwd(), 'blog/word-count-vs-character-count.html'),
        sentenceGuide: resolve(process.cwd(), 'blog/how-to-write-clear-sentences.html'),
      },
    },
  },
})
