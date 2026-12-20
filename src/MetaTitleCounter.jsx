import { useMemo, useState } from 'react'

const DEFAULT_TITLE = 'Free Word Counter Online – Instant Private Results | Countzy'

function graphemes(value) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value)].length
  }
  return Array.from(value).length
}

function MetaTitleCounter() {
  const [title, setTitle] = useState('')
  const [copied, setCopied] = useState(false)
  const metrics = useMemo(() => {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (context) {
      context.font = '20px Arial'
      return { characters: graphemes(title), words: (title.trim().match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) || []).length, pixels: Math.round(context.measureText(title).width) }
    }
    return { characters: graphemes(title), words: title.trim() ? title.trim().split(/\s+/).length : 0, pixels: 0 }
  }, [title])
  const status = metrics.characters === 0 ? 'Add a title to begin' : metrics.characters <= 30 ? 'Short title' : metrics.characters <= 50 ? 'Getting closer' : metrics.characters <= 60 ? 'Within a common guideline' : metrics.characters <= 70 ? 'May be truncated' : 'Long title'
  const copyTitle = async () => {
    try {
      await navigator.clipboard.writeText(title)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }
  const clear = () => { setTitle(''); setCopied(false) }
  const previewTitle = title.trim() || 'Your page title will appear here'
  return (
    <div className="mtc-shell">
      <header className="mtc-header">
        <a className="mtc-brand" href="/" aria-label="Countzy home"><span className="mtc-mark">C</span> Countzy</a>
        <nav aria-label="Main navigation"><a href="/">Word Counter</a><a href="/character-counter/">Character Counter</a><a href="/read-time-calculator/">Reading Time</a></nav>
        <button className="mtc-theme" type="button" aria-label="Toggle light and dark theme" onClick={() => { const dark = document.documentElement.dataset.theme !== 'dark'; document.documentElement.dataset.theme = dark ? 'dark' : 'light'; try { localStorage.setItem('countzy-theme', dark ? 'dark' : 'light') } catch {} }}>{document.documentElement.dataset.theme === 'dark' ? '☀' : '☾'}</button>
      </header>
      <main className="mtc-main">
        <p className="mtc-eyebrow">FREE SEO WRITING TOOL</p>
        <h1>Meta Title Character Counter</h1>
        <p className="mtc-intro">Write and check an SEO page title before publishing. Count characters and words, estimate its pixel width, and preview how the title could appear in a Google-style search result.</p>
        <section className="mtc-card" aria-labelledby="editor-heading">
          <div className="mtc-card-heading"><div><h2 id="editor-heading">Enter your page title</h2><p>Your text stays in this browser while you use the tool.</p></div><span className="mtc-live">LIVE COUNTER</span></div>
          <label className="mtc-label" htmlFor="meta-title-input">SEO title</label>
          <textarea id="meta-title-input" rows="3" maxLength="500" value={title} onChange={event => setTitle(event.target.value)} placeholder="Example: Best Running Shoes for Beginners | Your Brand" />
          <div className="mtc-stats" aria-live="polite">
            <div><strong>{metrics.characters}</strong><span>Characters</span></div>
            <div><strong>{metrics.words}</strong><span>Words</span></div>
            <div><strong>{metrics.pixels}px</strong><span>Estimated pixel width</span></div>
          </div>
          <div className="mtc-status"><span className={metrics.characters > 60 ? 'mtc-dot mtc-warning' : 'mtc-dot'}></span><strong>{status}</strong><span>Common editorial guide: around 50–60 characters. Google does not enforce a fixed character limit.</span></div>
          <div className="mtc-actions"><button type="button" onClick={copyTitle} disabled={!title.trim()}>{copied ? 'Copied' : 'Copy title'}</button><button type="button" className="mtc-secondary" onClick={clear} disabled={!title}>Clear</button></div>
        </section>
        <section className="mtc-preview-section">
          <div><p className="mtc-eyebrow">SEARCH PREVIEW</p><h2>Google-style result preview</h2><p className="mtc-muted">A visual estimate only. Google may rewrite or display a different title depending on the query, device and available space.</p></div>
          <div className="mtc-search-preview"><div className="mtc-url"><span className="mtc-favicon">C</span><span>https://example.com › page</span></div><div className="mtc-result-title">{previewTitle}</div><p className="mtc-result-description">Add your page's meta description to help people understand what they can expect to find.</p></div>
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
