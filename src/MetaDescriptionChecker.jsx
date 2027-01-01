import SharedFooter from './components/SharedFooter.jsx'
import { useMemo, useState } from 'react'
import {
  countDescriptionCharacters,
  countDescriptionWords,
  measureDescriptionPixels,
} from './metaDescriptionUtils.js'
import ThemeToggle from './components/ThemeToggle.jsx'

const GUIDANCE = [
  { max: 0, label: 'Add a description', detail: 'Enter a description to see its length.' },
  { max: 70, label: 'Very short', detail: 'You may have room to explain the page more clearly.' },
  { max: 119, label: 'Short description', detail: 'Consider adding useful detail if it helps searchers.' },
  { max: 160, label: 'Common planning range', detail: 'A useful editorial range, not a Google character limit.' },
  { max: 200, label: 'Longer description', detail: 'Some search snippets may show less text.' },
  { max: Infinity, label: 'May be truncated', detail: 'Search engines can shorten or rewrite snippets.' },
]

function MetaDescriptionChecker() {
  const [description, setDescription] = useState('')
  const [copyMessage, setCopyMessage] = useState('')
  const [copied, setCopied] = useState(false)
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  const [menuOpen, setMenuOpen] = useState(false)

  const metrics = useMemo(() => {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    return {
      characters: countDescriptionCharacters(description),
      words: countDescriptionWords(description),
      pixels: measureDescriptionPixels(description, context),
    }
  }, [description])

  const guidance = GUIDANCE.find((item) => metrics.characters <= item.max) || GUIDANCE.at(-1)
  const previewDescription = description.trim() || 'Your meta description preview will appear here. Write a concise summary that accurately describes this page.'

  const copyDescription = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(description)
        } catch {
          const temporary = document.createElement('textarea')
          temporary.value = description
          temporary.setAttribute('readonly', '')
          temporary.style.position = 'fixed'
          temporary.style.left = '-9999px'
          document.body.appendChild(temporary)
          temporary.select()
          const successful = document.execCommand('copy')
          temporary.remove()
          if (!successful) throw new Error('Clipboard copy was not available')
        }
      } else {
        const temporary = document.createElement('textarea')
        temporary.value = description
        temporary.setAttribute('readonly', '')
        temporary.style.position = 'fixed'
        temporary.style.left = '-9999px'
        document.body.appendChild(temporary)
        temporary.select()
        const successful = document.execCommand('copy')
        temporary.remove()
        if (!successful) throw new Error('Clipboard copy was not available')
      }
      setCopied(true)
      setCopyMessage('Description copied to clipboard.')
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
      setCopyMessage('Copy was unavailable. Please select and copy the description manually.')
    }
  }

  const clear = () => {
    setDescription('')
    setCopied(false)
    setCopyMessage('')
  }

  const toggleTheme = () => {
    const next = !dark
    setDark(next)
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
    document.documentElement.dataset.mood = next ? 'velvet-night-clay' : 'cloud-frost'
    try { localStorage.setItem('countzy-theme', next ? 'dark' : 'light'); localStorage.setItem('countzy-mood', next ? 'velvet-night-clay' : 'cloud-frost') } catch {}
  }

  return (
    <div className="mdc-shell">
      <header className="mdc-header">
        <a className="mdc-brand" href="/" aria-label="Countzy home"><span className="mdc-mark">C</span> Countzy</a>
        <button className="mdc-menu-toggle" type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="mdc-main-navigation" onClick={() => setMenuOpen(open => !open)}><span></span><span></span><span></span></button>
        <nav id="mdc-main-navigation" className={menuOpen ? 'mdc-nav-open' : ''} aria-label="Main navigation" onClick={() => setMenuOpen(false)}>
          <a href="/">Word Counter</a>
          <a href="/character-counter/">Character Counter</a>
          <a href="/read-time-calculator/">Reading Time</a>

          <a href="/social-media-character-counter/">Social Media Character Counter</a>
        </nav>
        <ThemeToggle dark={dark} onToggle={toggleTheme} />
      </header>

      <main className="mdc-main">
        <p className="mdc-eyebrow">FREE SEO WRITING TOOL</p>
        <h1>Meta Description Length Checker</h1>
        <p className="mdc-intro">Write and review a search description for your page. Count characters and words, estimate its pixel width, and see a Google-style snippet preview as you edit.</p>

        <section className="mdc-card" aria-labelledby="mdc-editor-heading">
          <div className="mdc-card-heading">
            <div><h2 id="mdc-editor-heading">Enter your meta description</h2><p>Your text stays in this browser while you use the tool.</p></div>
            <span className="mdc-live">LIVE COUNTER</span>
          </div>
          <label className="mdc-label" htmlFor="meta-description-input">Meta description</label>
          <textarea
            id="meta-description-input"
            dir="auto"
            rows="4"
            maxLength="1000"
            value={description}
            onChange={(event) => { setDescription(event.target.value); setCopyMessage(''); setCopied(false) }}
            placeholder="Example: Compare practical tips, helpful features and clear guidance to find the right solution for your needs."
          />
          <div className="mdc-stats" aria-live="polite">
            <div><strong>{metrics.characters}</strong><span>Characters</span></div>
            <div><strong>{metrics.words}</strong><span>Words</span></div>
            <div><strong>{metrics.pixels}px</strong><span>Estimated pixel width</span></div>
          </div>
          <div className="mdc-status">
            <span className={metrics.characters > 160 ? 'mdc-dot mdc-warning' : 'mdc-dot'} aria-hidden="true"></span>
            <strong>{guidance.label}</strong>
            <span>{guidance.detail} Google has no fixed meta description character limit.</span>
          </div>
          <div className="mdc-actions">
            <button type="button" onClick={copyDescription} disabled={!description.trim()}>{copied ? 'Copied' : 'Copy description'}</button>
            <button type="button" className="mdc-secondary" onClick={clear} disabled={!description}>Clear</button>
          </div>
          <p className="mdc-copy-message" role="status" aria-live="polite">{copyMessage}</p>
        </section>

        <section className="mdc-preview-section" aria-labelledby="mdc-preview-heading">
          <div><p className="mdc-eyebrow">SEARCH PREVIEW</p><h2 id="mdc-preview-heading">Google-style search snippet</h2><p className="mdc-muted">This is a visual example, not an exact Google result. Search engines may select different text or shorten the snippet.</p></div>
          <div className="mdc-search-preview">
            <div className="mdc-url"><span className="mdc-favicon">C</span><span>https://example.com › page</span></div>
            <div className="mdc-result-title">Example page title | Your Brand</div>
            <p className="mdc-result-description" dir="auto">{previewDescription}</p>
          </div>
        </section>

        <section className="mdc-info">
          <h2>How to use the meta description checker</h2>
          <ol>
            <li>Paste or type your proposed meta description into the editor.</li>
            <li>Review the character count, word count and estimated pixel width.</li>
            <li>Read the search snippet preview and revise the wording if needed.</li>
            <li>Copy the final description into your page’s SEO settings.</li>
          </ol>
          <h2>What makes a useful meta description?</h2>
          <p>A useful meta description gives readers a concise, accurate summary of the page. Explain what someone can expect to find, use natural wording and make the description specific to that page. Avoid repeating keywords, adding unrelated claims or writing text that does not match the page content. A length around 150–160 characters is often used as an editorial planning reference, but Google does not enforce a fixed character limit. Snippets can vary by query, device and available display space, and Google may generate snippet text from the page instead of using the supplied description.</p>
          <h2>Frequently asked questions</h2>
          <h3>Is there a fixed Google meta description character limit?</h3>
          <p>No. Google does not set a fixed character limit for meta descriptions. Search snippets are generated dynamically and may be shortened or rewritten for different searches.</p>
          <h3>Is 150–160 characters a Google rule?</h3>
          <p>No. It is a common editorial planning range, not an official limit. Write a helpful summary and review how it appears in search rather than trying to meet an exact number.</p>
          <h3>Does this checker show the exact Google snippet?</h3>
          <p>No. The preview is illustrative. Google may use the meta description, page content or other text, and the displayed snippet can change by query and device.</p>
          <h3>Does Countzy save my meta description?</h3>
          <p>This checker processes the text in your browser and does not submit it to a Countzy server. Copying uses your browser’s clipboard permission.</p>
        </section>
      </main>

      <SharedFooter />
    </div>
  )
}

export default MetaDescriptionChecker
