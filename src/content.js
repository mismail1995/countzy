// Shared text used by the page AND by the search-engine data (JSON-LD) in index.html.
// Edit the FAQ here only. The build copies it into index.html automatically,
// so the visible FAQ and the FAQ data for Google can never drift apart.

export const WPM = 238

export const FAQ = [
  [
    'How does this word counter count words?',
    'Countzy uses your browser’s Unicode-aware word segmentation to count words. Spaces and line breaks usually separate words; hyphenated compounds such as “well-known” may count as more than one word depending on browser segmentation. Stand-alone symbols such as “–” or “&” are not counted.',
  ],
  [
    'How are sentences counted?',
    'A sentence ends at a period, question mark, exclamation mark, or the Urdu full stop (۔) and question mark (؟). Common abbreviations such as “Dr.” and “e.g.” and decimal numbers such as 3.5 do not end a sentence. Rules differ between tools, so treat the sentence count as a close estimate.',
  ],
  [
    'Is my text saved or uploaded?',
    'Text that you type or paste into the counter is analyzed in your browser. Supported document text is extracted in your browser. Scanned image recognition is limited to English and may process the page image using the browser-based OCR engine. Do not upload confidential or sensitive documents unless you are comfortable with the applicable processing.',
  ],
  [
    'How is reading time estimated?',
    `We divide your word count by ${WPM} words per minute, a commonly used average for adult silent reading. Your own pace may differ.`,
  ],
  [
    'Does it work with Chinese, Japanese, Urdu, Arabic and other languages?',
    'Yes. Countzy uses Unicode-aware word and sentence segmentation through your browser where supported. It automatically detects a likely language from the text’s writing system, including languages such as Urdu, Arabic, Chinese and Japanese. Mixed-language passages may be estimated using the dominant detected script, and results can vary by browser. There is currently no manual text-language selector.',
  ],
  [
    'Can I check characters without spaces?',
    'Yes. Countzy shows the total character count including whitespace and a separate count with whitespace removed. Different platforms may treat line breaks and emoji sequences differently, so use the destination platform’s own counter for final submission.',
  ],
  [
    'Can I use Countzy on a phone?',
    'Yes. Countzy is designed to work in modern mobile, tablet and desktop browsers. Open the page, type or paste your text, and review the statistics as you edit.',
  ],
  [
    'Can I upload a PDF or Word document?',
    'Countzy supports text extraction from several document formats in your browser. The result can differ when a document contains scanned pages, complex tables, multiple columns or unusual fonts. Always compare extracted text with the original document before relying on it.',
  ],
]
