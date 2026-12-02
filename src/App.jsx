import { useEffect, useMemo, useRef, useState } from 'react'
import { FAQ } from './content.js'
import { SEO_PAGES } from './seoPages.js'
import { analyze, formatReading } from './counter.js'

function Logo({ dark }) {
  return (
    <a href="/" className="logo" aria-label="Countzy home">
      <img src={dark ? "/countzy-logo-dark.svg" : "/countzy-logo.svg"} alt="COUNTZY" width="186" height="48" />
    </a>
  )
}

// Small original line icons (24x24), drawn for Countzy.
const ICONS = {
  words: <><path d="M4 6h16M4 10h16M4 14h11M4 18h8" /></>,
  chars: <><path d="M7 5 3.5 12 7 19M17 5l3.5 7-3.5 7M14.5 4l-5 16" /></>,
  nospace: <><path d="M8 5H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3M16 5h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3" /><path d="m9 9 6 6m0-6-6 6" /></>,
  capitals: <><path d="m3.5 19 7-15 7 15M6.2 13.5h8.6" /><path d="M19 10v9m0-9h2" /></>,
  smallletters: <><path d="M17.5 11.5a4.5 4.5 0 1 0 0 5.5M17.5 9v10" /><path d="M20.5 14.5h-6" /></>,
  sentences: <><path d="M4 6h13M4 11h10M4 16h8" /><circle cx="18.5" cy="16" r="2.2" /></>,
  paragraphs: <><path d="M8 5h12M8 9h12M8 13h8M8 17h8" /><path d="M4 5v14" strokeWidth="2.6" /></>,
  lines: <><path d="M4 6h16M4 12h16M4 18h16" /><path d="M8 4 6 6l2 2M16 10l2 2-2 2" /></>,
  spaces: <><path d="M3 12h5m8 0h5" /><path d="M8 8v8m8-8v8" /><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /></>,
  reading: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2" /></>,
}

function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  )
}

function Tile({ k, value, label, big }) {
  return (
    <div className={`tile t-${k}${big ? ' big' : ''}`}>
      <span className="ico"><Icon name={k} /></span>
      <div><strong>{value}</strong><span className="lbl">{label}</span></div>
    </div>
  )
}

const PILLS = ['Instant results', 'Private, in your browser', 'Free, no signup']

const FEATURES = [
  ['Instant results', 'Counts update in real time as you type or paste.'],
  ['100% free', 'No signup, no limits and no hidden fees.'],
  ['Private by design', 'Counting runs in your browser. Your text is not uploaded.'],
  ['Works everywhere', 'Phone, tablet or desktop, with nothing to install.'],
]

const n = (v) => v.toLocaleString('en-US')

const CLOCK_COUNTRIES = [
  ['Pakistan', 'Asia/Karachi'], ['United States (New York)', 'America/New_York'],
  ['United States (Los Angeles)', 'America/Los_Angeles'], ['United Kingdom', 'Europe/London'],
  ['United Arab Emirates', 'Asia/Dubai'], ['Saudi Arabia', 'Asia/Riyadh'],
  ['India', 'Asia/Kolkata'], ['Canada (Toronto)', 'America/Toronto'],
  ['Australia (Sydney)', 'Australia/Sydney'], ['Germany', 'Europe/Berlin'],
  ['France', 'Europe/Paris'], ['Turkey', 'Europe/Istanbul'],
  ['Japan', 'Asia/Tokyo'], ['China', 'Asia/Shanghai'], ['Singapore', 'Asia/Singapore'],
  ['Malaysia', 'Asia/Kuala_Lumpur'], ['Bangladesh', 'Asia/Dhaka'],
  ['South Africa', 'Africa/Johannesburg'], ['Brazil (São Paulo)', 'America/Sao_Paulo']
]

function VisitorClock() {
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Karachi'
  const initial = CLOCK_COUNTRIES.find(([, zone]) => zone === localZone)?.[1] || localZone
  const [zone, setZone] = useState(initial)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const country = CLOCK_COUNTRIES.find(([, value]) => value === zone)?.[0] || 'Your local time'
  const date = new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', month: 'short', day: 'numeric' }).format(now)
  const time = new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: true }).format(now)
  return (
    <div className="visitor-clock" aria-label="Country date and time">
      <span className="visitor-clock-icon" aria-hidden="true">◷</span>
      <div className="visitor-clock-copy">
        <strong className="visitor-time" aria-live="off">{time}</strong>
        <span className="visitor-date">{date}</span>
      </div>
      <label className="visitor-country-label">
        <span className="sr">Select country for date and time</span>
        <select value={zone} onChange={(event) => setZone(event.target.value)} aria-label="Select country for date and time">
          {!CLOCK_COUNTRIES.some(([, value]) => value === zone) && <option value={zone}>{country}</option>}
          {CLOCK_COUNTRIES.map(([name, value]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </label>
    </div>
  )
}

export default function App() {
  // Vite builds each tool as a separate .html file. Cloudflare is configured
  // to expose those files at trailing-slash URLs, so map both URL forms to the
  // matching SEO_PAGES key without changing the existing public URLs.
  const pathname = window.location.pathname
  const pageKey = pathname === '/'
    ? '/'
    : pathname.endsWith('.html')
      ? pathname
      : `${pathname.replace(/\/$/, '')}.html`
  const page = SEO_PAGES[pageKey] || null
  const canonicalPath = pageKey === '/' ? '/' : pageKey.replace(/\.html$/, '/')
  useEffect(() => {
    if (!page) return
    document.title = page.title
    const description = document.querySelector('meta[name="description"]')
    if (description) description.content = page.description
    const canonical = document.querySelector('link[rel="canonical"]')
    if (canonical) canonical.href = `https://countzy.com${canonicalPath}`
    const ogTitle = document.querySelector('meta[property="og:title"]')
    if (ogTitle) ogTitle.content = page.title
    const ogDescription = document.querySelector('meta[property="og:description"]')
    if (ogDescription) ogDescription.content = page.description
    const ogUrl = document.querySelector('meta[property="og:url"]')
    if (ogUrl) ogUrl.content = `https://countzy.com${canonicalPath}`
  }, [page, canonicalPath])
  const [text, setText] = useState('')
  const [dir, setDir] = useState('auto')
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  const [msg, setMsg] = useState('')
  const [announce, setAnnounce] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const menuBtnRef = useRef(null)
  const areaRef = useRef(null)
  const toastTimer = useRef(null)
  const s = useMemo(() => analyze(text), [text])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try { localStorage.setItem('countzy-theme', dark ? 'dark' : 'light') } catch { /* private mode */ }
  }, [dark])

  // Tell screen-reader users the totals only after they pause typing.
  useEffect(() => {
    const t = setTimeout(() => {
      setAnnounce(text ? `${s.words} words, ${s.chars} characters, ${s.capitalLetters} capital letters, ${s.smallLetters} small letters, ${s.sentences} sentences` : '')
    }, 700)
    return () => clearTimeout(t)
  }, [text, s])

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  // Mobile menu: close with Escape (and return focus to the button) or when the screen grows to desktop width.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e) => { if (e.key === 'Escape') { setMenuOpen(false); menuBtnRef.current?.focus() } }
    const onResize = () => { if (window.innerWidth > 1000) setMenuOpen(false) }
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    return () => { document.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize) }
  }, [menuOpen])

  const flash = (m) => {
    clearTimeout(toastTimer.current)
    setMsg(m)
    toastTimer.current = setTimeout(() => setMsg(''), 2000)
  }
  const copy = async () => { try { await navigator.clipboard.writeText(text); flash('Copied') } catch { flash('Copy blocked by browser') } }
  const paste = async () => {
    try { setText(await navigator.clipboard.readText()); flash('Pasted') }
    catch { areaRef.current?.focus(); flash('Press Ctrl+V or Cmd+V to paste') }
  }
  const clear = () => { setText(''); areaRef.current?.focus() }
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'countzy-text.txt' })
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const toTitleCase = (value) => value.toLocaleLowerCase().replace(/\b[\p{L}\p{N}]/gu, (letter) => letter.toLocaleUpperCase())
  const cleanWhitespace = (value) => value.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim()

  const density = useMemo(() => {
    const counts = new Map()
    const words = text.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) || []
    words.forEach((word) => counts.set(word, (counts.get(word) || 0) + 1))
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  }, [text])

  return (
    <div className="app">
      <a className="skip" href="#counter">Skip to the word counter</a>
      <header className="nav">
        <Logo dark={dark} />
        <nav id="site-nav" className={`site-nav${menuOpen ? ' open' : ''}`} aria-label="Main navigation" onClick={(e) => { if (e.target.closest('a')) setMenuOpen(false) }}>
          <a href="/" className={pageKey === '/' ? "active" : ""} aria-current={pageKey === '/' ? "page" : undefined}>Home</a>
          <a href="/essay-word-counter/" className={pageKey === '/essay-word-counter.html' ? "active" : ""} aria-current={pageKey === '/essay-word-counter.html' ? "page" : undefined}>Essay Counter</a>
          <a href="/sentence-counter/" className={pageKey === '/sentence-counter.html' ? "active" : ""} aria-current={pageKey === '/sentence-counter.html' ? "page" : undefined}>Sentence Counter</a>
          <a href="/character-counter/" className={pageKey === '/character-counter.html' ? "active" : ""} aria-current={pageKey === '/character-counter.html' ? "page" : undefined}>Character Counter</a>
          <a href="/read-time-calculator/" className={pageKey === '/read-time-calculator.html' ? "active" : ""} aria-current={pageKey === '/read-time-calculator.html' ? "page" : undefined}>Reading Time</a>
          <a href="#how">Blog</a>
          <a href="#contact">Contact Us</a>
        </nav>
        <VisitorClock />
        <div className="nav-tools">
          <button type="button" className="theme-toggle" onClick={() => setDark((value) => !value)} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} aria-pressed={dark}>
            {dark
              ? <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>
              : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 15.2A8.7 8.7 0 0 1 8.8 3.5 8.9 8.9 0 1 0 20.5 15.2Z"/></svg>}
          </button>
          <button ref={menuBtnRef} type="button" className="icon-btn menu-btn" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-controls="site-nav" aria-label={menuOpen ? 'Close menu' : 'Open menu'}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </header>
      <main>
        <section className="hero hero-top">
          <p className="eyebrow">A smarter way to check your writing</p>
          <h1 className="hero-title"><span className="hero-title-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M6.75 3.75h7.1l4.4 4.4v12.1H6.75a1.5 1.5 0 0 1-1.5-1.5V5.25a1.5 1.5 0 0 1 1.5-1.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M13.5 4v4.5H18M8.5 12h7M8.5 15.5h7M8.5 9h1.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg></span><span>{page?.h1 || 'Free Word Counter Online'}</span></h1>
          <p>{page?.intro || 'Count words, characters, sentences and paragraphs instantly. Made for essays, emails, articles and everyday writing.'}</p>
          <div className="hero-pills" aria-label="Tool benefits">
            {PILLS.map((pill) => <span key={pill}><i aria-hidden="true">✓</i>{pill}</span>)}
          </div>
        </section>
        <section className="dashboard-wrap">
          <div className="dashboard-card">
            <div className="dashboard-tool" id="counter">
              <div className="editor-column">
                <div className="language-row">
                  <label htmlFor="dir">◎ Select Language</label>
                  <select id="dir" value={dir} onChange={(e) => setDir(e.target.value)} aria-label="Text direction">
                    <option value="auto">Auto Detect</option>
                    <option value="ltr">English (Left to right)</option>
                    <option value="rtl">Right to left</option>
                  </select>
                </div>
                <label className="sr" htmlFor="text">Your text</label>
                <textarea id="text" ref={areaRef} dir={dir} value={text} onChange={(e) => setText(e.target.value)} placeholder="Start typing or paste your content here..." spellCheck="true" />
                <div className="actions">
                  <label className="btn upload-btn" htmlFor="countzy-upload">⇧ Upload File</label>
                  <input id="countzy-upload" className="file-input" type="file" accept=".txt,.md,.csv,.html,.json,text/plain" onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const reader = new FileReader()
                    reader.onload = () => { setText(String(reader.result || '')); flash('File loaded') }
                    reader.onerror = () => flash('Could not read this file')
                    reader.readAsText(file)
                    e.target.value = ''
                  }} />
                  <button className="btn copy-btn" onClick={copy} disabled={!text}>▣ Copy Text</button>
                  <button className="btn clear-btn" onClick={clear} disabled={!text}>⌫ Clear</button>
                  <button className="btn download-btn" onClick={download} disabled={!text}>↓ Download</button>
                </div>
                <p className="toast" role="status">{msg}</p>
                <div className="privacy-banner">
                  <div className="privacy-shield" aria-hidden="true">✓</div>
                  <div><strong>Private. Fast. Accurate. Always.</strong><span>Your content is processed in your browser. We never store or share your data.</span></div>
                </div>
                <div className="mini-features">
                  <div><span className="mini-icon blue">✓</span><strong>100% Private</strong><small>Your data is safe</small></div>
                  <div><span className="mini-icon orange">ϟ</span><strong>Super Fast</strong><small>Instant results</small></div>
                  <div><span className="mini-icon green">◎</span><strong>Accurate</strong><small>Highly accurate counting</small></div>
                  <div><span className="mini-icon brown">▣</span><strong>No Sign Up</strong><small>No registration required</small></div>
                  <div><span className="mini-icon teal">⌘</span><strong>Secure &amp; Safe</strong><small>Your privacy comes first</small></div>
                </div>
              </div>
              <aside className="stats-column" aria-label="Live text statistics">
                <div className="stats-grid">
                  <Tile k="words" value={n(s.words)} label="Words" />
                  <Tile k="chars" value={n(s.chars)} label="Characters" />
                  <Tile k="nospace" value={n(s.charsNoSpace)} label="No spaces" />
                  <Tile k="sentences" value={n(s.sentences)} label="Sentences" />
                  <Tile k="paragraphs" value={n(s.paragraphs)} label="Paragraphs" />
                  <Tile k="lines" value={n(s.lines)} label="Lines" />
                  <Tile k="spaces" value={n(s.spaces)} label="Spaces" />
                  <Tile k="capitals" value={n(s.capitalLetters)} label="Capital letters" />
                  <Tile k="smallletters" value={n(s.smallLetters)} label="Small letters" />
                </div>
                <Tile k="reading" big value={formatReading(s.readingSeconds)} label="Reading time" />
                <section className="density-card" aria-label="Top five word density">
                  <h2>Top 5 Word Density</h2>
                  {density.length ? <>
                    <div className="density-content">
                      <div className="density-donut" role="img" aria-label="Word frequency chart" />
                      <ul>{density.map(([word, count], index) => <li key={word}><i className={`density-dot dot-${index}`} /><span>{word}</span><b>{Math.round((count / Math.max(1, s.words)) * 100)}%</b></li>)}</ul>
                    </div>
                  </> : <p className="density-empty">Your most-used words will appear here as you type.</p>}
                </section>

              </aside>
            </div>
          </div>
        </section>

        <section id="features" className="band">
          <h2>{page ? `Why use this ${page.keyword}` : 'Why use this free word counter'}</h2>
          <div className="features">
            {FEATURES.map(([t, d]) => (<div key={t} className="feat"><h3>{t}</h3><p>{d}</p></div>))}
          </div>
        </section>
        <section id="how" className="prose">
          <h2>{page?.heading || 'A simple word counter for essays, emails and reports'}</h2>
          <p>{page?.body || 'Countzy is a word counter free of signups, limits and installs. Paste your text above to count words online, along with characters, sentences, paragraphs and an estimated reading time.'}</p>
          <h3>{page ? `How to use this ${page.keyword}` : 'How to use the word counter'}</h3>
          <ol>{(page?.tips || ['Type or paste your text into the box.', 'Read your counts, which update as you type.', 'Copy the text, download it as a TXT file, or clear the box and start again.']).map((tip) => <li key={tip}>{tip}</li>)}</ol>
          {!page && <><h3>What this tool counts</h3><ul>
            <li><b>Words:</b> groups of letters or numbers separated by whitespace.</li>
            <li><b>Characters:</b> with spaces, plus a separate count without spaces.</li>
            <li><b>Sentences:</b> text ending in a period, question mark or exclamation mark (or the Urdu ۔ and ؟).</li>
            <li><b>Paragraphs:</b> every line of text, like Microsoft Word counts them.</li>
            <li><b>Lines and spaces:</b> the number of line breaks plus one, and the number of space characters.</li>
          </ul><p>Rules differ between tools and style guides, so check your own word limit if an assignment or publisher counts differently.</p></>}
          <h3>Explore more free text tools</h3>
          <ul>
            <li><a href="/">Free word counter online</a> for words and overall text statistics.</li>
            <li><a href="/essay-word-counter/">Essay word counter</a> for checking assignment length.</li>
            <li><a href="/sentence-counter/">Sentence counter</a> for sentence totals.</li>
            <li><a href="/character-counter/">Online character count</a> for character limits.</li>
            <li><a href="/read-time-calculator/">Read time calculator</a> for estimated reading duration.</li>
          </ul>
        </section>
        <section id="faq" className="prose">
          <h2>Word counter questions</h2>
          {FAQ.map(([q, a]) => (<details key={q}><summary>{q}</summary><p>{a}</p></details>))}
        </section>
      </main>
      <footer id="contact">
        <nav className="footer-links" aria-label="Footer">
          <a href="/">Word counter</a><a href="/essay-word-counter/">Essay word counter</a><a href="/sentence-counter/">Sentence counter</a><a href="/character-counter/">Character counter</a><a href="/read-time-calculator/">Read time calculator</a>
        </nav>
        <p>© {new Date().getFullYear()} Countzy. Free online text tools.</p>
      </footer>
    </div>
  )
}
