import { readFileSync } from 'node:fs'

const app = readFileSync('src/App.jsx', 'utf8')
const worker = readFileSync('worker.js', 'utf8')
const checks = [
  ['PDF, Word, Excel and image formats remain accepted', app.includes('.pdf') && app.includes('.docx') && app.includes('.xlsx') && app.includes('.png') && app.includes('.tiff')],
  ['PDF.js native text extraction remains enabled', app.includes("await import('pdfjs-dist/legacy/build/pdf.mjs')") && app.includes('page.getTextContent()') && app.includes('reconstructPdfPageText(content.items, page.getViewport({ scale: 1 }).width)')],
  ['Selectable PDF pages bypass OCR', app.includes('if (!finalPageText.trim())') && app.indexOf('reconstructPdfPageText(content.items, page.getViewport({ scale: 1 }).width)') < app.indexOf('if (!finalPageText.trim())')],
  ['Image-only PDF pages use English OCR', app.includes('finalPageText = await recognizeEnglishImage(canvas)')],
  ['PDF table column gaps retain tab-separated layout', app.includes('if (line && gap > 26)')],
  ['Image uploads use English OCR', app.includes('extractedText = await recognizeEnglishImage(canvas)')],
  ['Office documents use the slim dynamic parser', app.includes("await import('officeparser/slim')") && app.includes('OfficeParser.parseOffice(file, { extractAttachments: true })')],
  ['Plain-text formats still use FileReader', app.includes('new FileReader()')],
  ['File processing retains error handling and cleanup', app.includes('catch (error)') && app.includes('setIsProcessing(false)')],
]
const failures = checks.filter(([, passed]) => !passed).map(([label]) => label)
if (/recognizeUrduPage|urdu-ocr|Urdu OCR|Nastaleeq OCR/i.test(app + worker)) failures.push('Urdu OCR implementation and endpoint are removed')
for (const [label, passed] of checks) console.log((passed ? 'PASS: ' : 'FAIL: ') + label)
if (failures.length) {
  for (const failure of failures) if (!checks.some(([label]) => label === failure)) console.error('FAIL: ' + failure)
  process.exitCode = 1
} else {
  console.log('File-processing source checks passed (' + checks.length + ' checks).')
  console.log('These source checks do not replace real browser tests with PDF/DOCX/XLSX fixtures.')
}
