import { useMemo, useState } from 'react'
import { countTitleCharacters, countTitleWords } from './metaTitleUtils.js'
import ThemeToggle from './components/ThemeToggle.jsx'

function MetaTitleCounter() {
  const [title, setTitle] = useState('')
  const [copied, setCopied] = useState(false)
  const [copyMessage, setCopyMessage] = useState('')
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  const [menuOpen, setMenuOpen] = useState(false)

  const metrics = useMemo(() => {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    const words = countTitleWords(title)
    if (context) {
      context.font = '20px Arial'
      return { characters: countTitleCharacters(title), words, pixels: Math.round(context.measureText(title).width) }
    }
    return { characters: countTitleCharacters(title), words, pixels: 0 }
  }, [title])

  const status = metrics.characters === 0 ? 'Add a title to begin' : metrics.characters <= 30 ? 'Short title' : metrics.characters <= 50 ? 'Getting closer' : metrics.characters <= 60 ? 'Within a common guideline' : metrics.characters <= 70 ? 'May be truncated' : 'Long title'

  const copyTitle = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(title)
        } catch {
          // Continue to the legacy fallback if clipboard permission is denied.
          const temporary = document.createElement('textarea')
          temporary.value = title
          temporary.setAttribute('readonly', '')
          temporary.style.position = 'absolute'
          temporary.style.left = '-9999px'
          document.body.appendChild(temporary)
          temporary.select()
          const successful = document.execCommand('copy')
          temporary.remove()
          if (!successful) throw new Error('Clipboard copy was not available')
        }
      } else {
        const temporary = document.createElement('textarea')
        temporary.value = title
        temporary.setAttribute('readonly', '')
        temporary.style.position = 'absolute'
        temporary.style.left = '-9999px'
        document.body.appendChild(temporary)
        temporary.select()
        const successful = document.execCommand('copy')
        temporary.remove()
        if (!successful) throw new Error('Clipboard copy was not available')
      }
      setCopied(true)
      setCopyMessage('Title copied to clipboard.')
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
      setCopyMessage('Copy was unavailable. Please select and copy the title manually.')
    }
  }

  const clear = () => {
    setTitle('')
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

  const previewTitle = title.trim() || 'Your page title will appear here'

  return (
    <div className="mtc-shell">
      <header className="nav soft-header mtc-header">
        <a className="brand-placeholder" href="/" aria-label="Countzy home">
          <svg className="countzy-brand-mark" viewBox="0 0 40 40" width="36" height="36" fill="none" aria-hidden="true" focusable="false"><rect x="1" y="1" width="38" height="38" rx="12" stroke="currentColor" strokeWidth="1.5" /><path d="M27.5 13.5a10 10 0 1 0 0 13M13 16h13M13 21h10M13 26h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span>Countzy</span>
        </a>
        <nav id="site-nav" className={"header-nav" + (menuOpen ? " open" : "")} aria-label="Main navigation" onClick={event => { if (event.target.closest("a")) setMenuOpen(false) }}>
          <a href="/">Word Counter</a>
          <a href="/character-counter/">Character Counter</a>
          <a href="/sentence-counter/">Sentence Counter</a>
          <a href="/read-time-calculator/">Reading Time</a>
          <a href="/seo-character-counter/">SEO Character Counter</a>
          <a href="/meta-description-checker/">Meta Description Checker</a>
          <a href="/social-media-character-counter/">Social Media Character Counter</a>
          <a href="/blog/">Guides</a>
        </nav>
        <div className="nav-tools">
          <ThemeToggle dark={dark} onToggle={toggleTheme} />
          <button type="button" className="icon-btn menu-btn" onClick={() => setMenuOpen(open => !open)} aria-expanded={menuOpen} aria-controls="site-nav" aria-label={menuOpen ? "Close menu" : "Open menu"}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </header>
      <main className="mtc-main">
        <p className="mtc-eyebrow">FREE SEO WRITING TOOL</p>
        <h1>Meta Title Character Counter</h1>
        <p className="mtc-intro">Write and check an SEO page title before publishing. Count characters and words, estimate its pixel width, and preview how the title could appear in a Google-style search result.</p>
        <section className="mtc-card" aria-labelledby="editor-heading">
          <div className="mtc-card-heading"><div><h2 id="editor-heading">Enter your page title</h2><p>Your text stays in this browser while you use the tool.</p></div><span className="mtc-live">LIVE COUNTER</span></div>
          <label className="mtc-label" htmlFor="meta-title-input">SEO title</label>
          <textarea id="meta-title-input" dir="auto" rows="3" maxLength="500" value={title} onChange={event => { setTitle(event.target.value); setCopyMessage(''); setCopied(false) }} placeholder="Example: Best Running Shoes for Beginners | Your Brand" />
          <div className="mtc-stats" aria-live="polite">
            <div><strong>{metrics.characters}</strong><span>Characters</span></div>
            <div><strong>{metrics.words}</strong><span>Words</span></div>
            <div><strong>{metrics.pixels}px</strong><span>Estimated pixel width</span></div>
          </div>
          <div className="mtc-status"><span className={metrics.characters > 60 ? 'mtc-dot mtc-warning' : 'mtc-dot'}></span><strong>{status}</strong><span>Common editorial guide: around 50–60 characters. Google does not enforce a fixed character limit.</span></div>
          <div className="mtc-actions"><button type="button" onClick={copyTitle} disabled={!title.trim()}>{copied ? 'Copied' : 'Copy title'}</button><button type="button" className="mtc-secondary" onClick={clear} disabled={!title}>Clear</button></div>
          <p className="mtc-copy-message" role="status" aria-live="polite">{copyMessage}</p>
        </section>
        <section className="mtc-preview-section">
          <div><p className="mtc-eyebrow">SEARCH PREVIEW</p><h2>Google-style result preview</h2><p className="mtc-muted">A visual estimate only. Google may rewrite or display a different title depending on the query, device and available space.</p></div>
          <div className="mtc-search-preview"><div className="mtc-url"><span className="mtc-favicon">C</span><span>https://example.com › page</span></div><div className="mtc-result-title" dir="auto">{previewTitle}</div><p className="mtc-result-description">Add your page's meta description to help people understand what they can expect to find.</p></div>
        </section>
        <section className="mtc-info">
          <h2>How to use the meta title counter</h2>
          <ol><li>Enter or paste your proposed SEO title in the editor.</li><li>Review the character and word counts as you make changes.</li><li>Use the estimated pixel width as a rough visual guide, not a guaranteed Google measurement.</li><li>Copy your finished title and add it to your page's SEO settings.</li></ol>
          <h2>What makes a useful SEO title?</h2>
          <p>Write a clear, accurate title that describes the page and helps searchers understand its purpose. Include the main topic naturally, keep wording specific, and avoid repeating keywords or making promises the page does not fulfil. A title around 50–60 characters can be a useful editorial starting point, but character count is not a fixed Google ranking rule. Search snippets are generated dynamically and may vary by query and device.</p>
          <h2>Frequently asked questions</h2>
          <h3>Is there a fixed Google title character limit?</h3><p>No. Search titles are displayed according to available pixel width and other systems. Google may generate a different title link for a result.</p>
          <h3>Does this tool show the exact Google preview?</h3><p>No. The pixel width is measured in the browser using a common font as an estimate. Google's actual display can differ.</p>
          <h3>Does Countzy save my title?</h3><p>The counter does not send the title to a Countzy server. It is processed in your browser; copying uses your browser's clipboard permission.</p>
        </section>
      </main>
      <footer className="mtc-footer"><a href="/">Countzy</a> · Free online text tools · <a href="/privacy-policy/">Privacy</a> · <a href="/contact/">Contact</a></footer>
    </div>
  )
}

export default MetaTitleCounter
