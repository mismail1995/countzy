import { useEffect, useMemo, useRef, useState } from 'react'
import { FAQ } from './content.js'
import { SEO_PAGES } from './seoPages.js'
import { analyze, formatReading } from './counter.js'
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.mjs?url'
import LogoMark from './components/LogoMark.jsx'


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
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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

const PILLS = ['Instant results', 'Private text processing', 'Free, no signup']

const FEATURES = [
  ['Instant results', 'Counts update in real time as you type or paste.'],
  ['100% free', 'No signup, no limits and no hidden fees.'],
  ['Privacy-conscious processing', 'Text in supported documents is extracted in your browser. Image recognition is available for English text.'],
  ['Works everywhere', 'Phone, tablet or desktop, with nothing to install.'],
]

const n = (v) => v.toLocaleString('en-US')

async function recognizeEnglishImage(sourceCanvas) {
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('eng')
  try {
    const result = await worker.recognize(sourceCanvas)
    return String(result.data?.text || '').trim()
  } finally {
    await worker.terminate()
  }
}

const LANGUAGES = [
  ['auto','🌐','Auto Detect','auto'],['en','🇺🇸','English','ltr'],['ur','🇵🇰','اردو','rtl'],['ar','🇸🇦','العربية','rtl'],
  ['es','🇪🇸','Español','ltr'],['fr','🇫🇷','Français','ltr'],['de','🇩🇪','Deutsch','ltr'],
  ['hi','🇮🇳','हिन्दी','ltr'],['zh','🇨🇳','中文','ltr']
]
const DICT = {
 en:{home:'Free Word Counter Online',essay:'Essay Counter',sentence:'Sentence Counter',character:'Character Counter',reading:'Reading Time',blog:'How it works',contact:'Contact Us',hero:'Free Word Counter Online',intro:'Paste or type your text to count words, characters, sentences and paragraphs, check word frequency, and estimate reading time. Free to use on desktop and mobile.',instant:'Instant Results',free:'100% Free',privacy:'Your Privacy Matters',world:'Works Worldwide',select:'Select Language',auto:'Auto Detect',placeholder:'Start typing or paste your text here...',upload:'Upload File',copy:'Copy Text',clear:'Clear',download:'Download',words:'Words',chars:'Characters',nospace:'No spaces',sentences:'Sentences',paragraphs:'Paragraphs',lines:'Lines',spaces:'Spaces',caps:'Capital Letters',small:'Small Letters',time:'Reading Time',density:'Top 5 Word Density',empty:'Your most-used words will appear here as you type.',why:'Why use this free word counter',how:'A simple word counter for essays, emails and reports',howto:'How to use the word counter',faq:'Word counter questions',footer:'Free online text tools.',private:'Private. Fast. Accurate. Always.',privateText:'Typed or uploaded document text is processed in your browser.'},
 ur:{home:'ہوم',essay:'مضمون کاؤنٹر',sentence:'جملوں کا کاؤنٹر',character:'حروف کا کاؤنٹر',reading:'مطالعے کا وقت',blog:'بلاگ',contact:'رابطہ',hero:'مفت آن لائن ورڈ کاؤنٹر',intro:'الفاظ، حروف اور مزید اعدادوشمار تیزی سے اور درست گنیں۔',instant:'فوری نتائج',free:'بالکل مفت',privacy:'آپ کی رازداری اہم ہے',world:'دنیا بھر میں دستیاب',select:'زبان منتخب کریں',auto:'خودکار شناخت',placeholder:'یہاں اپنا متن لکھیں یا پیسٹ کریں...',upload:'فائل اپ لوڈ',copy:'متن کاپی کریں',clear:'صاف کریں',download:'ڈاؤن لوڈ',words:'الفاظ',chars:'حروف',nospace:'اسپیس کے بغیر',sentences:'جملے',paragraphs:'پیراگراف',lines:'لائنیں',spaces:'اسپیس',caps:'بڑے حروف',small:'چھوٹے حروف',time:'مطالعے کا وقت',density:'زیادہ استعمال ہونے والے 5 الفاظ',empty:'آپ کے زیادہ استعمال ہونے والے الفاظ یہاں نظر آئیں گے۔',why:'یہ ورڈ کاؤنٹر کیوں استعمال کریں؟',how:'مضامین، ای میلز اور رپورٹس کے لیے آسان ورڈ کاؤنٹر',howto:'ورڈ کاؤنٹر استعمال کرنے کا طریقہ',faq:'ورڈ کاؤنٹر سے متعلق سوالات',footer:'مفت آن لائن ٹیکسٹ ٹولز۔',private:'محفوظ، تیز اور درست',privateText:'Typed or uploaded document text is processed in your browser.'},
 ar:{home:'الرئيسية',essay:'عداد المقالات',sentence:'عداد الجمل',character:'عداد الأحرف',reading:'وقت القراءة',blog:'المدونة',contact:'اتصل بنا',hero:'عداد الكلمات المجاني عبر الإنترنت',intro:'احسب الكلمات والأحرف والمزيد بسرعة ودقة وسهولة.',instant:'نتائج فورية',free:'مجاني تمامًا',privacy:'خصوصيتك مهمة',world:'يعمل حول العالم',select:'اختر اللغة',auto:'كشف تلقائي',placeholder:'ابدأ الكتابة أو الصق النص هنا...',upload:'رفع ملف',copy:'نسخ النص',clear:'مسح',download:'تنزيل',words:'الكلمات',chars:'الأحرف',nospace:'بدون مسافات',sentences:'الجمل',paragraphs:'الفقرات',lines:'الأسطر',spaces:'المسافات',caps:'أحرف كبيرة',small:'أحرف صغيرة',time:'وقت القراءة',density:'أكثر 5 كلمات تكرارًا',empty:'ستظهر الكلمات الأكثر استخدامًا هنا أثناء الكتابة.',why:'لماذا تستخدم عداد الكلمات المجاني؟',how:'عداد كلمات بسيط للمقالات والبريد والتقارير',howto:'كيفية استخدام عداد الكلمات',faq:'أسئلة حول عداد الكلمات',footer:'أدوات نصية مجانية عبر الإنترنت.',private:'خاص وسريع ودقيق دائمًا',privateText:'Typed or uploaded document text is processed in your browser.'},
 es:{home:'Inicio',essay:'Contador de ensayos',sentence:'Contador de frases',character:'Contador de caracteres',reading:'Tiempo de lectura',blog:'Blog',contact:'Contacto',hero:'Contador de palabras gratis online',intro:'Cuenta palabras, caracteres y más con una herramienta rápida, precisa y fácil de usar.',instant:'Resultados instantáneos',free:'100 % gratis',privacy:'Tu privacidad importa',world:'Funciona en todo el mundo',select:'Seleccionar idioma',auto:'Detección automática',placeholder:'Escribe o pega tu texto aquí...',upload:'Subir archivo',copy:'Copiar texto',clear:'Borrar',download:'Descargar',words:'Palabras',chars:'Caracteres',nospace:'Sin espacios',sentences:'Oraciones',paragraphs:'Párrafos',lines:'Líneas',spaces:'Espacios',caps:'Mayúsculas',small:'Minúsculas',time:'Tiempo de lectura',density:'5 palabras más frecuentes',empty:'Tus palabras más usadas aparecerán aquí.',why:'Por qué usar este contador de palabras gratis',how:'Un contador sencillo para ensayos, correos e informes',howto:'Cómo usar el contador de palabras',faq:'Preguntas sobre el contador',footer:'Herramientas de texto online gratuitas.',private:'Privado. Rápido. Preciso. Siempre.',privateText:'Typed or uploaded document text is processed in your browser.'},
 fr:{home:'Accueil',essay:'Compteur de dissertations',sentence:'Compteur de phrases',character:'Compteur de caractères',reading:'Temps de lecture',blog:'Blog',contact:'Contact',hero:'Compteur de mots gratuit en ligne',intro:'Comptez mots, caractères et plus avec un outil rapide, précis et facile.',instant:'Résultats instantanés',free:'100 % gratuit',privacy:'Votre confidentialité compte',world:'Disponible partout',select:'Choisir la langue',auto:'Détection automatique',placeholder:'Saisissez ou collez votre texte ici...',upload:'Importer un fichier',copy:'Copier le texte',clear:'Effacer',download:'Télécharger',words:'Mots',chars:'Caractères',nospace:'Sans espaces',sentences:'Phrases',paragraphs:'Paragraphes',lines:'Lignes',spaces:'Espaces',caps:'Majuscules',small:'Minuscules',time:'Temps de lecture',density:'Top 5 des mots fréquents',empty:'Vos mots les plus utilisés apparaîtront ici.',why:'Pourquoi utiliser ce compteur de mots gratuit',how:'Un compteur simple pour essais, e-mails et rapports',howto:'Comment utiliser le compteur',faq:'Questions sur le compteur',footer:'Outils de texte gratuits en ligne.',private:'Privé. Rapide. Précis. Toujours.',privateText:'Typed or uploaded document text is processed in your browser.'},
 de:{home:'Startseite',essay:'Aufsatzzähler',sentence:'Satzzähler',character:'Zeichenzähler',reading:'Lesezeit',blog:'Blog',contact:'Kontakt',hero:'Kostenloser Online-Wortzähler',intro:'Zählen Sie Wörter, Zeichen und mehr schnell, genau und einfach.',instant:'Sofortige Ergebnisse',free:'100 % kostenlos',privacy:'Ihre Privatsphäre zählt',world:'Weltweit nutzbar',select:'Sprache auswählen',auto:'Automatisch erkennen',placeholder:'Text hier eingeben oder einfügen...',upload:'Datei hochladen',copy:'Text kopieren',clear:'Leeren',download:'Herunterladen',words:'Wörter',chars:'Zeichen',nospace:'Ohne Leerzeichen',sentences:'Sätze',paragraphs:'Absätze',lines:'Zeilen',spaces:'Leerzeichen',caps:'Großbuchstaben',small:'Kleinbuchstaben',time:'Lesezeit',density:'Top 5 Wortdichte',empty:'Häufig verwendete Wörter erscheinen hier.',why:'Warum diesen kostenlosen Wortzähler nutzen?',how:'Einfacher Wortzähler für Aufsätze, E-Mails und Berichte',howto:'So verwenden Sie den Wortzähler',faq:'Fragen zum Wortzähler',footer:'Kostenlose Online-Textwerkzeuge.',private:'Privat. Schnell. Genau. Immer.',privateText:'Typed or uploaded document text is processed in your browser.'},
 hi:{home:'होम',essay:'निबंध काउंटर',sentence:'वाक्य काउंटर',character:'अक्षर काउंटर',reading:'पढ़ने का समय',blog:'ब्लॉग',contact:'संपर्क करें',hero:'मुफ़्त ऑनलाइन वर्ड काउंटर',intro:'शब्दों और अक्षरों की तेज़ और सटीक गिनती करें।',instant:'तुरंत परिणाम',free:'पूरी तरह मुफ़्त',privacy:'आपकी गोपनीयता महत्वपूर्ण है',world:'दुनिया भर में काम करता है',select:'भाषा चुनें',auto:'स्वचालित पहचान',placeholder:'यहाँ अपना टेक्स्ट लिखें या पेस्ट करें...',upload:'फ़ाइल अपलोड',copy:'टेक्स्ट कॉपी',clear:'साफ़ करें',download:'डाउनलोड',words:'शब्द',chars:'अक्षर',nospace:'स्पेस के बिना',sentences:'वाक्य',paragraphs:'अनुच्छेद',lines:'पंक्तियाँ',spaces:'स्पेस',caps:'बड़े अक्षर',small:'छोटे अक्षर',time:'पढ़ने का समय',density:'शीर्ष 5 शब्द',empty:'आपके सबसे अधिक उपयोग किए गए शब्द यहाँ दिखेंगे।',why:'इस मुफ़्त वर्ड काउंटर का उपयोग क्यों करें',how:'निबंध, ईमेल और रिपोर्ट के लिए आसान वर्ड काउंटर',howto:'वर्ड काउंटर का उपयोग कैसे करें',faq:'वर्ड काउंटर के सवाल',footer:'मुफ़्त ऑनलाइन टेक्स्ट टूल।',private:'निजी। तेज़। सटीक। हमेशा।',privateText:'Typed or uploaded document text is processed in your browser.'},
 zh:{home:'首页',essay:'论文字数统计',sentence:'句子计数器',character:'字符计数器',reading:'阅读时间',blog:'博客',contact:'联系我们',hero:'免费在线字数统计工具',intro:'快速、准确、轻松地统计单词、字符等内容。',instant:'即时结果',free:'完全免费',privacy:'隐私至关重要',world:'全球适用',select:'选择语言',auto:'自动检测',placeholder:'在此输入或粘贴文本...',upload:'上传文件',copy:'复制文本',clear:'清除',download:'下载',words:'单词',chars:'字符',nospace:'不含空格',sentences:'句子',paragraphs:'段落',lines:'行数',spaces:'空格',caps:'大写字母',small:'小写字母',time:'阅读时间',density:'前五个高频词',empty:'常用词语将在输入时显示。',why:'为什么使用免费字数统计工具',how:'适用于论文、邮件和报告的简单字数统计工具',howto:'如何使用字数统计工具',faq:'字数统计常见问题',footer:'免费在线文本工具。',private:'私密、快速、准确。',privateText:'Typed or uploaded document text is processed in your browser.'}
}

const EXTRA = {
 en:{privateTitle:'Privacy-conscious',safe:'Your data is safe',fast:'Super Fast',instant:'Instant results',accurate:'Accurate',accuracy:'Highly accurate counting',signup:'No Sign Up',registration:'No registration required',secure:'Secure & Safe',privacyFirst:'Your privacy comes first',why:'Why use this free word counter',how:'A simple word counter for essays, emails and reports',howto:'How to use the word counter',what:'What this tool counts',faq:'Word counter questions',empty:'Your most-used words will appear here as you type.',benefits:['Counts update in real time as you type or paste.','No signup, no limits and no hidden fees.','Typed or uploaded document text is processed in your browser.','Phone, tablet or desktop, with nothing to install.'],tips:['Type or paste your text into the box.','Read your counts, which update as you type.','Copy the text, download it as a TXT file, or clear the box and start again.'],footer:'Free online text tools.'},
 ur:{privateTitle:'متن کی رازداری',safe:'آپ کا ڈیٹا محفوظ ہے',fast:'انتہائی تیز',instant:'فوری نتائج',accurate:'درست',accuracy:'انتہائی درست گنتی',signup:'سائن اپ کی ضرورت نہیں',registration:'رجسٹریشن ضروری نہیں',secure:'محفوظ اور قابلِ اعتماد',privacyFirst:'آپ کی رازداری ہماری ترجیح ہے',why:'یہ مفت ورڈ کاؤنٹر کیوں استعمال کریں؟',how:'مضامین، ای میلز اور رپورٹس کے لیے آسان ورڈ کاؤنٹر',howto:'ورڈ کاؤنٹر استعمال کرنے کا طریقہ',what:'یہ ٹول کیا شمار کرتا ہے؟',faq:'ورڈ کاؤنٹر سے متعلق سوالات',empty:'آپ کے زیادہ استعمال ہونے والے الفاظ ٹائپ کرتے ہی یہاں نظر آئیں گے۔',benefits:['ٹائپ یا پیسٹ کرتے ہی گنتی فوری اپ ڈیٹ ہوتی ہے۔','کوئی سائن اپ نہیں، کوئی حد نہیں اور کوئی پوشیدہ فیس نہیں۔','ٹائپ یا پیسٹ کیا گیا متن آپ کے براؤزر میں شمار ہوتا ہے۔ اسکین شدہ تصاویر کے لیے متن کی شناخت صرف انگریزی میں آپ کے براؤزر میں ہوتی ہے۔','موبائل، ٹیبلٹ اور کمپیوٹر پر بغیر انسٹالیشن کے استعمال کریں۔'],tips:['اپنا متن باکس میں لکھیں یا پیسٹ کریں۔','گنتی دیکھیں؛ یہ ٹائپ کرتے ہی اپ ڈیٹ ہوتی ہے۔','متن کاپی کریں، TXT فائل ڈاؤن لوڈ کریں یا باکس صاف کرکے دوبارہ شروع کریں۔'],footer:'مفت آن لائن ٹیکسٹ ٹولز۔'},
 ar:{privateTitle:'معالجة النص',safe:'بياناتك آمنة',fast:'سريع جدًا',instant:'نتائج فورية',accurate:'دقيق',accuracy:'عدّ عالي الدقة',signup:'لا حاجة للتسجيل',registration:'لا يلزم إنشاء حساب',secure:'آمن ومحمي',privacyFirst:'خصوصيتك أولويتنا',why:'لماذا تستخدم عداد الكلمات المجاني؟',how:'عداد كلمات بسيط للمقالات والبريد والتقارير',howto:'كيفية استخدام عداد الكلمات',what:'ما الذي تحسبه هذه الأداة؟',faq:'أسئلة حول عداد الكلمات',empty:'ستظهر الكلمات الأكثر استخدامًا هنا أثناء الكتابة.',benefits:['تتحدث النتائج فور الكتابة أو اللصق.','لا تسجيل ولا حدود ولا رسوم خفية.','تتم عملية العد في متصفحك ولا يتم رفع النص.','يعمل على الهاتف والجهاز اللوحي والكمبيوتر دون تثبيت.'],tips:['اكتب النص أو الصقه في المربع.','شاهد النتائج التي تتحدث أثناء الكتابة.','انسخ النص أو نزّله كملف TXT أو امسح المربع للبدء من جديد.'],footer:'أدوات نصية مجانية عبر الإنترنت.'},
 es:{privateTitle:'Procesamiento claro',safe:'Tus datos están seguros',fast:'Muy rápido',instant:'Resultados instantáneos',accurate:'Preciso',accuracy:'Conteo muy preciso',signup:'Sin registro',registration:'No necesitas registrarte',secure:'Seguro y protegido',privacyFirst:'Tu privacidad es lo primero',why:'Por qué usar este contador de palabras gratis',how:'Un contador sencillo para ensayos, correos e informes',howto:'Cómo usar el contador de palabras',what:'Qué cuenta esta herramienta',faq:'Preguntas sobre el contador',empty:'Tus palabras más usadas aparecerán aquí mientras escribes.',benefits:['El conteo se actualiza al escribir o pegar texto.','Sin registro, límites ni cargos ocultos.','El conteo se realiza en tu navegador; el texto no se carga.','Funciona en móviles, tabletas y ordenadores sin instalar nada.'],tips:['Escribe o pega tu texto en el cuadro.','Consulta el conteo, que se actualiza mientras escribes.','Copia el texto, descárgalo como TXT o limpia el cuadro para empezar de nuevo.'],footer:'Herramientas de texto online gratuitas.'},
 fr:{privateTitle:'Traitement transparent',safe:'Vos données sont protégées',fast:'Très rapide',instant:'Résultats instantanés',accurate:'Précis',accuracy:'Comptage très précis',signup:'Sans inscription',registration:'Aucune inscription requise',secure:'Sûr et sécurisé',privacyFirst:'Votre confidentialité est notre priorité',why:'Pourquoi utiliser ce compteur de mots gratuit',how:'Un compteur simple pour essais, e-mails et rapports',howto:'Comment utiliser le compteur',what:'Ce que cet outil compte',faq:'Questions sur le compteur',empty:'Vos mots les plus utilisés apparaîtront ici pendant la saisie.',benefits:['Le comptage se met à jour pendant la saisie ou le collage.','Sans inscription, sans limite et sans frais cachés.','Le comptage se fait dans votre navigateur ; le texte n’est pas envoyé.','Fonctionne sur mobile, tablette et ordinateur sans installation.'],tips:['Saisissez ou collez votre texte dans la zone.','Consultez les résultats qui se mettent à jour pendant la saisie.','Copiez le texte, téléchargez-le en TXT ou effacez la zone pour recommencer.'],footer:'Outils de texte gratuits en ligne.'},
 de:{privateTitle:'Transparente Verarbeitung',safe:'Ihre Daten sind sicher',fast:'Blitzschnell',instant:'Sofortige Ergebnisse',accurate:'Genau',accuracy:'Sehr genaue Zählung',signup:'Keine Anmeldung',registration:'Keine Registrierung erforderlich',secure:'Sicher und geschützt',privacyFirst:'Ihre Privatsphäre hat Vorrang',why:'Warum diesen kostenlosen Wortzähler nutzen?',how:'Einfacher Wortzähler für Aufsätze, E-Mails und Berichte',howto:'So verwenden Sie den Wortzähler',what:'Was dieses Tool zählt',faq:'Fragen zum Wortzähler',empty:'Ihre meistverwendeten Wörter erscheinen hier während der Eingabe.',benefits:['Die Zählung wird beim Tippen oder Einfügen sofort aktualisiert.','Keine Anmeldung, keine Limits und keine versteckten Gebühren.','Die Zählung erfolgt im Browser; Ihr Text wird nicht hochgeladen.','Funktioniert auf Smartphone, Tablet und Desktop ohne Installation.'],tips:['Geben Sie Ihren Text ein oder fügen Sie ihn in das Feld ein.','Die Zählergebnisse werden während der Eingabe aktualisiert.','Kopieren Sie den Text, laden Sie ihn als TXT herunter oder leeren Sie das Feld.'],footer:'Kostenlose Online-Textwerkzeuge.'},
 hi:{privateTitle:'पारदर्शी प्रोसेसिंग',safe:'आपका डेटा सुरक्षित है',fast:'बहुत तेज़',instant:'तुरंत परिणाम',accurate:'सटीक',accuracy:'बेहद सटीक गणना',signup:'साइन अप की आवश्यकता नहीं',registration:'पंजीकरण आवश्यक नहीं',secure:'सुरक्षित',privacyFirst:'आपकी गोपनीयता हमारी प्राथमिकता है',why:'इस मुफ़्त वर्ड काउंटर का उपयोग क्यों करें',how:'निबंध, ईमेल और रिपोर्ट के लिए आसान वर्ड काउंटर',howto:'वर्ड काउंटर का उपयोग कैसे करें',what:'यह टूल क्या गिनता है',faq:'वर्ड काउंटर के सवाल',empty:'टाइप करते ही आपके सबसे अधिक उपयोग किए गए शब्द यहाँ दिखेंगे।',benefits:['टाइप या पेस्ट करते ही गिनती अपडेट होती है।','कोई साइन अप नहीं, कोई सीमा नहीं और कोई छिपा शुल्क नहीं।','गिनती आपके ब्राउज़र में होती है; टेक्स्ट अपलोड नहीं होता।','बिना इंस्टॉल किए मोबाइल, टैबलेट और डेस्कटॉप पर काम करता है।'],tips:['बॉक्स में अपना टेक्स्ट लिखें या पेस्ट करें।','टाइप करते समय अपडेट होने वाली गिनती देखें।','टेक्स्ट कॉपी करें, TXT डाउनलोड करें या बॉक्स साफ़ करके फिर शुरू करें।'],footer:'मुफ़्त ऑनलाइन टेक्स्ट टूल।'},
 zh:{privateTitle:'透明的文本处理',safe:'您的数据安全',fast:'速度超快',instant:'即时结果',accurate:'准确',accuracy:'高精度统计',signup:'无需注册',registration:'无需创建账户',secure:'安全可靠',privacyFirst:'我们优先保护您的隐私',why:'为什么使用免费字数统计工具',how:'适用于论文、邮件和报告的简单字数统计工具',howto:'如何使用字数统计工具',what:'此工具统计哪些内容',faq:'字数统计常见问题',empty:'输入时，您最常用的词语会显示在这里。',benefits:['输入或粘贴文本时，统计结果会实时更新。','无需注册、没有使用限制，也没有隐藏费用。','统计在浏览器中完成，文本不会上传。','无需安装，可在手机、平板和电脑上使用。'],tips:['在文本框中输入或粘贴内容。','查看输入时实时更新的统计结果。','复制文本、下载 TXT 文件，或清空文本框重新开始。'],footer:'免费在线文本工具。'}
}

// Rebuild searchable PDF text using its actual page coordinates instead of
// flattening PDF.js items in their internal order. Large horizontal gaps become
// tab stops, which keeps fee-table columns and side-by-side challan copies readable.
function reconstructPdfPageText(items, pageWidth) {
  const positioned = items
    .filter((item) => typeof item.str === 'string' && item.str.length > 0)
    .map((item) => ({
      text: item.str,
      x: Number(item.transform?.[4] ?? 0),
      y: Number(item.transform?.[5] ?? 0),
      width: Number(item.width ?? 0),
    }))

  const rows = []
  for (const item of positioned) {
    let row = rows.find((candidate) => Math.abs(candidate.y - item.y) <= 2.5)
    if (!row) {
      row = { y: item.y, items: [] }
      rows.push(row)
    }
    row.items.push(item)
  }
  rows.sort((a, b) => b.y - a.y)

  // Turn positioned text fragments into visual columns. A clear horizontal
  // gap becomes a column boundary, so labels, values and fee-table cells
  // remain separate instead of being flattened into one long sentence.
  const renderLine = (cells) => {
    const columns = []
    let previousRight = null
    for (const cell of [...cells].sort((a, b) => a.x - b.x)) {
      const gap = previousRight === null ? 0 : cell.x - previousRight
      const line = columns.length > 0
      if (!columns.length) {
        columns.push(cell.text.trim())
      } else if (line && gap > 26) {
        columns.push(cell.text.trim())
      } else {
        const separator = gap > 2 ? ' ' : ''
        columns[columns.length - 1] = (columns[columns.length - 1] + separator + cell.text).trim()
      }
      previousRight = Math.max(previousRight ?? cell.x, cell.x + cell.width)
    }

    const cleanColumns = columns.map((value) => value.replace(/\s+/g, ' ').trim()).filter(Boolean)
    if (!cleanColumns.length) return ''
    if (cleanColumns.length === 1) return cleanColumns[0]

    return cleanColumns.join('\t')
  }

  // Detect the divider between repeated side-by-side copies using repeated
  // text at matching positions, rather than assuming the page is split at 50%.
  const width = Number(pageWidth)
  const boundaryCandidates = []
  const gutterCandidates = []
  if (Number.isFinite(width) && width > 0) {
    for (const row of rows) {
      const cells = [...row.items].sort((a, b) => a.x - b.x)
      // Matching labels identify repeated side-by-side copies of the same form.
      for (let i = 0; i < cells.length; i += 1) {
        const first = cells[i]
        const normalized = first.text.replace(/\s+/g, ' ').trim().toLocaleLowerCase()
        if (!normalized) continue
        for (let j = i + 1; j < cells.length; j += 1) {
          const second = cells[j]
          const secondText = second.text.replace(/\s+/g, ' ').trim().toLocaleLowerCase()
          if (secondText !== normalized) continue
          const separation = second.x - (first.x + first.width)
          if (separation < 4 || second.x - first.x < width * 0.18) continue
          const candidate = (first.x + first.width + second.x) / 2
          if (candidate > width * 0.35 && candidate < width * 0.9) boundaryCandidates.push(candidate)
        }
      }

      // A repeated central blank gutter also separates copies whose wording differs.
      for (let i = 0; i < cells.length - 1; i += 1) {
        const left = cells[i]
        const right = cells[i + 1]
        const gap = right.x - (left.x + left.width)
        const candidate = (left.x + left.width + right.x) / 2
        if (gap >= Math.max(12, width * 0.025) && candidate > width * 0.35 && candidate < width * 0.65) {
          gutterCandidates.push({ candidate, rowY: row.y })
        }
      }
    }
  }

  let boundary = null
  if (boundaryCandidates.length) {
    boundaryCandidates.sort((a, b) => a - b)
    boundary = boundaryCandidates[Math.floor(boundaryCandidates.length / 2)]
  } else if (gutterCandidates.length) {
    const qualifyingRows = new Set(gutterCandidates.map((item) => Math.round(item.rowY * 2) / 2))
    if (qualifyingRows.size >= 3) {
      const sorted = gutterCandidates.map((item) => item.candidate).sort((a, b) => a - b)
      boundary = sorted[Math.floor(sorted.length / 2)]
    }
  }
  const splitRows = boundary === null ? [] : rows.map((row) => ({
    left: row.items.filter((item) => item.x + item.width / 2 < boundary),
    right: row.items.filter((item) => item.x + item.width / 2 >= boundary),
  }))
  const pairedRowCount = splitRows.filter((row) => row.left.length && row.right.length).length

  if (boundary !== null && boundaryCandidates.length >= 3 && pairedRowCount >= 3) {
    const leftText = splitRows.map((row) => renderLine(row.left)).filter(Boolean).join('\n')
    const rightText = splitRows.map((row) => renderLine(row.right)).filter(Boolean).join('\n')
    return [leftText, rightText].filter(Boolean).join('\n\n').trim()
  }

  return rows.map((row) => renderLine(row.items)).filter(Boolean).join('\n').trim()
}

function extractMarkdownTables(value) {
  const lines = String(value || '').split(/\r?\n/)
  const tables = []
  let current = []
  const flush = () => {
    if (current.length >= 2) {
      const rows = current.map((line) => line.split('\t').map((cell) => cell.trim()))
      const useful = rows.filter((row) => row.some(Boolean))
      const columnCount = Math.max(...useful.map((row) => row.length))
      if (useful.length >= 2 && columnCount >= 2 && useful.every((row) => row.length >= 2)) {
        tables.push(useful)
      }
    }
    current = []
  }
  for (const line of lines) {
    if (line.includes('\t')) current.push(line)
    else flush()
  }
  flush()
  return tables
}

function FeedbackSection() {
  const [rating,setRating]=useState(5),[category,setCategory]=useState('Suggestion'),[name,setName]=useState(''),[message,setMessage]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false)
  const endpoint=import.meta.env.VITE_FEEDBACK_ENDPOINT
  async function submitFeedback(event){event.preventDefault();if(!message.trim()){setStatus('Please write your feedback before submitting.');return}if(!endpoint){setStatus('Feedback setup is pending. Please try again soon.');return}setBusy(true);setStatus('');try{const body=new URLSearchParams({rating:String(rating),category,name:name.trim(),message:message.trim(),website:window.location.hostname});await fetch(endpoint,{method:'POST',mode:'no-cors',body});setStatus('Thank you. Your feedback has been received.');setRating(5);setCategory('Suggestion');setName('');setMessage('')}catch{setStatus('We could not submit your feedback. Please try again.')}finally{setBusy(false)}}
  return <section className="feedback-section" id="feedback" aria-labelledby="feedback-title">
    <div className="feedback-shell">
      <div className="feedback-copy">
        <span className="feedback-kicker">COUNTZY / PRODUCT FEEDBACK</span>
        <h2 id="feedback-title">Help shape the<br/><span>next standard</span><br/>in writing tools.</h2>
        <p className="feedback-intro">Thoughtful feedback helps us refine Countzy into a faster, more precise writing workspace. Tell us what works, what doesn’t, and what you need next.</p>
        <div className="feedback-meta">
          <div><strong>01</strong><span><b>Product suggestions</b><small>Ideas that make your workflow better.</small></span></div>
          <div><strong>02</strong><span><b>Technical reports</b><small>Help us identify and resolve issues.</small></span></div>
          <div><strong>03</strong><span><b>Feature requests</b><small>Prioritise what we build next.</small></span></div>
        </div>
        <p className="feedback-footnote"><span aria-hidden="true">●</span> Built around the people who use Countzy.</p>
      </div>
      <div className="feedback-card">
        <div className="feedback-card-heading">
          <div><span className="feedback-card-eyebrow">WE VALUE YOUR PERSPECTIVE</span><h3>Share your feedback</h3><p>A few details are all we need.</p></div>
          <span className="feedback-card-index">C / 01</span>
        </div>
        <form className="feedback-form" onSubmit={submitFeedback}>
          <fieldset className="feedback-rating"><legend>Your experience</legend><div className="feedback-rating-row"><div className="feedback-stars" role="radiogroup" aria-label="Your rating">{[1,2,3,4,5].map(star=><button key={star} type="button" className={star<=rating?'selected':''} aria-label={star+' out of 5 stars'} aria-pressed={rating===star} onClick={()=>setRating(star)}>★</button>)}</div><span className="feedback-rating-value">{rating}.0 <small>/ 5</small></span></div></fieldset>
          <label className="feedback-label">FEEDBACK CATEGORY<select value={category} onChange={e=>setCategory(e.target.value)}><option>Suggestion</option><option>Bug Report</option><option>Feature Request</option><option>General Feedback</option></select></label>
          <label className="feedback-label">NAME <span>OPTIONAL</span><input value={name} onChange={e=>setName(e.target.value)} maxLength={80} placeholder="Your name"/></label>
          <label className="feedback-label feedback-message">YOUR MESSAGE<textarea value={message} onChange={e=>setMessage(e.target.value)} required maxLength={3000} rows={4} placeholder="Share details, context or an idea…"/></label>
          <button className="feedback-submit" type="submit" disabled={busy}>{busy?'Submitting…':'Submit feedback'} <span aria-hidden="true">↗</span></button>
          <p className="feedback-status" role="status" aria-live="polite">{status}</p>
          <p className="feedback-note">Please do not include passwords or sensitive personal information.</p>
        </form>
      </div>
    </div>
    <style>{`.feedback-section{position:relative;isolation:isolate;overflow:hidden;padding:88px 28px 92px;background:#0d1728;border-top:1px solid #243149;color:#fff}.feedback-section:before{content:"";position:absolute;z-index:-1;width:720px;height:720px;right:-270px;top:-420px;border:1px solid rgba(163,184,218,.12);border-radius:50%;box-shadow:0 0 0 70px rgba(163,184,218,.025),0 0 0 140px rgba(163,184,218,.02)}.feedback-section:after{content:"";position:absolute;z-index:-1;left:0;right:0;bottom:0;height:1px;background:linear-gradient(90deg,transparent,rgba(180,198,226,.22),transparent)}.feedback-shell{width:min(1160px,100%);margin:0 auto;display:grid;grid-template-columns:minmax(0,.88fr) minmax(480px,1.12fr);gap:clamp(48px,8vw,112px);align-items:center}.feedback-copy{max-width:470px}.feedback-kicker{display:inline-flex;align-items:center;gap:12px;color:#9aabc4;font-size:10px;font-weight:800;letter-spacing:.2em}.feedback-kicker:before{content:"";width:24px;height:1px;background:#7197d5}.feedback-copy h2{margin:27px 0 20px;color:#f7f9fd;font-size:clamp(39px,4.7vw,58px);line-height:1.06;letter-spacing:-.055em;font-weight:750}.feedback-copy h2 span{color:#8eafe7}.feedback-intro{max-width:420px;margin:0;color:#aab6c9;font-size:14px;line-height:1.9}.feedback-meta{display:grid;gap:18px;margin-top:39px;padding-top:28px;border-top:1px solid rgba(178,195,222,.16)}.feedback-meta>div{display:flex;align-items:center;gap:16px}.feedback-meta>div>strong{color:#7898cc;font-size:11px;letter-spacing:.12em;font-variant-numeric:tabular-nums}.feedback-meta b,.feedback-meta small{display:block}.feedback-meta b{color:#e8edf6;font-size:12px;font-weight:650}.feedback-meta small{margin-top:4px;color:#8493aa;font-size:11px}.feedback-footnote{display:flex;align-items:center;gap:9px;margin:32px 0 0;color:#8292aa;font-size:10px;letter-spacing:.04em}.feedback-footnote span{color:#82a6e5;font-size:8px}.feedback-card{padding:clamp(27px,4vw,42px);border:1px solid #e1e7ef;border-radius:5px;background:#fff;color:#17243a;box-shadow:0 28px 80px rgba(0,0,0,.24)}.feedback-card-heading{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:30px;padding-bottom:23px;border-bottom:1px solid #e9edf3}.feedback-card-eyebrow{color:#71809a;font-size:9px;font-weight:800;letter-spacing:.17em}.feedback-card-heading h3{margin:9px 0 5px;color:#152238;font-size:25px;line-height:1.2;letter-spacing:-.04em}.feedback-card-heading p{margin:0;color:#8490a2;font-size:12px}.feedback-card-index{padding:7px 9px;border:1px solid #e3e8ef;color:#71809a;font-size:9px;font-weight:800;letter-spacing:.1em}.feedback-form{display:grid;grid-template-columns:1fr 1fr;gap:20px 16px}.feedback-rating{grid-column:1/-1;border:0;padding:0;margin:0 0 2px}.feedback-rating legend{margin-bottom:10px;color:#4b596d;font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}.feedback-rating-row{display:flex;align-items:center;justify-content:space-between}.feedback-stars{display:flex;align-items:center;gap:5px}.feedback-stars button{display:grid;place-items:center;width:33px;height:33px;border:1px solid #e4e9f0;border-radius:3px;background:#f8fafc;color:#c3ccd8;font-size:17px;cursor:pointer;transition:all .16s}.feedback-stars button:hover{border-color:#d2a94f;color:#d2a94f}.feedback-stars button.selected{border-color:#ead8a8;background:#fcf8ed;color:#c49331}.feedback-rating-value{color:#1d2c43;font-size:14px;font-weight:750;font-variant-numeric:tabular-nums}.feedback-rating-value small{color:#929daf;font-size:10px;font-weight:500}.feedback-label{display:block;color:#4b596d;font-size:9px;font-weight:800;letter-spacing:.12em}.feedback-label>span{float:right;color:#98a3b2;font-size:8px}.feedback-label input,.feedback-label select,.feedback-label textarea{display:block;width:100%;box-sizing:border-box;margin-top:9px;border:1px solid #dce3ec;border-radius:3px;padding:12px 13px;background:#fbfcfe;color:#1c2a40;font:inherit;font-size:12px;letter-spacing:0;outline:none;transition:border-color .16s,box-shadow .16s}.feedback-label input,.feedback-label select{height:44px}.feedback-label input:focus,.feedback-label select:focus,.feedback-label textarea:focus{border-color:#7898cc;box-shadow:0 0 0 3px rgba(93,130,190,.12);background:#fff}.feedback-label textarea{resize:vertical;min-height:118px;line-height:1.65}.feedback-message{grid-column:1/-1}.feedback-submit{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;min-height:49px;border:1px solid #1b2d49;border-radius:3px;padding:0 17px;background:#172944;color:#fff;font-size:11px;font-weight:750;letter-spacing:.04em;cursor:pointer;transition:background .18s,border-color .18s}.feedback-submit:hover{background:#24416b;border-color:#365b91}.feedback-submit:disabled{opacity:.65;cursor:wait}.feedback-submit span{font-size:17px}.feedback-status{grid-column:1/-1;margin:-8px 0 0;color:#26724f;font-size:11px;min-height:14px}.feedback-note{grid-column:1/-1;margin:-10px 0 0;color:#929daf;font-size:9px;line-height:1.6}@media(max-width:820px){.feedback-section{padding:66px 22px}.feedback-shell{grid-template-columns:1fr;gap:38px;max-width:650px}.feedback-copy{max-width:600px}.feedback-copy h2{font-size:clamp(38px,7vw,52px)}.feedback-meta{grid-template-columns:1fr 1fr;gap:18px 22px}.feedback-card{width:100%;box-sizing:border-box}}@media(max-width:520px){.feedback-section{padding:52px 15px}.feedback-shell{gap:30px}.feedback-copy h2{font-size:39px}.feedback-meta{grid-template-columns:1fr;gap:15px;margin-top:28px;padding-top:22px}.feedback-footnote{margin-top:23px}.feedback-card{padding:23px 18px}.feedback-card-heading h3{font-size:22px}.feedback-form{grid-template-columns:1fr;gap:17px}.feedback-rating,.feedback-message,.feedback-submit,.feedback-status,.feedback-note{grid-column:1}.feedback-stars button{width:35px;height:35px}}`}</style>
  </section>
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
    if (canonical) canonical.href = `https://countzy.mismailfgei2015.workers.dev${canonicalPath}`
    const ogTitle = document.querySelector('meta[property="og:title"]')
    if (ogTitle) ogTitle.content = page.title
    const ogDescription = document.querySelector('meta[property="og:description"]')
    if (ogDescription) ogDescription.content = page.description
    const ogUrl = document.querySelector('meta[property="og:url"]')
    if (ogUrl) ogUrl.content = `https://countzy.mismailfgei2015.workers.dev${canonicalPath}`
  }, [page, canonicalPath])
  const [text, setText] = useState('')
  const [pdfTables, setPdfTables] = useState([])
  const t = DICT.en
  const x = EXTRA.en
  useEffect(() => { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr' }, [])
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  const [msg, setMsg] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingMessage, setProcessingMessage] = useState('')
  const [announce, setAnnounce] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const menuBtnRef = useRef(null)
  const headerRef = useRef(null)
  const areaRef = useRef(null)
  const toastTimer = useRef(null)
  const s = useMemo(() => analyze(text, 'auto'), [text])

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

  // Mobile menu: close with Escape, outside click, or when returning to desktop width.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e) => { if (e.key === 'Escape') { setMenuOpen(false); menuBtnRef.current?.focus() } }
    const onResize = () => { if (window.innerWidth >= 900) setMenuOpen(false) }
    const onPointerDown = (e) => { if (!headerRef.current?.contains(e.target)) setMenuOpen(false) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('resize', onResize)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPointerDown); window.removeEventListener('resize', onResize) }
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
  const clear = () => { setText(''); setPdfTables([]); areaRef.current?.focus() }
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
    const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter
      ? new Intl.Segmenter(s.detectedLanguage, { granularity: 'word' })
      : null
    const words = segmenter
      ? [...segmenter.segment(text)].filter((part) => part.isWordLike).map((part) => part.segment.toLocaleLowerCase())
      : (text.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
    words.forEach((word) => counts.set(word, (counts.get(word) || 0) + 1))
    return {
      items: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
      total: words.length,
    }
  }, [text, s.detectedLanguage])

  const densityColors = ['#6552df', '#18aa91', '#e7ad63', '#83a9f4', '#c4b8f3']
  const densitySegments = density.items.map(([word, count], index) => ({
    word,
    count,
    color: densityColors[index],
    share: density.total ? (count / density.total) * 100 : 0,
  }))
  const densityTopShare = densitySegments.reduce((sum, item) => sum + item.share, 0)
  let densityCursor = 0
  const densityGradient = densitySegments.length
    ? `conic-gradient(${densitySegments.map((item) => {
        const start = densityCursor
        densityCursor += item.share
        return `${item.color} ${start}% ${densityCursor}%`
      }).join(', ')}, #dce3ef ${densityCursor}% 100%)`
    : 'conic-gradient(#dce3ef 0% 100%)'

  return (
    <div className="app">
      <a className="skip" href="#counter">Skip to the word counter</a>
      <header ref={headerRef} className="nav soft-header">
        <a className="brand-placeholder" href="/" aria-label="Countzy home"><LogoMark size={36} /><span>Countzy</span></a>
        <nav id="site-nav" className={`header-nav${menuOpen ? ' open' : ''}`} aria-label="Main navigation" onClick={(e) => { if (e.target.closest('a')) setMenuOpen(false) }}>
          <a href="/" aria-current={pageKey === '/' ? 'page' : undefined}>Word Counter</a>
          <a href="/character-counter/" aria-current={pageKey.includes('character-counter') ? 'page' : undefined}>Character Counter</a>
          <a href="/sentence-counter/" aria-current={pageKey.includes('sentence-counter') ? 'page' : undefined}>Sentence Counter</a>
          <a href="/read-time-calculator/" aria-current={pageKey.includes('read-time-calculator') ? 'page' : undefined}>Reading Time</a>
          <a href="/blog/" aria-current={pageKey.includes('/blog') ? 'page' : undefined}>Guides</a>
        </nav>
        <div className="nav-tools">
          <button type="button" className="theme-toggle" onClick={() => setDark((value) => !value)} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} aria-pressed={dark}>
            {dark ? <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 15.2A8.7 8.7 0 0 1 8.8 3.5 8.9 8.9 0 1 0 20.5 15.2Z"/></svg>}
          </button>
          <button ref={menuBtnRef} type="button" className="icon-btn menu-btn" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-controls="site-nav" aria-label={menuOpen ? 'Close menu' : 'Open menu'}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">{menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg></button>
        </div>
      </header>
      <main>
        <section className={`hero hero-top ${page ? "tool-hero" : "home-hero"}`}>
          <div className="hero-copy">
            <h1 className={(page?.h1 || t.hero) === 'Free Word Counter Online' ? 'hero-title' : undefined}>{(page?.h1 || t.hero) === 'Free Word Counter Online' ? <><span>Free</span><span className="hero-title-highlight">Word Counter</span><span>Online</span></> : (page?.h1 || t.hero).split(/(Word Counter)/i).map((part, index) => part.toLowerCase() === 'word counter' ? <span className="gradient-or-blue" key={index}>{part}</span> : part)}</h1>
            <p>{page?.intro || t.intro}</p>
            <div className="hero-pills" aria-label="Tool benefits">
              <span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.2 2.8 2.7 6.2-6.1" /></svg>Free</span>
              <span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.2 2.8 2.7 6.2-6.1" /></svg>No signup</span>
              <span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.2 2.8 2.7 6.2-6.1" /></svg>Private in your browser</span>
            </div>
          </div>
        </section>
        <section className="dashboard-wrap">
          <div className="dashboard-card">
            <div className="dashboard-tool" id="counter">
              <div className="editor-column">
                <label className="sr" htmlFor="text">Your text</label>
                <div className="actions">
                  <button type="button" className="btn paste-btn" onClick={paste}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="5" width="12" height="15" rx="2"/><path d="M16 5V4a1 1 0 0 0-1-1H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h2"/></svg>Paste</button>
                  <label className={`btn upload-btn${isProcessing ? " is-processing" : ""}`} htmlFor="countzy-upload" aria-disabled={isProcessing}>{isProcessing ? <><span className="upload-spinner" aria-hidden="true" /> Processing...</> : <><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>{t.upload}</>}</label>
                  <input
                    id="countzy-upload"
                    className="file-input"
                    type="file"
                    disabled={isProcessing}
                    accept=".txt,.md,.csv,.html,.json,.xml,.docx,.docm,.pdf,.pptx,.pptm,.xlsx,.xlsm,.odt,.ods,.odp,.rtf,.epub,.tex,.png,.jpg,.jpeg,.webp,.bmp,.gif,.tif,.tiff,text/plain,application/pdf,image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      if (!file || isProcessing) return

                      const extension = file.name.split('.').pop()?.toLowerCase()
                      const isPdf = extension === 'pdf' || file.type === 'application/pdf'
                      setIsProcessing(true)
                      setProcessingMessage('Preparing your file...')
                      try {
                        await new Promise((resolve) => setTimeout(resolve, 0))
                        const officeExtensions = [
                          'docx', 'docm', 'pptx', 'pptm', 'xlsx', 'xlsm',
                          'odt', 'ods', 'odp', 'rtf', 'epub'
                        ]
                        const imageExtensions = [
                          'png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tif', 'tiff'
                        ]

                        let extractedText = ''

                        if (isPdf) {
                          // PDF.js extracts embedded Unicode text independent of the document language.
                          // This handles searchable PDFs; scanned/image-only PDFs need OCR separately.
                          const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
                          // Vite must emit the PDF.js worker as an asset URL for Cloudflare Pages/Workers.
                          pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
                          const data = new Uint8Array(await file.arrayBuffer())
                          const loadingTask = pdfjs.getDocument({
                            data,
                            useSystemFonts: true,
                            isEvalSupported: false
                          })
                          const pdf = await loadingTask.promise
                          setProcessingMessage('Reading PDF: 0 / ' + pdf.numPages + ' pages')
                          try {
                            const pages = []
                            const failedOcrPages = []
                            for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
                              const page = await pdf.getPage(pageNumber)
                              try {
                                const content = await page.getTextContent()
                                // Searchable PDFs (including English tables) stay on native text extraction.
                                let finalPageText = reconstructPdfPageText(content.items, page.getViewport({ scale: 1 }).width)
                                // OCR is only for image-only pages with no selectable text.
                                if (!finalPageText.trim()) {
                                  const viewport = page.getViewport({ scale: 2 })
                                  const canvas = document.createElement('canvas')
                                  canvas.width = Math.ceil(viewport.width)
                                  canvas.height = Math.ceil(viewport.height)
                                  const context = canvas.getContext('2d')
                                  if (!context) throw new Error('Could not prepare scanned PDF page')
                                  try {
                                    await page.render({ canvas, canvasContext: context, viewport }).promise
                                    finalPageText = await recognizeEnglishImage(canvas)
                                  } catch (ocrError) {
                                    console.warn('English OCR failed on PDF page ' + pageNumber + ':', ocrError)
                                    failedOcrPages.push(pageNumber)
                                  } finally {
                                    canvas.width = 0
                                    canvas.height = 0
                                  }
                                }
                                if (finalPageText) pages.push(finalPageText)
                              } finally {
                                page.cleanup()
                              }
                              if (pageNumber % 2 === 0 || pageNumber === pdf.numPages) {
                                setProcessingMessage('Reading PDF: ' + pageNumber + ' / ' + pdf.numPages + ' pages')
                                await new Promise((resolve) => setTimeout(resolve, 0))
                              }
                            }
                            if (failedOcrPages.length) {
                              throw new Error('English OCR could not read scanned PDF page(s): ' + failedOcrPages.join(', ') + '. Please use a clearer scan.')
                            }
                            extractedText = pages.join('\n\n')
                          } finally {
                            await loadingTask.destroy()
                          }
                        } else if (imageExtensions.includes(extension)) {
                          // Convert uploaded image to a canvas for local English text recognition.
                          const objectUrl = URL.createObjectURL(file)
                          try {
                            const image = new Image()
                            image.src = objectUrl
                            await image.decode()
                            const canvas = document.createElement('canvas')
                            canvas.width = image.naturalWidth
                            canvas.height = image.naturalHeight
                            const context = canvas.getContext('2d')
                            if (!context) throw new Error('Could not prepare image for text recognition')
                            context.fillStyle = '#ffffff'
                            context.fillRect(0, 0, canvas.width, canvas.height)
                            context.drawImage(image, 0, 0)
                            extractedText = await recognizeEnglishImage(canvas)
                            canvas.width = 0
                            canvas.height = 0
                          } finally {
                            URL.revokeObjectURL(objectUrl)
                          }
                        } else if (officeExtensions.includes(extension)) {
                          // Pass bytes and the explicit extension so ZIP-based Office files
                          // are never mistaken for plain text or raw archive contents.
                          const { OfficeParser } = await import('officeparser/slim')
                          // Pass the original File so OfficeParser can use its filename
                          // and detect ZIP-based DOCX/XLSX/PPTX files reliably in browsers.
                          const ast = await OfficeParser.parseOffice(file, { extractAttachments: true })
                          const result = await ast.to('text')
                          extractedText = result.value || ''
                        } else if (['txt', 'md', 'csv', 'json', 'html', 'xml', 'tex'].includes(extension)) {
                          extractedText = await new Promise((resolve, reject) => {
                            const reader = new FileReader()
                            reader.onload = () => resolve(String(reader.result || ''))
                            reader.onerror = () => reject(new Error('File read failed'))
                            reader.readAsText(file, 'UTF-8')
                          })
                        } else {
                          throw new Error('Unsupported file type')
                        }

                        if (!extractedText.trim()) {
                          throw new Error('No readable text found. This may be a scanned or image-only document.')
                        }

                        setText(extractedText)
                        setPdfTables(isPdf ? extractMarkdownTables(extractedText) : [])
                        flash('File text extracted successfully')
                      } catch (error) {
                        console.error('File extraction error:', error)
                        if (isPdf) {
                          const reason = String(error?.message || 'Unknown PDF error').slice(0, 180)
                          flash(`PDF error: ${reason}`)
                        } else if (error.message === 'Unsupported file type') {
                          flash('This file format is not supported. Try DOCX, XLSX, PPTX, PDF, or an image.')
                        } else if (error.message?.includes('No readable text')) {
                          flash('No text found. Scanned PDFs and images need clear, high-resolution text.')
                        } else {
                          flash('Could not read this file. It may be damaged, password-protected, or unsupported.')
                        }
                      } finally {
                        e.target.value = ''
                        setIsProcessing(false)
                        setProcessingMessage('')
                      }
                    }}
                  />
                  <button type="button" className="btn copy-btn" onClick={copy} disabled={!text}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>{t.copy}</button>
                  <button type="button" className="btn clear-btn" onClick={clear} disabled={!text}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6"/><path d="m6 7 1 13h10l1-13M9 7V4h6v3"/></svg>{t.clear}</button>
                  <button type="button" className="btn download-btn" onClick={download} disabled={!text}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v12m-5-5 5 5 5-5"/><path d="M4 17v3h16v-3"/></svg>{t.download}</button>
                </div>
                <textarea id="text" ref={areaRef} dir="auto" value={text} onChange={(e) => { setText(e.target.value); setPdfTables(extractMarkdownTables(e.target.value)) }} placeholder={t.placeholder} spellCheck="true" />
                {pdfTables.length > 0 && <section className="pdf-table-preview" aria-label="Detected PDF tables">
                  <h3>Detected tables</h3>
                  {pdfTables.map((table, tableIndex) => <div className="pdf-table-scroll" key={tableIndex}>
                    <table>
                      <tbody>
                        {table.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, cellIndex) => rowIndex === 0
                          ? <th key={cellIndex}>{cell}</th>
                          : <td key={cellIndex}>{cell}</td>)}</tr>)}
                      </tbody>
                    </table>
                  </div>)}
                </section>}
                <p className="sr" aria-live="polite" aria-atomic="true">{announce}</p>
                {isProcessing && <div className="upload-progress" role="status" aria-live="polite"><span className="upload-progress-spinner" aria-hidden="true" /><span>{processingMessage || "Processing your file..."}</span></div>}
                <p className="toast" role="status">{msg}</p>
  

              
              <section className="density-card" aria-label="Top five word density">
                  <h2>{t.density}</h2>
                  {density.items.length ? <>
                    <div className="density-content word-frequency-list">
                      <ul aria-label="Most frequently used words">{density.items.map(([word, count]) => <li key={word}>
                        <span className="word-frequency-name">{word}</span>
                        <span className="word-frequency-track" aria-hidden="true"><span style={{ width: `${(count / Math.max(1, density.items[0]?.[1] || 1)) * 100}%` }} /></span>
                        <b>{Math.round((count / Math.max(1, density.total)) * 100)}%</b>
                      </li>)}</ul>
                    </div>
                  </> : <p className="density-empty">{x.empty}</p>}
                </section>
              </div>
              <aside className="stats-column" aria-label="Live text statistics">
                <div className="stats-grid">
                  <Tile k="words" value={n(s.words)} label={t.words} />
                  <Tile k="chars" value={n(s.chars)} label={t.chars} />
                  <Tile k="nospace" value={n(s.charsNoSpace)} label={t.nospace} />
                  <Tile k="sentences" value={n(s.sentences)} label={t.sentences} />
                  <Tile k="paragraphs" value={n(s.paragraphs)} label={t.paragraphs} />
                  <Tile k="reading" value={formatReading(s.readingSeconds)} label={t.time} />
                </div>
                

              </aside>
            </div>
          </div>
          <div className="mini-features trust-strip" aria-label="Countzy benefits">
            <div><span className="mini-icon blue" aria-hidden="true">✓</span><strong>{x.privateTitle}</strong></div>
            <div><span className="mini-icon orange" aria-hidden="true">ϟ</span><strong>{x.fast}</strong></div>
            <div><span className="mini-icon green" aria-hidden="true">◎</span><strong>{x.accurate}</strong></div>
            <div><span className="mini-icon brown" aria-hidden="true">▣</span><strong>{x.signup}</strong></div>
          </div>
        </section>

        <section id="features" className="band">
          <h2>{x.why}</h2>
          <div className="features">
            {x.benefits.map((d, i) => (<div key={i} className="feat"><h3>{[x.instant, t.free, t.privacy, t.world][i]}</h3><p>{d}</p></div>))}
          </div>
        </section>
        <section id="how" className="prose how-section">
          <div className="how-intro">
            <span className="section-kicker">COUNTZY GUIDE</span>
            <h2>{x.how}</h2>
            <p className="how-intro-copy">{page?.body || 'Countzy is a word counter free of signups, limits and installs. Paste your text above to count words online, along with characters, sentences, paragraphs and an estimated reading time.'}</p>
          </div>
          <div className="how-steps">
            <h3>{x.howto}</h3>
            <ol className="step-cards">{x.tips.map((tip, index) => (
              <li key={tip}><span className="step-number" aria-hidden="true">{index + 1}</span><span>{tip}</span></li>
            ))}</ol>
          </div>
          {!page && <div className="count-details"><h3>{x.what}</h3><ul>
            <li><b>Words:</b> groups of letters or numbers separated by whitespace.</li>
            <li><b>Characters:</b> with spaces, plus a separate count without spaces.</li>
            <li><b>Sentences:</b> text ending in a period, question mark or exclamation mark (or the Urdu ۔ and ؟).</li>
            <li><b>Paragraphs:</b> every line of text, like Microsoft Word counts them.</li>
            <li><b>Lines and spaces:</b> the number of line breaks plus one, and the number of space characters.</li>
          </ul><p>Rules differ between tools and style guides, so check your own word limit if an assignment or publisher counts differently.</p></div>}
          <div className="related-tools">
            <div className="related-tools-heading"><span className="section-kicker">MORE TO EXPLORE</span><h3>Explore more free text tools</h3><p>Choose another free tool to check a different part of your writing.</p></div>
            <div className="related-tools-grid">
              <a className="related-tool-card tool-blue" href="/"><span className="related-tool-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3.5h8l4 4V20H6zM14 3.5v4h4M9 12h6M9 15.5h4"/></svg></span><span><b>Free word counter online</b><small>Words and overall text statistics</small></span><span className="related-arrow" aria-hidden="true">↗</span></a>
              <a className="related-tool-card tool-purple" href="/essay-word-counter/"><span className="related-tool-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 3.5h9l4 4V14M14 3.5v4h4M8 11h5M8 14h3"/><path d="m13.5 19.5 5.8-5.8 2 2-5.8 5.8-2.7.7z"/></svg></span><span><b>Essay word counter</b><small>Check assignment length</small></span><span className="related-arrow" aria-hidden="true">↗</span></a>
              <a className="related-tool-card tool-teal" href="/sentence-counter/"><span className="related-tool-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 11h12M4 16h16M4 21h9"/></svg></span><span><b>Sentence counter</b><small>Count sentences in your text</small></span><span className="related-arrow" aria-hidden="true">↗</span></a>
              <a className="related-tool-card tool-orange" href="/character-counter/"><span className="related-tool-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3.5 19 6-14 6 14M5.8 13.5h7.4M14.5 19l3.5-9 3.5 9M16 15h4"/></svg></span><span><b>Online character count</b><small>Check character limits</small></span><span className="related-arrow" aria-hidden="true">↗</span></a>
              <a className="related-tool-card tool-green" href="/read-time-calculator/"><span className="related-tool-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/></svg></span><span><b>Read time calculator</b><small>Estimate reading duration</small></span><span className="related-arrow" aria-hidden="true">↗</span></a>
            </div>
          </div>
        </section>
        <section id="about-word-counts" className="prose">
          <h2>More than a basic word count</h2>
          <p>Countzy is a free online word counter for students, teachers, writers and anyone who needs to check the length of a piece of writing. Type directly into the text box or paste a draft from a document. The live results show your word total alongside characters, characters without spaces, sentences, paragraphs and lines, so you can check several common writing limits in one place.</p>
          <h3>How Countzy calculates your text</h3>
          <p>Words are identified using language-aware text segmentation where the browser supports it. This is useful for languages such as Chinese and Japanese, where spaces are not normally used between words. Character totals include spaces, while the separate character-without-spaces figure excludes whitespace. Sentence totals are estimates based on common sentence-ending punctuation; abbreviations, unusual formatting and language-specific writing styles can affect the result.</p>
          <h3>Check writing length before you submit</h3>
          <p>Use the word total to review essays, applications, articles, emails and reports against a requested length. Character counts can help when a form, title or social post has a character limit. The reading-time figure is an estimate based on an average reading pace, not a measurement of your personal speed. Always follow the counting rules supplied by your school, publisher or submission platform if they differ.</p>
          <h3>Paste text or extract text from a file</h3>
          <p>You can type or paste text, or use the upload control to extract text from supported documents and images. Text typed or pasted into the counter is analyzed in your browser. For image-only documents, English text recognition runs in your browser. Searchable PDF text and tables are extracted directly without OCR.</p>
          <h3>Designed for everyday writing tasks</h3>
          <p>Countzy works in a modern mobile or desktop browser and does not require an account or software installation. When you finish, you can copy the extracted text, download it as a text file, or clear the editor and start another count. Explore the dedicated essay, sentence, character and reading-time tools for guidance focused on each task.</p>
        </section>
        <section id="faq" className="prose">
          <h2>{x.faq}</h2>
          {(page?.faq || FAQ).map(([q, a]) => (<details key={q}><summary>{q}<svg className="faq-chevron" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></summary><p>{a}</p></details>))}
        </section>
      </main>
      <FeedbackSection />
      <footer id="contact" className="site-footer">
        <div className="footer-main">
          <div className="footer-brand-block">
            <a className="footer-brand" href="/" aria-label="Countzy home"><LogoMark size={34} /><span>Countzy</span></a>
            <p>Clear, reliable writing insights.<br/>Tools that keep your words on track.</p>
          </div>
          <div className="footer-column"><h3>TOOLS</h3><nav className="footer-links" aria-label="Writing tools">
            <a href="/">Word Counter</a><a href="/essay-word-counter/">Essay Word Counter</a><a href="/character-counter/">Character Counter</a><a href="/sentence-counter/">Sentence Counter</a><a href="/read-time-calculator/">Reading Time</a>
          </nav></div>
          <div className="footer-column"><h3>COUNTZY</h3><nav className="footer-links" aria-label="Company and information">
            <a href="/about/">About</a><a href="/contact/">Contact</a><a href="/blog/">Guides</a><a href="/privacy-policy/">Privacy Policy</a><a href="/terms-of-use/">Terms of Use</a>
          </nav></div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} Countzy. {x.footer}</span><a href="#counter">Back to top ↑</a></div>
      </footer>
    </div>
  )
}
