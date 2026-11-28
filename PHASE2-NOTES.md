# Countzy – Phase 2 notes (homepage audit)

## 1. Keyword placement (homepage)
No SEMrush numbers are used here. Add them from your master prompt when you share it.

| Phrase | Where it appears |
|---|---|
| word counter free (primary) | Title (at the start), meta description (at the start), intro paragraph in "How it works" |
| free word counter online | H1 |
| count words / characters / sentences / paragraphs | meta description, hero text, "What this tool counts" |
| count words online | intro paragraph |
| word counter | H2s, FAQ questions, how-to heading |

Rules followed: one H1, primary phrase in title + meta + body, no repeated stuffing. Removed the awkward phrases "word count counter" and "count number of words online".
Title = 61 characters, meta description = 140 characters (both inside normal display limits).

## 2. Cannibalization check
- Tabs renamed from "Word Counter / Character Counter / Sentence Counter" to "Words / Characters / Sentences". The old names matched the exact keywords that future pages should own (character counter, sentence counter).
- Homepage owns: word counter free / free word counter online. Do NOT reuse these as the main H1 on another page.
- Future pages (e.g. /essay-word-counter) must use their own title, H1 and main phrase. Each page should have one main keyword only.
- Re-check this table after you share the master prompt keyword list.

## 3. Internal-link plan
- Homepage links only to pages that exist (today: its own sections).
- When a page goes live, add it in this order: (1) header nav, (2) one link in the "What this tool counts" section with descriptive text, such as "essay word counter", (3) footer.
- Each new page links back to the homepage using the text "word counter".
- Tabs (Words / Characters / Sentences) become real links to /word-counter-style pages only in Phase 3 when those pages exist.
- Link text must describe the target page. Never use "click here".

## 4. Images and alt text
- Logo: `alt="Countzy – home"` (the link has no other text). Fallback mark: `alt=""` plus hidden text.
- Social image: public/og-image.png (1200×630) with `og:image:alt`.
- No other content images exist, so there is nothing else to describe. Decorative icons use `aria-hidden`.
- Add `width` and `height` to the logo in App.jsx once your real logo size is known (prevents layout shift).

## 5. Core Web Vitals (checked by build, not by a live browser)
- JavaScript 151 kB (49 kB gzipped), CSS 4.5 kB (1.6 kB gzipped); no external fonts, no third-party scripts.
- Static heading + intro paragraph in index.html is the first thing the browser paints (fast LCP, and search engines see the H1 without running JavaScript).
- Theme is set before first paint (no dark-mode flash).
- Open risks: logo without width, small shift when the static text is replaced by the app. A real fix is build-time prerendering (Phase 8).
- Test on the live site with PageSpeed Insights and send me the scores.

## 6. Known counting rules
- Words: separated by whitespace; must contain a letter or number. Chinese/Japanese (no spaces) are not accurate.
- Characters: real characters (an emoji = 1).
- Sentences: . ! ? … ۔ ؟ ; abbreviations like Dr., e.g. and numbers like 3.5 do not end a sentence.
- Paragraphs: every non-empty line (like Word).
- Google FAQ rich results are now shown only for some government and health sites, so the FAQ markup will probably not create a rich result. It is harmless, and the visible FAQ is still useful to readers.
