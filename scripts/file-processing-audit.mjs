import { readFileSync } from 'node:fs'

const app = readFileSync('src/App.jsx', 'utf8')
const worker = readFileSync('worker.js', 'utf8')
const failures = []
const checks = [
  ['PDF, Word, Excel and image file types remain accepted', /accept="[^"]*\\.pdf[^"]*\\.docx[^"]*\\.xlsx[^"]*\\.png[^"]*\\.tiff/],
  ['PDF processing uses PDF.js native text extraction', /if \\(isPdf\\)[\\s\\S]*?await import\\('pdfjs-dist\\/legacy\\/build\\/pdf\\.mjs'\\)[\\s\\S]*?page\\.getTextContent\\(\\)/],
  ['Selectable PDF pages bypass OCR', /page\\.getTextContent\\(\\)[\\s\\S]*?reconstructPdfPageText\\(content\\.items\\)[\\s\\S]*?if \\(!finalPageText\\.trim\\(\\)\\)/],
  ['Only image-only PDF pages use English OCR', /if \\(!finalPageText\\.trim\\(\\)\\)[\\s\\S]*?recognizeEnglishImage\\(canvas\\)/],
  ['PDF column gaps retain tab separators', /if \\(line && gap > 26\\) line \\+= '\\\\t'/],
  ['Image uploads use English OCR', /recognizeEnglishImage\\(canvas\\)/],
  ['Office documents use the slim dynamic parser', /await import\\('officeparser\\/slim'\\)[\\s\\S]*?OfficeParser\\.parseOffice\\(file/],
  ['Office parser does not enable OCR', /OfficeParser\\.parseOffice\\(file, \\{ extractAttachments: true \\}\\)/],
  ['Plain-text formats still use FileReader', /FileReader\\(\\)/],
  ['File processing retains error handling and cleanup', /catch \\(error\\)[\\s\\S]*?finally \\{[\\s\\S]*?setIsProcessing\\(false\\)/],
]
for (const [label, pattern] of checks) {
  if (pattern.test(app)) console.log('PASS: ' + label)
  else failures.push(label)
}
if (/recognizeUrduPage|urdu-ocr|Urdu OCR|Nastaleeq OCR/i.test(app + worker)) failures.push('Urdu OCR implementation and endpoint are removed')
if (failures.length) {
  for (const failure of failures) console.error('FAIL: ' + failure)
  process.exitCode = 1
} else {
  console.log('File-processing source checks passed (' + checks.length + ' checks).')
  console.log('These source checks do not replace real browser tests with PDF/DOCX/XLSX fixtures.')
}
