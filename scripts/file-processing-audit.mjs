import { readFileSync } from 'node:fs'

const app = readFileSync('src/App.jsx', 'utf8')
const failures = []
const checks = [
  ['File picker accepts PDF files', /accept="[^"]*\.pdf/],
  ['File picker accepts Word and Excel files', /accept="[^"]*\.docx[^"]*\.xlsx/],
  ['File picker accepts image files', /accept="[^"]*\.png[^"]*\.tiff/],
  ['PDF processing branch remains ahead of OfficeParser branch', /if \(isPdf\)[\s\S]*?await import\('pdfjs-dist\/legacy\/build\/pdf\.mjs'\)[\s\S]*?else if \(imageExtensions\.includes\(extension\)\)[\s\S]*?else if \(officeExtensions\.includes\(extension\)\)/],
  ['PDF.js worker asset remains configured', /GlobalWorkerOptions\.workerSrc\s*=\s*pdfWorkerUrl/],
  ['PDF text extraction remains enabled', /page\.getTextContent\(\)/],
  ['Urdu Unicode and legacy-font detection remain present', /hasUrdu[\s\S]*?hasCorruptGlyphs[\s\S]*?hasUrduFont/],
  ['Scanned PDF pages still use the Urdu OCR service', /const ocrText\s*=\s*await recognizeUrduPage\(canvas\)/],
  ['Corrupt PDF glyphs always trigger OCR, even on mixed Urdu pages', /const needsOcr\s*=\s*hasCorruptGlyphs \|\|/],
  ['Unreadable OCR output is rejected instead of silently restored', /OCR returned empty or unreadable text/],
  ['Failed legacy Urdu OCR pages are reported to the user', /failedOcrPages\.push\(pageNumber\)[\s\S]*?Urdu OCR could not read PDF page/],
  ['Image uploads still use Urdu OCR', /else if \(imageExtensions\.includes\(extension\)\)[\s\S]*?recognizeUrduPage\(canvas\)/],
  ['Urdu OCR endpoint remains configured', /fetch\('\/api\/urdu-ocr'/],
  ['Office documents still use the slim dynamic parser', /await import\('officeparser\/slim'\)[\s\S]*?OfficeParser\.parseOffice\(file/],
  ['Plain-text formats still use FileReader', /FileReader\(\)/],
  ['File processing still has error handling and UI cleanup', /catch \(error\)[\s\S]*?finally \{[\s\S]*?setIsProcessing\(false\)/],
]
for (const [label, pattern] of checks) {
  if (pattern.test(app)) console.log('PASS: ' + label)
  else failures.push(label)
}
if (failures.length) {
  for (const failure of failures) console.error('FAIL: ' + failure)
  process.exitCode = 1
} else {
  console.log('File-processing source regression checks passed (' + checks.length + ' checks).')
  console.log('Note: these are source-level safeguards, not real browser/file-fixture OCR tests.')
}
