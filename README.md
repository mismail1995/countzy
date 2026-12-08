# Countzy

**Free online word counter and writing tools** to analyze text quickly and easily.

🌐 **Live website:** https://countzy.mismailfgei2015.workers.dev/

Countzy is a browser-based text analysis toolkit for writers, students, editors, and anyone who wants a quick overview of their text.

## Features

- Count words and characters.
- Count sentences and paragraphs.
- Estimate reading time.
- Use dedicated pages for common text-counting tasks.
- Responsive interface for desktop and mobile devices.

## Online tools

| Tool | Page |
| --- | --- |
| Free Online Word Counter | [Homepage](https://countzy.mismailfgei2015.workers.dev/) |
| Essay Word Counter | [/essay-word-counter/](https://countzy.mismailfgei2015.workers.dev/essay-word-counter/) |
| Sentence Counter | [/sentence-counter/](https://countzy.mismailfgei2015.workers.dev/sentence-counter/) |
| Character Counter | [/character-counter/](https://countzy.mismailfgei2015.workers.dev/character-counter/) |
| Reading Time Calculator | [/read-time-calculator/](https://countzy.mismailfgei2015.workers.dev/read-time-calculator/) |

## Built with

- React
- JavaScript
- Vite
- CSS
- PDF.js, OfficeParser, and Tesseract.js for document-related processing

## Run locally

### Requirements

- Node.js (use a supported LTS version)
- npm

### Setup

1. Clone this repository:
   `git clone https://github.com/mismail1995/countzy.git`
2. Open the project folder:
   `cd countzy`
3. Install dependencies:
   `npm install`
4. Start the development server:
   `npm run dev`
5. Create a production build:
   `npm run build`

To preview the production build locally, run:

`npm run preview`

## Project checks

The repository includes scripts for checking key parts of the project:

| Command | Purpose |
| --- | --- |
| `npm test` | Counter tests |
| `npm run seo:check` | SEO audit |
| `npm run perf:check` | Performance audit |
| `npm run deployment:check` | Production deployment-file checks |
| `npm run file:check` | File-processing audit |
| `npm run a11y:check` | Static accessibility checks |

## Deployment notes

The production build is generated in the `dist/` directory. The sitemap is available at `/sitemap.xml`.

For Apache-based hosting, keep `public/.htaccess` in the deployed public output so the clean SEO routes can resolve correctly.

## Contributing

Suggestions, bug reports, and improvements are welcome. Please open an issue in this repository to discuss a proposed change.

## License

No license has been specified for this repository yet. Please contact the repository owner before reusing or distributing this project's code.
