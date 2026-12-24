import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const pages = [
  'index.html',
  'essay-word-counter.html',
  'sentence-counter.html',
  'character-counter.html',
  'read-time-calculator.html',
  'meta-description-checker.html',
  'meta-title-counter.html',
  'seo-character-counter.html',
  'social-media-character-counter.html',
  'privacy-policy.html',
  'terms-of-use.html',
  'disclaimer.html',
  'contact.html',
  'about.html',
  'blog/index.html',
  'blog/how-to-count-words-in-an-essay.html',
  'blog/word-count-vs-character-count.html',
  'blog/how-to-write-clear-sentences.html',
]
const errors = []
const warnings = []
const canonicalOwners = new Map()
const titleOwners = new Map()
const descriptionOwners = new Map()
const pageRoutes = new Set(pages.map((page) => page === 'index.html' ? '/' : page === 'blog/index.html' ? '/blog/' : '/' + page.replace(/\.html$/, '') + '/'))
const sitemapPath = resolve('public/sitemap.xml')
const robotsPath = resolve('public/robots.txt')
const sitemap = existsSync(sitemapPath) ? readFileSync(sitemapPath, 'utf8') : ''
const robots = existsSync(robotsPath) ? readFileSync(robotsPath, 'utf8') : ''
const sitemapEntries = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim())
const sitemapUrls = new Set(sitemapEntries)
const expectedOrigin = 'https://getcountzy.com'

function meta(html, key, value) {
  const tag = html.match(/<meta\b[^>]*>/gi)?.find((item) =>
    new RegExp('(?:name|property)\\s*=\\s*"' + key + '"', 'i').test(item)
  )
  return tag?.match(new RegExp(value + '\\s*=\\s*"([^"]*)"', 'i'))?.[1]?.trim() || ''
}

function recordDuplicate(map, value, page, label) {
  if (!value) return
  if (map.has(value)) errors.push(`${page}: duplicate ${label} also used by ${map.get(value)}`)
  else map.set(value, page)
}

if (!sitemap) errors.push('Missing public/sitemap.xml')
if (!robots) errors.push('Missing public/robots.txt')
if (sitemap && !/<urlset\b[^>]*xmlns=["']https?:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9["']/i.test(sitemap)) errors.push('Sitemap is missing the standard sitemap namespace')
if (robots && !robots.split('\n').some((line) => line.trim().toLowerCase() === `sitemap: ${expectedOrigin}/sitemap.xml`.toLowerCase())) errors.push('robots.txt Sitemap directive does not match the canonical sitemap URL')
if (sitemapEntries.length !== sitemapUrls.size) errors.push('Sitemap contains duplicate URLs')
const expectedSitemapUrls = new Set([...pageRoutes].map((route) => expectedOrigin + route))
for (const url of sitemapUrls) {
  if (!expectedSitemapUrls.has(url)) errors.push(`Sitemap contains a URL without an audited public page: ${url}`)
}


for (const page of pages) {
  const path = resolve(page)
  if (!existsSync(path)) {
    errors.push(`Missing page: ${page}`)
    continue
  }
  const html = readFileSync(path, 'utf8')
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim() || ''
  const description = meta(html, 'description', 'content')
  const canonical = html.match(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*\bhref=["']([^"']+)["']/i)?.[1] || ''
  const robotsMeta = meta(html, 'robots', 'content')
  const ogTitle = meta(html, 'og:title', 'content')
  const ogDescription = meta(html, 'og:description', 'content')
  const ogUrl = meta(html, 'og:url', 'content')
  const twitterCard = meta(html, 'twitter:card', 'content')
  const twitterTitle = meta(html, 'twitter:title', 'content')
  const twitterDescription = meta(html, 'twitter:description', 'content')

  if (!title) errors.push(`${page}: missing title`)
  else {
    recordDuplicate(titleOwners, title.toLowerCase(), page, 'title')
    if (title.length < 25) warnings.push(`${page}: title may be too short (${title.length} characters)`)
    if (title.length > 60) warnings.push(`${page}: title may be truncated in search results (${title.length} characters)`)
  }
  if (!description || description.length < 50 || description.length > 170) errors.push(`${page}: missing or unsuitable meta description length`)
  else if (description.length > 160) warnings.push(`${page}: meta description may be truncated on some search displays (${description.length} characters)`)
  else recordDuplicate(descriptionOwners, description.toLowerCase(), page, 'meta description')
  if (!canonical) errors.push(`${page}: missing canonical URL`)
  else {
    if (canonicalOwners.has(canonical)) errors.push(`${page}: duplicate canonical URL also used by ${canonicalOwners.get(canonical)}`)
    else canonicalOwners.set(canonical, page)
    if (!canonical.startsWith(expectedOrigin + '/')) errors.push(`${page}: canonical uses an unexpected domain: ${canonical}`)
    if (sitemap && !sitemapUrls.has(canonical)) errors.push(`${page}: canonical URL missing from sitemap: ${canonical}`)
  }
  if (!robotsMeta) errors.push(`${page}: missing robots directive`)
  else if (/noindex/i.test(robotsMeta)) errors.push(`${page}: sitemap-listed page is marked noindex and cannot be indexed`)
  if (!ogTitle || !ogDescription || !ogUrl) errors.push(`${page}: incomplete Open Graph title, description or URL`)
  const normalizeHtmlText = (value) => value.replace(/&amp;/gi, '&').replace(/&#39;|&apos;/gi, "'").trim()
  if (title && ogTitle && normalizeHtmlText(title) !== normalizeHtmlText(ogTitle)) errors.push(`${page}: Open Graph title does not match the page title`)
  if (title && twitterTitle && normalizeHtmlText(title) !== normalizeHtmlText(twitterTitle)) errors.push(`${page}: Twitter title does not match the page title`)
  if (description && ogDescription && description !== ogDescription) errors.push(`${page}: Open Graph description does not match the meta description`)
  if (description && twitterDescription && description !== twitterDescription) errors.push(`${page}: Twitter description does not match the meta description`)
  if (ogUrl && canonical && ogUrl !== canonical) errors.push(`${page}: og:url does not match canonical URL`)
  if (!twitterCard || !twitterTitle || !twitterDescription) errors.push(`${page}: incomplete Twitter card metadata`)
  if (!/<h1\b/i.test(html)) errors.push(`${page}: missing fallback H1`)

  const schemaBlocks = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
  for (const [index, block] of schemaBlocks.entries()) {
    try {
      const schema = JSON.parse(block[1].replace(/__FAQ_ENTITIES__/g, '[]'))
      const entities = schema?.['@graph'] || [schema]
      if (!Array.isArray(entities) || entities.length === 0) errors.push(page + ': structured-data graph must contain at least one entity')
      const typedEntities = entities.filter((entity) => entity && typeof entity === 'object' && entity['@type'])
      if (!typedEntities.length) errors.push(page + ': structured data has no typed schema entities')
      for (const entity of entities) {
        const types = Array.isArray(entity?.['@type']) ? entity['@type'] : [entity?.['@type']]
        if (types.includes('BreadcrumbList')) {
          if (!Array.isArray(entity.itemListElement) || entity.itemListElement.length < 2) errors.push(page + ': BreadcrumbList must contain at least Home and current page')
          else entity.itemListElement.forEach((item, position) => {
            if (item?.['@type'] !== 'ListItem' || item.position !== position + 1 || !item.name || !item.item) errors.push(page + ': BreadcrumbList item ' + (position + 1) + ' is incomplete')
          })
        }
        if (types.includes('FAQPage')) {
          const faqIsBuildPlaceholder = block[1].includes('__FAQ_ENTITIES__')
          const faqSource = readFileSync(resolve('src/content.js'), 'utf8')
          const sourceFaqCount = [...faqSource.matchAll(/^\s*\[\s*['"`]/gm)].length
          if ((!Array.isArray(entity.mainEntity) || entity.mainEntity.length < 3) && !faqIsBuildPlaceholder) errors.push(page + ': FAQPage should contain at least three question entities')
          if (faqIsBuildPlaceholder && sourceFaqCount < 3) errors.push(page + ': FAQ source must contain at least three questions')
          if (Array.isArray(entity.mainEntity)) entity.mainEntity.forEach((item, position) => {
            if (item?.['@type'] !== 'Question' || !item.name || item.acceptedAnswer?.['@type'] !== 'Answer' || !item.acceptedAnswer.text) errors.push(page + ': FAQPage question ' + (position + 1) + ' is incomplete')
          })
        }
        if (types.some((type) => ['SoftwareApplication', 'WebApplication'].includes(type)) && (!entity.name || !entity.url || !entity.applicationCategory || !entity.offers)) errors.push(page + ': SoftwareApplication schema is missing required fields')
        if (['WebPage', 'ContactPage', 'AboutPage'].some((type) => types.includes(type)) && (!entity.name || !entity.url)) errors.push(page + ': WebPage schema is missing name or URL')
        if (types.includes('WebPage') && entity.url && canonical && entity.url !== canonical) {
          errors.push(`${page}: structured-data application URL does not match canonical`)
        }
        if (types.some((type) => ['SoftwareApplication', 'WebApplication'].includes(type)) && entity.url && canonical && entity.url !== canonical) {
          errors.push(`${page}: WebApplication URL does not match canonical`)
        }
        if (types.includes('BreadcrumbList') && Array.isArray(entity.itemListElement)) {
          const lastItem = entity.itemListElement.at(-1)
          const lastUrl = typeof lastItem?.item === 'string' ? lastItem.item : lastItem?.item?.['@id']
          if (lastUrl && canonical && lastUrl !== canonical) errors.push(`${page}: breadcrumb final URL does not match canonical`)
          entity.itemListElement.forEach((item, position) => {
            if (item.position !== position + 1) errors.push(`${page}: breadcrumb positions must be sequential starting at 1`)
          })
        }
      }
    } catch {
      errors.push(`${page}: invalid JSON-LD structured data block ${index + 1}`)
    }
  }
  if (!schemaBlocks.length) warnings.push(`${page}: no JSON-LD structured data found`)

  for (const [, href] of html.matchAll(/\bhref=["']([^"'#]+)["']/gi)) {
    if (/^(?:https?:|mailto:|tel:|javascript:|data:|\/\/)/i.test(href)) continue
    const pathname = href.split(/[?#]/)[0]
    if (!pathname || pathname.startsWith('/api/') || pathname.endsWith('.css') || pathname.endsWith('.js')) continue
    const normalized = pathname.startsWith('/') ? pathname : '/' + pathname
    const route = normalized.endsWith('/') ? normalized : normalized + '/'
    if (!pageRoutes.has(route) && !pathname.startsWith('/src/') && !pathname.startsWith('/assets/') && !pathname.startsWith('/favicon')) {
      warnings.push(`${page}: internal link target not in audited page list: ${href}`)
    }
  }
}

for (const url of sitemapUrls) {
  if (!url.startsWith(expectedOrigin + '/')) errors.push(`Sitemap URL uses an unexpected domain: ${url}`)
}
const expectedSitemapUrls = new Set([...pageRoutes].map((route) => expectedOrigin + route))
for (const url of expectedSitemapUrls) if (!sitemapUrls.has(url)) errors.push(`Sitemap is missing an audited page: ${url}`)
for (const url of sitemapUrls) if (!expectedSitemapUrls.has(url)) warnings.push(`Sitemap contains a URL outside the audited page list: ${url}`)
if (robots) {
  const wildcardGroup = robots.split(/\r?\n/).reduce((groups, line) => {
    const value = line.trim()
    if (/^user-agent:/i.test(value)) groups.push({ agents: [value.split(':').slice(1).join(':').trim()], rules: [] })
    else if (groups.length && /^(?:allow|disallow):/i.test(value)) groups[groups.length - 1].rules.push(value)
    return groups
  }, []).filter((group) => group.agents.some((agent) => agent === '*'))
  if (!wildcardGroup.length) errors.push('robots.txt must include a wildcard User-agent group')
  if (wildcardGroup.some((group) => group.rules.some((rule) => /^disallow:\s*\/$/i.test(rule)))) errors.push('robots.txt blocks the entire site for all crawlers')
}

// Audit literal internal links in the React-rendered application, not only HTML shells.
const appSourcePath = resolve('src/App.jsx')
if (existsSync(appSourcePath)) {
  const appSource = readFileSync(appSourcePath, 'utf8')
  // Privacy guard: only theme preferences and the explicitly local, five-entry draft snapshot list may use localStorage.
  const storageSources = [
    { label: 'src/App.jsx', source: appSource },
    { label: 'index.html', source: readFileSync(resolve('index.html'), 'utf8') },
    { label: 'public/clay-theme.js', source: readFileSync(resolve('public/clay-theme.js'), 'utf8') },
  ]
  for (const item of storageSources) {
    if (/\bsessionStorage\b/.test(item.source)) {
      errors.push(item.label + ': sessionStorage is not documented and must not be used for user content')
    }
    for (const [, method, key] of item.source.matchAll(/\blocalStorage\.(getItem|setItem)\(\s*['"]([^'"]+)['"]/g)) {
      if (!['countzy-theme', 'countzy-mood', 'countzy-draft-snapshots'].includes(key)) {
        errors.push(item.label + ': localStorage may only store the documented theme or mood preference; found key ' + key)
      }
    }
  }
  // Accessibility regression guards for the interactive counter controls.
  for (const imageTag of appSource.matchAll(/<img\b[^>]*>/gi)) {
    if (!/\balt\s*=/.test(imageTag[0])) errors.push('src/App.jsx: every content image must provide an alt attribute')
  }
  for (const buttonTag of appSource.matchAll(/<button\b[^>]*>/gi)) {
    if (!/\btype=["']button["']/.test(buttonTag[0])) errors.push('src/App.jsx: interactive buttons must declare type="button"')
  }
  if (!/<label\b[^>]*htmlFor=["']text["']/.test(appSource) || !/<textarea\b[^>]*id=["']text["']/.test(appSource)) {
    errors.push('src/App.jsx: main text editor must have a programmatically associated label')
  }
  if (!/<label\b[^>]*htmlFor=["']countzy-upload["']/.test(appSource) || !/<input\b[^>]*id=["']countzy-upload["']/.test(appSource)) {
    errors.push('src/App.jsx: file upload control must have a programmatically associated label')
  }
  // Check the redesigned horizontal header navigation and the existing footer contact link.
  if (!/<a href=["']\/blog\/["'][^>]*>[\s\S]*?Guides[\s\S]*?<\/a>/.test(appSource)) {
    errors.push('src/App.jsx: Guides navigation link must open the published blog index')
  }
  if (!/<a href=["']\/about\/["'][^>]*>[\s\S]*?About[\s\S]*?<\/a>/.test(appSource)) {
    errors.push('src/App.jsx: About navigation link must open the published About page')
  }
  if (!/<a href=["']\/contact\/["'][^>]*>[\s\S]*?Contact[\s\S]*?<\/a>/.test(appSource)) {
    errors.push('src/App.jsx: footer must retain a Contact link to the published Contact page')
  }
  const appIds = new Set([...appSource.matchAll(/\bid\s*=\s*["'`]([^"'`]+)["'`]/g)].map((match) => match[1]))
  const imageTags = [...appSource.matchAll(/<img\b[^>]*>/gi)].map((match) => match[0])
  for (const [index, imageTag] of imageTags.entries()) {
    if (!/\balt\s*=\s*["'][^"']+["']/i.test(imageTag)) errors.push(`src/App.jsx: image ${index + 1} is missing descriptive alternative text`)
    if (!/\bwidth\s*=\s*\{?["']?\d+["']?\}?/i.test(imageTag) || !/\bheight\s*=\s*\{?["']?\d+["']?\}?/i.test(imageTag)) {
      warnings.push(`src/App.jsx: image ${index + 1} should declare width and height to reduce layout shift`)
    }
  }
  for (const [, href] of appSource.matchAll(/href\s*=\s*["'`]([^"'`]+)["'`]/g)) {
    if (href.startsWith('#')) {
      const fragment = href.slice(1)
      if (!appIds.has(fragment)) errors.push(`src/App.jsx: fragment link has no matching id: ${href}`)
      continue
    }
    if (!href.startsWith('/') || href.startsWith('//') || href.startsWith('/#')) continue
    const pathname = href.split(/[?#]/)[0]
    if (!pathname || pathname.startsWith('/api/') || pathname.startsWith('/assets/') || pathname.startsWith('/favicon')) continue
    const route = pathname.endsWith('/') ? pathname : pathname + '/'
    if (!pageRoutes.has(route)) errors.push(`src/App.jsx: internal link target is not an audited page: ${href}`)
  }
} else {
  errors.push('Missing src/App.jsx for internal-link audit')
}
// Ensure every audited route is discoverable from at least one audited page.
{
  const linkedRoutes = new Set()
  const sources = [
    existsSync(resolve('src/App.jsx')) ? readFileSync(resolve('src/App.jsx'), 'utf8') : '',
    ...pages.map((page) => existsSync(resolve(page)) ? readFileSync(resolve(page), 'utf8') : ''),
  ]
  for (const source of sources) {
    for (const [, href] of source.matchAll(/href\s*=\s*["'`]([^"'`]+)["'`]/g)) {
      if (!href.startsWith('/') || href.startsWith('//') || href.startsWith('/#')) continue
      const pathname = href.split(/[?#]/)[0]
      if (!pathname || pathname.startsWith('/api/') || pathname.startsWith('/assets/') || pathname.startsWith('/favicon')) continue
      const route = pathname.endsWith('/') ? pathname : pathname + '/'
      if (pageRoutes.has(route)) linkedRoutes.add(route)
    }
  }
  for (const route of pageRoutes) {
    if (!linkedRoutes.has(route)) errors.push('Audited page has no internal link pointing to it: ' + route)
  }
}
for (const canonical of canonicalOwners.keys()) {
  if (!sitemapUrls.has(canonical)) errors.push(`Canonical missing from sitemap: ${canonical}`)
}

// Reject sitemap entries that do not belong to one of the audited canonical pages.
for (const url of sitemapUrls) {
  if (!canonicalOwners.has(url)) errors.push(`Sitemap URL has no matching audited page canonical: ${url}`)
}
if (sitemapUrls.size !== canonicalOwners.size) errors.push(`Sitemap URL count (${sitemapUrls.size}) does not match audited page count (${canonicalOwners.size})`)

// Validate dedicated landing-page content before it reaches production.
const { SEO_PAGES } = await import('../src/seoPages.js')
// Keep each landing page's initial HTML metadata and H1 aligned with its SEO content source.
for (const [route, page] of Object.entries(SEO_PAGES)) {
  const sourcePath = resolve(route.slice(1))
  if (!existsSync(sourcePath)) continue
  const html = readFileSync(sourcePath, 'utf8')
  const sourceTitle = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim() || ''
  const sourceDescription = meta(html, 'description', 'content')
  const sourceH1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]*>/g, '').trim() || ''
  if (sourceTitle !== page.title) errors.push(route + ': initial HTML title does not match SEO_PAGES title')
  if (sourceDescription !== page.description) errors.push(route + ': initial HTML description does not match SEO_PAGES description')
  if (sourceH1 !== page.h1) errors.push(route + ': initial HTML H1 does not match SEO_PAGES H1')

  // Check that each dedicated landing page has useful content before JavaScript runs.
  const fallbackMain = html.match(/<main\b[^>]*class=["']pre["'][^>]*>([\s\S]*?)<\/main>/i)?.[1] || ''
  if (!fallbackMain) {
    errors.push(route + ': initial HTML is missing its readable fallback main content')
  } else {
    const fallbackText = fallbackMain
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&nbsp;/g, ' ')
      .replace(/&#39;/g, "'")
    const fallbackWords = fallbackText.trim().split(/\s+/u).filter(Boolean)
    if (fallbackWords.length < 150) errors.push(route + ': initial HTML fallback should contain at least 150 useful words')
    if (page.intro && !fallbackText.includes(page.intro)) errors.push(route + ': initial HTML fallback intro does not match SEO_PAGES intro')

    const fallbackLinks = [...fallbackMain.matchAll(/\bhref=["']([^"'#]+)["']/gi)]
      .map((match) => match[1])
      .filter((href) => href.startsWith('/') && !href.startsWith('//'))
    const uniqueFallbackLinks = new Set(fallbackLinks)
    if (uniqueFallbackLinks.size < 2) errors.push(route + ': add at least two contextual internal links to the initial HTML')
    for (const href of uniqueFallbackLinks) {
      const pathname = href.split(/[?#]/)[0]
      const linkedRoute = pathname.endsWith('/') ? pathname : pathname + '/'
      if (!pageRoutes.has(linkedRoute)) errors.push(route + ': initial HTML links to an unaudited internal route: ' + href)
      if (linkedRoute === route.replace(/\.html$/, '/')) errors.push(route + ': initial HTML contains a self-link in its related-tools links')
    }
  }
}

const faqQuestionOwners = new Map()
const primaryKeywordOwners = new Map([['word counter', 'homepage']])
const homepageHtml = readFileSync(resolve('index.html'), 'utf8')
const homepageTitle = homepageHtml.match(/<title>([^<]+)<\/title>/i)?.[1]?.replace(/&amp;/g, '&') || ''
const homepageH1 = homepageHtml.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]*>/g, '').trim() || ''
if (!homepageTitle.toLowerCase().includes('word counter')) errors.push('homepage: primary keyword "word counter" is missing from the title')
if (!homepageH1.toLowerCase().includes('word counter')) errors.push('homepage: primary keyword "word counter" is missing from the H1')
for (const [route, page] of Object.entries(SEO_PAGES)) {
  const label = route.slice(1).replace('.html', '')
  const normalizedKeyword = String(page.keyword || '').trim().toLowerCase()
  if (!normalizedKeyword) errors.push(label + ': primary keyword is missing')
  else if (primaryKeywordOwners.has(normalizedKeyword)) errors.push(label + ': duplicate primary keyword also targeted by ' + primaryKeywordOwners.get(normalizedKeyword))
  else primaryKeywordOwners.set(normalizedKeyword, label)
  if (!page.keyword || !page.title.toLowerCase().includes(page.keyword.toLowerCase())) errors.push(label + ': primary keyword is missing from the SEO title')
  if (!page.h1 || !page.h1.toLowerCase().includes(page.keyword.toLowerCase())) warnings.push(label + ': primary keyword is not present in the H1')
  const bodyWords = String(page.body || '').trim().split(/\s+/u).filter(Boolean)
  if (bodyWords.length < 70) errors.push(label + ': landing-page body should contain at least 70 useful words')
  if (!Array.isArray(page.tips) || page.tips.length < 3 || page.tips.some((tip) => String(tip).trim().length < 12)) {
    errors.push(label + ': add at least three practical, descriptive usage tips')
  }
  if (!Array.isArray(page.faq) || page.faq.length < 3) {
    errors.push(label + ': add at least three useful page-specific FAQs')
    continue
  }
  for (const [question, answer] of page.faq) {
    const normalizedQuestion = String(question || '').trim().toLowerCase()
    if (!normalizedQuestion || !answer || String(answer).trim().length < 40) {
      errors.push(label + ': FAQ question or answer is missing or too short')
      continue
    }
    if (faqQuestionOwners.has(normalizedQuestion)) errors.push(label + ': duplicate FAQ question also used by ' + faqQuestionOwners.get(normalizedQuestion))
    else faqQuestionOwners.set(normalizedQuestion, label)
  }
}

if (errors.length) {
  console.error('SEO audit failed:')
  for (const error of errors) console.error(`- ${error}`)
  for (const warning of warnings) console.warn(`WARN - ${warning}`)
  process.exitCode = 1
} else {
  console.log(`SEO audit passed: ${pages.length} pages checked for unique titles/descriptions/canonicals, indexing directives, social metadata, sitemap coverage and JSON-LD validity.`)
  for (const warning of warnings) console.warn(`WARN - ${warning}`)
}
