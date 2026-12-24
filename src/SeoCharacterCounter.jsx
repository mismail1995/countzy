import { useEffect, useMemo, useState } from 'react'
import { countSeoCharacters, countSeoWords } from './seoCharacterUtils.js'
import ThemeToggle from './components/ThemeToggle.jsx'

const MODES = {
  title: { label: 'SEO Title', limit: 60, guide: 'Around 50–60 characters is a common editorial guide, not a Google limit.', placeholder: 'Example: Free Online Word Counter | Countzy' },
  description: { label: 'Meta Description', limit: 160, guide: 'Around 150–160 characters is a common planning range, not a Google limit.', placeholder: 'Example: Count words and characters instantly with Countzy’s free online writing tools.' },
  general: { label: 'General Text', limit: null, guide: 'No character limit is applied in this mode.', placeholder: 'Type or paste any text here...' },
}

function getInitialMood() {
  const savedMood = document.documentElement.dataset.mood
  if (savedMood === 'velvet-night-clay' || savedMood === 'cloud-frost') return savedMood
  try {
    if (localStorage.getItem('countzy-mood') === 'velvet-night-clay') return 'velvet-night-clay'
    if (localStorage.getItem('countzy-theme') === 'dark') return 'velvet-night-clay'
  } catch {}
  return 'cloud-frost'
}

function SeoCharacterCounter() {
  const [mode, setMode] = useState('title')
  const [value, setValue] = useState('')
  const [copied, setCopied] = useState(false)
  const [message, setMessage] = useState('')
  const [mood, setMood] = useState(getInitialMood)
  const [menuOpen, setMenuOpen] = useState(false)
  const dark = mood === 'velvet-night-clay'
  const settings = MODES[mode]
  const metrics = useMemo(() => ({
    characters: countSeoCharacters(value),
    words: countSeoWords(value),
  }), [value])
  const remaining = settings.limit === null ? null : settings.limit - metrics.characters
  const status = !value ? 'Ready when you are' : settings.limit === null ? 'No limit' : remaining >= 0 ? 'Within the planning range' : 'Above the planning range'
  const previewTitle = mode === 'title' ? (value.trim() || 'Your SEO title preview') : 'Example page title | Countzy'
  const previewDescription = mode === 'description' ? (value.trim() || 'Your meta description preview will appear here.') : 'A short, accurate summary helps readers understand what this page offers.'

  useEffect(() => {
    const isNight = mood === 'velvet-night-clay'
    document.documentElement.dataset.mood = mood
    document.documentElement.dataset.theme = isNight ? 'dark' : 'light'
    try {
      localStorage.setItem('countzy-mood', mood)
      localStorage.setItem('countzy-theme', isNight ? 'dark' : 'light')
    } catch {}
  }, [mood])

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === 'countzy-mood' && (event.newValue === 'cloud-frost' || event.newValue === 'velvet-night-clay')) {
        setMood(event.newValue)
      } else if (event.key === 'countzy-theme' && (event.newValue === 'dark' || event.newValue === 'light')) {
        setMood(event.newValue === 'dark' ? 'velvet-night-clay' : 'cloud-frost')
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  async function copyText() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setMessage('Text copied to clipboard.')
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
      setMessage('Copy was unavailable. Please select and copy the text manually.')
    }
  }

  function clearText() {
    setValue('')
    setCopied(false)
    setMessage('')
  }

  function changeMode(nextMode) {
    setMode(nextMode)
    setCopied(false)
    setMessage('')
  }

  function toggleTheme() {
    setMood((current) => current === 'velvet-night-clay' ? 'cloud-frost' : 'velvet-night-clay')
  }

  return (
    <div className="app scc-shell">
      <header className="nav soft-header scc-header">
        <a className="brand-placeholder" href="/" aria-label="Countzy home"><svg className="countzy-brand-mark" viewBox="0 0 40 40" width="36" height="36" fill="none" aria-hidden="true" focusable="false"><rect x="1" y="1" width="38" height="38" rx="12" stroke="currentColor" strokeWidth="1.5" /><path d="M27.5 13.5a10 10 0 1 0 0 13M13 16h13M13 21h10M13 26h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg><span>Countzy</span></a>
        <nav id="site-nav" className={"header-nav scc-header-nav" + (menuOpen ? " open" : "")} aria-label="Main navigation" onClick={event => { if (event.target.closest("a")) setMenuOpen(false) }}>
          <a href="/">Word Counter</a>
          <a href="/essay-word-counter/">Essay Word Counter</a>
          <a href="/character-counter/">Character Counter</a>
          <a href="/sentence-counter/">Sentence Counter</a>
          <a href="/read-time-calculator/">Reading Time</a>
          <a href="/seo-character-counter/" aria-current="page">SEO Character Counter</a>
          <a href="/blog/">Guides</a>
        </nav>
        <div className="nav-tools scc-nav-tools">
          <a className="countzy-all-tools" href="#footer-tools">All Tools</a>
          <ThemeToggle dark={dark} onToggle={toggleTheme} />
          <button type="button" className="icon-btn menu-btn" onClick={() => setMenuOpen(open => !open)} aria-expanded={menuOpen} aria-controls="site-nav" aria-label={menuOpen ? "Close menu" : "Open menu"}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">{menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg></button>
        </div>
      </header>
      <main className="scc-main">
        <div className="scc-hero">
          <p className="scc-eyebrow">FREE SEO & WRITING TOOL</p>
          <h1>SEO Character Counter</h1>
          <p className="scc-intro">Check character and word counts for SEO titles, meta descriptions or any text. Switch modes to see useful planning guidance and a live preview while you write.</p>
        </div>
        <section className="scc-card" aria-labelledby="scc-editor-heading">
          <div className="scc-card-heading"><div><h2 id="scc-editor-heading">Choose a counting mode</h2><p>Counts update instantly as you type or paste.</p></div><span className="scc-live">LIVE COUNTER</span></div>
          <div className="scc-mode-tabs" role="group" aria-label="Character counter mode">
            <button type="button" aria-pressed={mode === 'title'} className={mode === 'title' ? 'active' : ''} onClick={() => changeMode('title')}>SEO Title</button>
            <button type="button" aria-pressed={mode === 'description'} className={mode === 'description' ? 'active' : ''} onClick={() => changeMode('description')}>Meta Description</button>
            <button type="button" aria-pressed={mode === 'general'} className={mode === 'general' ? 'active' : ''} onClick={() => changeMode('general')}>General Text</button>
          </div>
          <label className="scc-label" htmlFor="seo-character-input">{settings.label}</label>
          <textarea id="seo-character-input" dir="auto" rows="4" maxLength="3000" value={value} onChange={event => { setValue(event.target.value); setCopied(false); setMessage('') }} placeholder={settings.placeholder} />
          <div className="scc-stats" aria-live="polite">
            <div><strong>{metrics.characters.toLocaleString('en-US')}</strong><span>Characters</span></div>
            <div><strong>{metrics.words.toLocaleString('en-US')}</strong><span>Words</span></div>
            <div><strong>{remaining === null ? '—' : remaining.toLocaleString('en-US')}</strong><span>{remaining === null ? 'Character limit' : 'Characters remaining'}</span></div>
          </div>
          <div className="scc-status"><span className={remaining !== null && remaining < 0 ? 'scc-dot scc-warning' : 'scc-dot'} aria-hidden="true"></span><strong>{status}</strong><span>{settings.guide}</span></div>
          {settings.limit !== null && <div className="scc-progress" role="progressbar" aria-label={settings.label + ' character usage'} aria-valuemin="0" aria-valuemax={settings.limit} aria-valuenow={Math.min(metrics.characters, settings.limit)}><span className={remaining < 0 ? 'over' : ''} style={{ width: Math.min(100, metrics.characters / settings.limit * 100) + '%' }} /></div>}
          <div className="scc-actions"><button type="button" onClick={copyText} disabled={!value.trim()}>{copied ? 'Copied' : 'Copy text'}</button><button type="button" className="scc-secondary" onClick={clearText} disabled={!value}>Clear</button></div>
          <p className="scc-message" role="status" aria-live="polite">{message}</p>
        </section>
        <section className="scc-preview-section" aria-labelledby="scc-preview-heading">
          <div><p className="scc-eyebrow">LIVE PREVIEW</p><h2 id="scc-preview-heading">Search result example</h2><p className="scc-muted">This is an illustration only. Search engines may choose different text or display a different title or snippet.</p></div>
          <div className="scc-preview"><div className="scc-url"><span className="scc-favicon">C</span><span>https://example.com › page</span></div><div className="scc-result-title" dir="auto">{previewTitle}</div><p className="scc-result-description" dir="auto">{previewDescription}</p></div>
        </section>
        <section className="scc-info">
          <h2>How to use the SEO character counter</h2>
          <ol><li>Choose SEO Title, Meta Description or General Text.</li><li>Type or paste your text into the editor.</li><li>Review the live character count, word count and remaining characters where a planning range applies.</li><li>Copy your text when you are ready, or clear the editor to start again.</li></ol>
          <h2>Are SEO character limits fixed?</h2>
          <p>No. The suggested ranges in this tool are editorial planning references, not official search-engine limits. Search result titles and snippets can change according to the query, device, available display space and page content. Google may rewrite a title link or generate a snippet from the page instead of using the exact text supplied in metadata. Use the count to edit concise, accurate wording rather than treating a target number as a ranking rule.</p>
          <h2>Character counting and Unicode text</h2>
          <p>The counter counts user-perceived characters (grapheme clusters) where the browser supports Unicode text segmentation. This helps avoid counting many emoji or combined characters as several visible characters. Word totals are estimates based on groups of letters and numbers. Different applications can use different counting rules, so check the requirements of the platform where you plan to publish.</p>
          <h2>Frequently asked questions</h2>
          <h3>What is a useful SEO title length?</h3><p>Around 50–60 characters is a common editorial starting point. It is not a fixed Google limit, and actual display depends on pixel width and other factors.</p>
          <h3>What is a useful meta description length?</h3><p>Around 150–160 characters is often used for planning, but search engines do not enforce a fixed character limit and may shorten or rewrite snippets.</p>
          <h3>Does this tool count emoji?</h3><p>It uses Unicode grapheme segmentation when available, which generally counts a combined emoji sequence as one user-perceived character.</p>
          <h3>Does Countzy save my text?</h3><p>The counter processes your text in the browser and does not submit it to a Countzy server. Copying uses your browser’s clipboard permission.</p>
        </section>
      </main>
      <footer id="footer-tools" className="scc-footer"><a href="/">Countzy</a> · Free online text tools · <a href="/essay-word-counter/">Essay Word Counter</a> · <a href="/character-counter/">Character Counter</a> · <a href="/sentence-counter/">Sentence Counter</a> · <a href="/read-time-calculator/">Read Time Calculator</a> · <a href="/privacy-policy/">Privacy</a> · <a href="/contact/">Contact</a></footer>
    </div>
  )
}

export default SeoCharacterCounter
