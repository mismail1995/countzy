import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { FAQ } from './src/content.js'
import { resolve } from 'node:path'

// Copies the FAQ from src/content.js into the search-engine data (JSON-LD) in index.html.
// This keeps the visible FAQ and the FAQ data for Google identical.
function faqSchema() {
  return {
    name: 'countzy-faq-schema',
    transformIndexHtml(html) {
      const items = FAQ.map(([q, a]) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      }))
      return html.replace('__FAQ_ENTITIES__', JSON.stringify(items).replace(/</g, '\\u003c'))
    },
  }
}

export default defineConfig({
  plugins: [react(), faqSchema()],
  build: { rollupOptions: { input: { main: resolve(process.cwd(), 'index.html'), essay: resolve(process.cwd(), 'essay-word-counter.html'), sentence: resolve(process.cwd(), 'sentence-counter.html'), character: resolve(process.cwd(), 'character-counter.html'), readingTime: resolve(process.cwd(), 'read-time-calculator.html') } } }
})
