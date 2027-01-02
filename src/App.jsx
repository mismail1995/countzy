import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { FAQ } from './content.js'
import { SEO_PAGES } from './seoPages.js'
import { analyze, formatReading } from './counter.js'
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.mjs?url'
import LogoMark from './components/LogoMark.jsx'
import ThemeToggle from './components/ThemeToggle.jsx'
const FeedbackSection = lazy(() => import('./components/FeedbackSection.jsx'))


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

const MOODS = [
  { id: 'cloud-frost', label: 'Light' },
  { id: 'velvet-night-clay', label: 'Dark' },
]

const FEATURES = [
  ['Instant results', 'Counts update in real time as you type or paste.'],
  ['Free to use', 'No signup is required, and there are no hidden fees.'],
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
 en:{home:'Free Word Counter Online',essay:'Essay Counter',sentence:'Sentence Counter',character:'Character Counter',reading:'Reading Time',blog:'How it works',contact:'Contact Us',hero:'Free Word Counter Online',intro:'Paste or type your text to count words, characters, sentences and paragraphs, check word frequency, and estimate reading time. Free to use on desktop and mobile.',instant:'Instant Results',free:'Free to Use',privacy:'Your Privacy Matters',world:'Works Worldwide',select:'Select Language',auto:'Auto Detect',placeholder:'Start typing or paste your text here...',upload:'Upload File',copy:'Copy Text',clear:'Clear',download:'Download',words:'Words',chars:'Characters',nospace:'No spaces',sentences:'Sentences',paragraphs:'Paragraphs',lines:'Lines',spaces:'Spaces',caps:'Capital Letters',small:'Small Letters',time:'Reading Time',density:'Top 5 Word Density',empty:'Your most-used words will appear here as you type.',why:'Why use this free word counter',how:'A simple word counter for essays, emails and reports',howto:'How to use the word counter',faq:'Word counter questions',footer:'Free online text tools.',private:'Private. Fast. Accurate. Always.',privateText:'Typed or uploaded document text is processed in your browser.'},
 ur:{home:'ہوم',essay:'مضمون کاؤنٹر',sentence:'جملوں کا کاؤنٹر',character:'حروف کا کاؤنٹر',reading:'مطالعے کا وقت',blog:'بلاگ',contact:'رابطہ',hero:'مفت آن لائن ورڈ کاؤنٹر',intro:'الفاظ، حروف اور مزید اعدادوشمار تیزی سے اور درست گنیں۔',instant:'فوری نتائج',free:'بالکل مفت',privacy:'آپ کی رازداری اہم ہے',world:'دنیا بھر میں دستیاب',select:'زبان منتخب کریں',auto:'خودکار شناخت',placeholder:'یہاں اپنا متن لکھیں یا پیسٹ کریں...',upload:'فائل اپ لوڈ',copy:'متن کاپی کریں',clear:'صاف کریں',download:'ڈاؤن لوڈ',words:'الفاظ',chars:'حروف',nospace:'اسپیس کے بغیر',sentences:'جملے',paragraphs:'پیراگراف',lines:'لائنیں',spaces:'اسپیس',caps:'بڑے حروف',small:'چھوٹے حروف',time:'مطالعے کا وقت',density:'زیادہ استعمال ہونے والے 5 الفاظ',empty:'آپ کے زیادہ استعمال ہونے والے الفاظ یہاں نظر آئیں گے۔',why:'یہ ورڈ کاؤنٹر کیوں استعمال کریں؟',how:'مضامین، ای میلز اور رپورٹس کے لیے آسان ورڈ کاؤنٹر',howto:'ورڈ کاؤنٹر استعمال کرنے کا طریقہ',faq:'ورڈ کاؤنٹر سے متعلق سوالات',footer:'مفت آن لائن ٹیکسٹ ٹولز۔',private:'محفوظ، تیز اور درست',privateText:'Typed or uploaded document text is processed in your browser.'},
 ar:{home:'الرئيسية',essay:'عداد المقالات',sentence:'عداد الجمل',character:'عداد الأحرف',reading:'وقت القراءة',blog:'المدونة',contact:'اتصل بنا',hero:'عداد الكلمات المجاني عبر الإنترنت',intro:'احسب الكلمات والأحرف والمزيد بسرعة ودقة وسهولة.',instant:'نتائج فورية',free:'مجاني تمامًا',privacy:'خصوصيتك مهمة',world:'يعمل حول العالم',select:'اختر اللغة',auto:'كشف تلقائي',placeholder:'ابدأ الكتابة أو الصق النص هنا...',upload:'رفع ملف',copy:'نسخ النص',clear:'مسح',download:'تنزيل',words:'الكلمات',chars:'الأحرف',nospace:'بدون مسافات',sentences:'الجمل',paragraphs:'الفقرات',lines:'الأسطر',spaces:'المسافات',caps:'أحرف كبيرة',small:'أحرف صغيرة',time:'وقت القراءة',density:'أكثر 5 كلمات تكرارًا',empty:'ستظهر الكلمات الأكثر استخدامًا هنا أثناء الكتابة.',why:'لماذا تستخدم عداد الكلمات المجاني؟',how:'عداد كلمات بسيط للمقالات والبريد والتقارير',howto:'كيفية استخدام عداد الكلمات',faq:'أسئلة حول عداد الكلمات',footer:'أدوات نصية مجانية عبر الإنترنت.',private:'خاص وسريع ودقيق دائمًا',privateText:'Typed or uploaded document text is processed in your browser.'},
 es:{home:'Inicio',essay:'Contador de ensayos',sentence:'Contador de frases',character:'Contador de caracteres',reading:'Tiempo de lectura',blog:'Blog',contact:'Contacto',hero:'Contador de palabras gratis online',intro:'Cuenta palabras, caracteres y más con una herramienta rápida, precisa y fácil de usar.',instant:'Resultados instantáneos',free:'100 % gratis',privacy:'Tu privacidad importa',world:'Funciona en todo el mundo',select:'Seleccionar idioma',auto:'Detección automática',placeholder:'Escribe o pega tu texto aquí...',upload:'Subir archivo',copy:'Copiar texto',clear:'Borrar',download:'Descargar',words:'Palabras',chars:'Caracteres',nospace:'Sin espacios',sentences:'Oraciones',paragraphs:'Párrafos',lines:'Líneas',spaces:'Espacios',caps:'Mayúsculas',small:'Minúsculas',time:'Tiempo de lectura',density:'5 palabras más frecuentes',empty:'Tus palabras más usadas aparecerán aquí.',why:'Por qué usar este contador de palabras gratis',how:'Un contador sencillo para ensayos, correos e informes',howto:'Cómo usar el contador de palabras',faq:'Preguntas sobre el contador',footer:'Herramientas de texto online gratuitas.',private:'Privado. Rápido. Preciso. Siempre.',privateText:'Typed or uploaded document text is processed in your browser.'},
 fr:{home:'Accueil',essay:'Compteur de dissertations',sentence:'Compteur de phrases',character:'Compteur de caractères',reading:'Temps de lecture',blog:'Blog',contact:'Contact',hero:'Compteur de mots gratuit en ligne',intro:'Comptez mots, caractères et plus avec un outil rapide, précis et facile.',instant:'Résultats instantanés',free:'100 % gratuit',privacy:'Votre confidentialité compte',world:'Disponible partout',select:'Choisir la langue',auto:'Détection automatique',placeholder:'Saisissez ou collez votre texte ici...',upload:'Importer un fichier',copy:'Copier le texte',clear:'Effacer',download:'Télécharger',words:'Mots',chars:'Caractères',nospace:'Sans espaces',sentences:'Phrases',paragraphs:'Paragraphes',lines:'Lignes',spaces:'Espaces',caps:'Majuscules',small:'Minuscules',time:'Temps de lecture',density:'Top 5 des mots fréquents',empty:'Vos mots les plus utilisés apparaîtront ici.',why:'Pourquoi utiliser ce compteur de mots gratuit',how:'Un compteur simple pour essais, e-mails et rapports',howto:'Comment utiliser le compteur',faq:'Questions sur le compteur',footer:'Outils de texte gratuits en ligne.',private:'Privé. Rapide. Précis. Toujours.',privateText:'Typed or uploaded document text is processed in your browser.'},
 de:{home:'Startseite',essay:'Aufsatzzähler',sentence:'Satzzähler',character:'Zeichenzähler',reading:'Lesezeit',blog:'Blog',contact:'Kontakt',hero:'Kostenloser Online-Wortzähler',intro:'Zählen Sie Wörter, Zeichen und mehr schnell, genau und einfach.',instant:'Sofortige Ergebnisse',free:'100 % kostenlos',privacy:'Ihre Privatsphäre zählt',world:'Weltweit nutzbar',select:'Sprache auswählen',auto:'Automatisch erkennen',placeholder:'Text hier eingeben oder einfügen...',upload:'Datei hochladen',copy:'Text kopieren',clear:'Leeren',download:'Herunterladen',words:'Wörter',chars:'Zeichen',nospace:'Ohne Leerzeichen',sentences:'Sätze',paragraphs:'Absätze',lines:'Zeilen',spaces:'Leerzeichen',caps:'Großbuchstaben',small:'Kleinbuchstaben',time:'Lesezeit',density:'Top 5 Wortdichte',empty:'Häufig verwendete Wörter erscheinen hier.',why:'Warum diesen kostenlosen Wortzähler nutzen?',how:'Einfacher Wortzähler für Aufsätze, E-Mails und Berichte',howto:'So verwenden Sie den Wortzähler',faq:'Fragen zum Wortzähler',footer:'Kostenlose Online-Textwerkzeuge.',private:'Privat. Schnell. Genau. Immer.',privateText:'Typed or uploaded document text is processed in your browser.'},
 hi:{home:'होम',essay:'निबंध काउंटर',sentence:'वाक्य काउंटर',character:'अक्षर काउंटर',reading:'पढ़ने का समय',blog:'ब्लॉग',contact:'संपर्क करें',hero:'मुफ़्त ऑनलाइन वर्ड काउंटर',intro:'शब्दों और अक्षरों की तेज़ और सटीक गिनती करें।',instant:'तुरंत परिणाम',free:'पूरी तरह मुफ़्त',privacy:'आपकी गोपनीयता महत्वपूर्ण है',world:'दुनिया भर में काम करता है',select:'भाषा चुनें',auto:'स्वचालित पहचान',placeholder:'यहाँ अपना टेक्स्ट लिखें या पेस्ट करें...',upload:'फ़ाइल अपलोड',copy:'टेक्स्ट कॉपी',clear:'साफ़ करें',download:'डाउनलोड',words:'शब्द',chars:'अक्षर',nospace:'स्पेस के बिना',sentences:'वाक्य',paragraphs:'अनुच्छेद',lines:'पंक्तियाँ',spaces:'स्पेस',caps:'बड़े अक्षर',small:'छोटे अक्षर',time:'पढ़ने का समय',density:'शीर्ष 5 शब्द',empty:'आपके सबसे अधिक उपयोग किए गए शब्द यहाँ दिखेंगे।',why:'इस मुफ़्त वर्ड काउंटर का उपयोग क्यों करें',how:'निबंध, ईमेल और रिपोर्ट के लिए आसान वर्ड काउंटर',howto:'वर्ड काउंटर का उपयोग कैसे करें',faq:'वर्ड काउंटर के सवाल',footer:'मुफ़्त ऑनलाइन टेक्स्ट टूल।',private:'निजी। तेज़। सटीक। हमेशा।',privateText:'Typed or uploaded document text is processed in your browser.'},
 zh:{home:'首页',essay:'论文字数统计',sentence:'句子计数器',character:'字符计数器',reading:'阅读时间',blog:'博客',contact:'联系我们',hero:'免费在线字数统计工具',intro:'快速、准确、轻松地统计单词、字符等内容。',instant:'即时结果',free:'完全免费',privacy:'隐私至关重要',world:'全球适用',select:'选择语言',auto:'自动检测',placeholder:'在此输入或粘贴文本...',upload:'上传文件',copy:'复制文本',clear:'清除',download:'下载',words:'单词',chars:'字符',nospace:'不含空格',sentences:'句子',paragraphs:'段落',lines:'行数',spaces:'空格',caps:'大写字母',small:'小写字母',time:'阅读时间',density:'前五个高频词',empty:'常用词语将在输入时显示。',why:'为什么使用免费字数统计工具',how:'适用于论文、邮件和报告的简单字数统计工具',howto:'如何使用字数统计工具',faq:'字数统计常见问题',footer:'免费在线文本工具。',private:'私密、快速、准确。',privateText:'Typed or uploaded document text is processed in your browser.'}
}

const EXTRA = {
 en:{privateTitle:'Privacy-conscious',safe:'Your data is safe',fast:'Super Fast',instant:'Instant results',accurate:'Accurate',accuracy:'Highly accurate counting',signup:'No Sign Up',registration:'No registration required',secure:'Secure & Safe',privacyFirst:'Your privacy comes first',why:'Why use this free word counter',how:'A simple word counter for essays, emails and reports',howto:'How to use the word counter',what:'What this tool counts',faq:'Word counter questions',empty:'Your most-used words will appear here as you type.',benefits:['Counts update in real time as you type or paste.','Free to use with no signup required.','Typed or uploaded document text is processed in your browser.','Phone, tablet or desktop, with nothing to install.'],tips:['Type or paste your text into the box.','Read your counts, which update as you type.','Copy the text, download it as a TXT file, or clear the box and start again.'],footer:'Free online text tools.'},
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
    if (canonical) canonical.href = `https://getcountzy.com${canonicalPath}`
    const ogTitle = document.querySelector('meta[property="og:title"]')
    if (ogTitle) ogTitle.content = page.title
    const ogDescription = document.querySelector('meta[property="og:description"]')
    if (ogDescription) ogDescription.content = page.description
    const ogUrl = document.querySelector('meta[property="og:url"]')
    if (ogUrl) ogUrl.content = `https://getcountzy.com${canonicalPath}`
  }, [page, canonicalPath])
  const [text, setText] = useState(() => { try { return window.location.pathname === '/' ? localStorage.getItem('countzy-home-draft') || '' : '' } catch { return '' } })
  const [countLocale, setCountLocale] = useState('en')
  const [wordTarget, setWordTarget] = useState(() => { try { const saved = Number(localStorage.getItem('countzy-word-target')); return Number.isFinite(saved) && saved >= 1 ? Math.min(10000000, Math.floor(saved)) : 1500 } catch { return 1500 } })
  const [draftSaved, setDraftSaved] = useState(true)
  const [snapshots, setSnapshots] = useState(() => { try { const saved = JSON.parse(localStorage.getItem('countzy-draft-snapshots') || '[]'); return Array.isArray(saved) ? saved.filter((item) => item && typeof item.text === 'string').slice(0, 5) : [] } catch { return [] } })
  const [pendingClearText, setPendingClearText] = useState(null)
  const [undoStack, setUndoStack] = useState([])
  const [redoStack, setRedoStack] = useState([])
  const [findOpen, setFindOpen] = useState(false)
  const [findText, setFindText] = useState('')
  const [replaceText, setReplaceText] = useState('')
  const [pdfTables, setPdfTables] = useState([])
  const t = DICT.en
  const x = EXTRA.en
  useEffect(() => { document.documentElement.lang = 'en-US'; document.documentElement.dir = 'ltr' }, [])
  const [mood, setMood] = useState(() => {
    try {
      const saved = localStorage.getItem('countzy-mood')
      return saved === 'velvet-night-clay' ? 'velvet-night-clay' : 'cloud-frost'
    } catch { return 'cloud-frost' }
  })
  const [msg, setMsg] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingMessage, setProcessingMessage] = useState('')
  const [announce, setAnnounce] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const menuBtnRef = useRef(null)
  const headerRef = useRef(null)
  const areaRef = useRef(null)
  const toastTimer = useRef(null)
  const s = useMemo(() => analyze(text, page ? 'auto' : countLocale), [text, page, countLocale])
  useEffect(() => { if (!page) import('./home-reference-workspace.css') }, [page])
  const microMetrics = useMemo(() => {
    const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter
      ? new Intl.Segmenter(s.detectedLanguage, { granularity: 'word' })
      : null
    const words = segmenter
      ? [...segmenter.segment(text)].filter((part) => part.isWordLike).map((part) => part.segment)
      : (text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) || [])
    const longestWord = words.reduce((longest, word) => word.length > longest.length ? word : longest, '')
    return { averageSentence: s.sentences ? (s.words / s.sentences).toFixed(1) : '—', longestWord: longestWord || '—', speakingTime: formatReading(Math.ceil((s.words / 130) * 60)), readingTime: formatReading(Math.ceil((s.words / 200) * 60)) }
  }, [text, s])

  useEffect(() => { try { localStorage.setItem('countzy-draft-snapshots', JSON.stringify(snapshots)) } catch { /* storage unavailable or full */ } }, [snapshots])
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === 'countzy-mood' && MOODS.some((item) => item.id === event.newValue)) setMood(event.newValue)
      else if (event.key === 'countzy-theme' && (event.newValue === 'dark' || event.newValue === 'light')) {
        const currentIsDark = mood === 'velvet-night-clay'
        if ((event.newValue === 'dark') !== currentIsDark) setMood(event.newValue === 'dark' ? 'velvet-night-clay' : 'cloud-frost')
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [mood])

  useEffect(() => {
    const isNight = mood === 'velvet-night-clay'
    document.documentElement.dataset.mood = mood
    document.documentElement.dataset.theme = isNight ? 'dark' : 'light'
    try {
      localStorage.setItem('countzy-mood', mood)
      localStorage.setItem('countzy-theme', isNight ? 'dark' : 'light')
    } catch { /* private mode */ }
  }, [mood])

  useEffect(() => {
    if (window.location.pathname !== '/') return
    try { localStorage.setItem('countzy-home-draft', text); setDraftSaved(true) } catch { setDraftSaved(false) }
  }, [text])
  useEffect(() => { try { localStorage.setItem('countzy-word-target', String(wordTarget)) } catch {} }, [wordTarget])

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
  const changeEditorText = (nextText) => {
    if (nextText === text) return
    setPendingClearText(null)
    setUndoStack((stack) => [...stack.slice(-99), text])
    setRedoStack([])
    setText(nextText)
    setPdfTables(extractMarkdownTables(nextText))
  }
  const undo = () => {
    if (!undoStack.length) return
    setPendingClearText(null)
    const previous = undoStack[undoStack.length - 1]
    setRedoStack((stack) => [...stack, text])
    setUndoStack((stack) => stack.slice(0, -1))
    setText(previous)
    setPdfTables(extractMarkdownTables(previous))
  }
  const redo = () => {
    if (!redoStack.length) return
    setPendingClearText(null)
    const next = redoStack[redoStack.length - 1]
    setUndoStack((stack) => [...stack, text])
    setRedoStack((stack) => stack.slice(0, -1))
    setText(next)
    setPdfTables(extractMarkdownTables(next))
  }
  const applyCase = (mode) => {
    let next = text
    if (mode === 'upper') next = text.toLocaleUpperCase()
    if (mode === 'lower') next = text.toLocaleLowerCase()
    if (mode === 'title') next = toTitleCase(text)
    if (mode === 'sentence') next = text.toLocaleLowerCase().replace(/(^|[.!?؟۔]+\s*)(\p{L})/gu, (_match, prefix, letter) => prefix + letter.toLocaleUpperCase())
    changeEditorText(next)
  }
  const replaceAll = () => {
    if (!findText) { flash('Enter text to find'); return }
    const next = text.split(findText).join(replaceText)
    if (next === text) { flash('No matches found'); return }
    changeEditorText(next)
    flash('All matches replaced')
  }
  const copy = async () => { try { await navigator.clipboard.writeText(text); flash('Copied') } catch { flash('Copy blocked by browser') } }
  const paste = async () => {
    try { changeEditorText(await navigator.clipboard.readText()); flash('Pasted') }
    catch { areaRef.current?.focus(); flash('Press Ctrl+V or Cmd+V to paste') }
  }
  const clear = () => {
    if (!text) return
    if (s.words >= 250) { setPendingClearText(text); flash('Draft cleared. You can undo this action below.') }
    else setPendingClearText(null)
    setUndoStack((stack) => [...stack.slice(-99), text])
    setRedoStack([])
    setText('')
    setPdfTables([])
    areaRef.current?.focus()
  }
  const undoClear = () => {
    if (pendingClearText === null) return
    const previous = pendingClearText
    setPendingClearText(null)
    changeEditorText(previous)
    flash('Draft restored')
    areaRef.current?.focus()
  }
  const saveSnapshot = () => {
    if (!text.trim()) { flash('Add some text before saving a snapshot'); return }
    const snapshot = { id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 7), savedAt: new Date().toISOString(), text, words: s.words, chars: s.chars }
    setSnapshots((current) => [snapshot, ...current].slice(0, 5))
    flash('Snapshot saved on this device')
  }
  const restoreSnapshot = (snapshot) => { changeEditorText(snapshot.text); setPdfTables(extractMarkdownTables(snapshot.text)); flash('Snapshot restored'); areaRef.current?.focus() }
  const clearSnapshots = () => { setSnapshots([]); try { localStorage.removeItem('countzy-draft-snapshots') } catch {}; flash('Local snapshots cleared') }
  const loadSampleText = () => {
    const sample = "Clear writing starts with a clear idea. Countzy helps writers check word count, character limits, reading time, and repeated keywords while they edit. A useful draft is easy to read, focused on its purpose, and organized into short paragraphs. Review your sentences, remove unnecessary words, and make every paragraph support the main message. Good writing is not only about reaching a word limit; it is about communicating useful information clearly.";
    changeEditorText(sample);
    areaRef.current?.focus();
    flash('Sample text loaded — explore your live writing statistics');
  }
  const saveDownload = (content, filename, type) => {
    const url = URL.createObjectURL(new Blob([content], { type }))
    const a = Object.assign(document.createElement('a'), { href: url, download: filename })
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const download = () => saveDownload(text, 'countzy-text.txt', 'text/plain;charset=utf-8')
  const downloadMarkdown = () => saveDownload('# Countzy Text\n\n' + text + '\n', 'countzy-text.md', 'text/markdown;charset=utf-8')
  const downloadJson = () => saveDownload(JSON.stringify({ app: 'Countzy', exportedAt: new Date().toISOString(), text, stats: { words: s.words, characters: s.chars, charactersWithoutSpaces: s.charsNoSpace, sentences: s.sentences, paragraphs: s.paragraphs, readingTime: formatReading(s.readingSeconds), averageWordsPerSentence: microMetrics.averageSentence, longestWord: microMetrics.longestWord, estimatedSpeakingTime130Wpm: microMetrics.speakingTime, estimatedReadingTime200Wpm: microMetrics.readingTime } }, null, 2), 'countzy-draft.json', 'application/json;charset=utf-8')
  const copyStats = async () => {
    const summary = [
      'Countzy Writing Stats',
      'Words: ' + s.words,
      'Characters (with spaces): ' + s.chars,
      'Characters (without spaces): ' + s.charsNoSpace,
      'Sentences: ' + s.sentences,
      'Paragraphs: ' + s.paragraphs,
      'Reading time (200 wpm): ' + microMetrics.readingTime,
      'Speaking time (130 wpm): ' + microMetrics.speakingTime,
      'Average words per sentence: ' + microMetrics.averageSentence,
      'Longest word: ' + microMetrics.longestWord,
    ].join('\n')
    try { await navigator.clipboard.writeText(summary); flash('Writing stats copied') }
    catch { flash('Copy blocked by browser') }
  }
  const printText = () => window.print()

  const cleanupText = (mode) => {
    let next = text
    if (mode === 'spaces') next = next.replace(/[\t\u00a0 ]{2,}/g, ' ').replace(/^ +| +$/gm, '')
    if (mode === 'empty-lines') next = next.replace(/\n{3,}/g, '\n\n').trim()
    if (mode === 'line-breaks') next = next.replace(/\r\n?/g, '\n').replace(/([^\n])\n(?!\n)/g, '$1 ')
    if (mode === 'quotes') next = next
      .replace(/[“”„‟]/g, '"').replace(/[‘’‚‛]/g, "'")
      .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
      .replace(/\u00A0/g, ' ')
      .replace(/\t/g, ' ')
    if (next !== text) { changeEditorText(next); flash('Text cleanup applied') }
    else flash('No cleanup needed')
  }
  const selectIssue = (issue) => {
    const area = areaRef.current
    if (!area) return
    area.focus()
    area.setSelectionRange(issue.start, issue.end)
    const before = text.slice(0, issue.start)
    const lineHeight = Number.parseFloat(getComputedStyle(area).lineHeight) || 28
    area.scrollTop = Math.max(0, (before.match(/\n/g) || []).length * lineHeight - area.clientHeight / 2)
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

  // Editorial analytics: English readability plus 1-, 2- and 3-word phrase frequency.
  const readability = useMemo(() => {
    if (!text.trim()) return { score: null, grade: 'Add text to calculate' }
    if (s.detectedLanguage !== 'en') return { score: null, grade: 'English text only' }
    const words = text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || []
    const sentenceCount = Math.max(1, (text.match(/[.!?]+(?=\s|$)/g) || []).length || (words.length ? 1 : 0))
    const syllables = words.reduce((total, word) => {
      const normalized = word.toLowerCase().replace(/[^a-z]/g, '')
      if (!normalized) return total
      let count = (normalized.match(/[aeiouy]+/g) || []).length
      if (normalized.endsWith('e') && count > 1 && !normalized.endsWith('le')) count -= 1
      return total + Math.max(1, count)
    }, 0)
    const score = words.length
      ? Math.max(0, Math.min(100, 206.835 - 1.015 * (words.length / sentenceCount) - 84.6 * (syllables / words.length)))
      : null
    const grade = score === null ? 'Add text to calculate'
      : score >= 90 ? 'Very easy'
      : score >= 80 ? 'Easy'
      : score >= 70 ? 'Fairly easy'
      : score >= 60 ? 'Standard'
      : score >= 50 ? 'Fairly difficult'
      : score >= 30 ? 'Difficult'
      : 'Very difficult'
    return { score: score === null ? null : Math.round(score * 10) / 10, grade }
  }, [text, s.detectedLanguage])

  const keywordDensity = useMemo(() => {
    const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter
      ? new Intl.Segmenter(s.detectedLanguage, { granularity: 'word' })
      : null
    const tokens = segmenter
      ? [...segmenter.segment(text)].filter((part) => part.isWordLike).map((part) => ({
          word: part.segment.toLocaleLowerCase(),
          start: part.index,
          end: part.index + part.segment.length,
        }))
      : [...text.matchAll(/[\p{L}\p{N}]+/gu)].map((match) => ({
          word: match[0].toLocaleLowerCase(),
          start: match.index,
          end: match.index + match[0].length,
        }))
    const stopWords = new Set(['the','and','for','are','but','not','you','with','this','that','from','was','were','has','have','had','its','our','your','their','they','them','his','her','she','him','who','what','when','where','why','how','can','will','would','could','should','into','onto','over','under','about','after','before','than','then','also','all','any','each','few','more','most','some','such','only','very','just','like','use','using'])
    const groups = { 1: new Map(), 2: new Map(), 3: new Map() }
    for (let size = 1; size <= 3; size += 1) {
      for (let i = 0; i <= tokens.length - size; i += 1) {
        const parts = tokens.slice(i, i + size)
        if (parts.slice(1).some((part, offset) => !/^\s*$/u.test(text.slice(parts[offset].end, part.start)))) continue
        const phrase = parts.map((part) => part.word).join(' ')
        if (size === 1 && s.detectedLanguage === 'en' && stopWords.has(phrase)) continue
        if (size > 1 && s.detectedLanguage === 'en' && (stopWords.has(parts[0].word) || stopWords.has(parts[parts.length - 1].word))) continue
        const entry = groups[size].get(phrase) || { phrase, count: 0, start: parts[0].start, end: parts[parts.length - 1].end }
        entry.count += 1
        groups[size].set(phrase, entry)
      }
    }
    return Object.fromEntries(Object.entries(groups).map(([size, entries]) => [
      size,
      [...entries.values()].sort((a, b) => b.count - a.count || a.phrase.localeCompare(b.phrase)).slice(0, 6)
        .map((entry) => ({ ...entry, percent: tokens.length ? (entry.count / tokens.length) * 100 : 0 })),
    ]))
  }, [text, s.detectedLanguage])

  const writingIssues = useMemo(() => {
    const found = []
    const add = (type, label, start, end, preview) => found.push({ type, label, start, end, preview: preview.replace(/\s+/g, ' ').slice(0, 92) })
    const passivePattern = /\b(?:am|is|are|was|were|be|being|been)\s+(?:(?:not|never)\s+)?(?:\w+ly\s+)?(?:[\p{L}]+ed|built|done|made|known|seen|taken|given|written|spoken|shown|sent|found|left|kept|held|paid|sold|told|bought|brought|caught|taught|thought|felt|heard|lost|won|grown|thrown|chosen|broken|frozen|driven|eaten|forgotten|forgot|risen|stolen)\b/giu
    for (const match of text.matchAll(passivePattern)) add('passive', 'Possible passive voice', match.index, match.index + match[0].length, match[0])
    const adverbPattern = /\b[\p{L}]{3,}ly\b/giu
    const exceptions = new Set(['family','friendly','lovely','lonely','likely','unlikely','only','early','daily','weekly','monthly','yearly','silly','ugly','lively','elderly','costly','holy'])
    for (const match of text.matchAll(adverbPattern)) {
      if (!exceptions.has(match[0].toLocaleLowerCase())) add('adverb', 'Possible adverb', match.index, match.index + match[0].length, match[0])
    }
    const sentencePattern = /[^.!?؟۔\n]+(?:[.!?؟۔]+|$)/gu
    for (const match of text.matchAll(sentencePattern)) {
      const wordCount = (match[0].match(/[\p{L}\p{N}]+/gu) || []).length
      if (wordCount > 25) add('long', 'Long sentence (' + wordCount + ' words)', match.index, match.index + match[0].length, match[0].trim())
    }
    return found.sort((a, b) => a.start - b.start || a.end - b.end)
  }, [text])

  const highlightKeyword = (phrase) => {
    const area = areaRef.current
    if (!area || !phrase) return
    const lowerText = text.toLocaleLowerCase()
    const lowerPhrase = phrase.toLocaleLowerCase()
    const current = area.selectionEnd || 0
    let start = lowerText.indexOf(lowerPhrase, current)
    if (start < 0) start = lowerText.indexOf(lowerPhrase)
    if (start < 0) return
    area.focus()
    area.setSelectionRange(start, start + phrase.length)
    const before = text.slice(0, start)
    const lineHeight = Number.parseFloat(getComputedStyle(area).lineHeight) || 28
    area.scrollTop = Math.max(0, (before.match(/\n/g) || []).length * lineHeight - area.clientHeight / 2)
  }

  const characterLimits = [
    { label: 'Meta Title', limit: 60, note: 'Recommended maximum 60' },
    { label: 'Meta Description', limit: 160, note: 'Recommended maximum 160' },
    { label: 'X / Twitter', limit: 280, note: 'Post character limit 280' },
    { label: 'LinkedIn', limit: 3000, note: 'Post character limit 3,000' },
  ]
  const densityColors = ['#001F3F', '#003366', '#0047AB', '#0066CC', '#3399FF']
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
    <div className={page ? "app" : `app homepage-sidebar-layout${menuOpen ? " sidebar-collapsed" : ""}`}>
      <a className="skip" href="#counter">Skip to the word counter</a>
      <header ref={headerRef} className={`nav soft-header${!page ? " homepage-sidebar" : ""}${!page && menuOpen ? " sidebar-collapsed" : ""}`}>
        <a className="brand-placeholder" href="/" aria-label="Countzy home">
          <svg className="countzy-brand-mark" viewBox="0 0 40 40" width="36" height="36" fill="none" aria-hidden="true" focusable="false">
            <rect x="1" y="1" width="38" height="38" rx="12" stroke="currentColor" strokeWidth="1.5" />
            <path d="M27.5 13.5a10 10 0 1 0 0 13M13 16h13M13 21h10M13 26h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="countzy-brand-text">Countzy<small>Free, private in browser</small></span>
        </a>
        <nav id="site-nav" className={`header-nav${menuOpen ? ' open' : ''}`} aria-label="Main navigation" onClick={(e) => { if (e.target.closest('a')) setMenuOpen(false) }}>
          <a href="/" aria-current={page ? undefined : "page"}><svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10" /></svg><span>Word Counter</span></a>
          <a href="/character-counter/" aria-current={pageKey.includes('character-counter') ? 'page' : undefined}><svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M7 5 3.5 12 7 19M17 5l3.5 7-3.5 7M14 4l-4 16" /></svg><span>Character Counter</span></a>
          <a href="/sentence-counter/" aria-current={pageKey.includes('sentence-counter') ? 'page' : undefined}><svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 6h13M4 11h10M4 16h8" /><circle cx="19" cy="17" r="1.5" /></svg><span>Sentence Counter</span></a>
          <a href="/read-time-calculator/" aria-current={pageKey.includes('read-time-calculator') ? 'page' : undefined}><svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></svg><span>Reading Time</span></a>
          <a href="/seo-character-counter/" aria-current={pageKey.includes('seo-character-counter') ? 'page' : undefined}><svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8 9h8M8 13h5M8 17h3" /></svg><span>SEO Character Counter</span></a>
          <a href="/blog/" aria-current={pageKey.includes('/blog') ? 'page' : undefined}><svg className="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5zM4 6h16M8 10h8M8 14h7" /></svg><span>Blog</span></a>
        </nav>
        <div className="nav-tools">
          <ThemeToggle dark={mood === 'velvet-night-clay'} onToggle={() => {
            setMood((current) => current === 'velvet-night-clay' ? 'cloud-frost' : 'velvet-night-clay')
          }} />
          <button ref={menuBtnRef} type="button" className="icon-btn menu-btn" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-controls="site-nav" aria-label={menuOpen ? 'Close menu' : 'Open menu'}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">{menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg></button>
        </div>
      </header>
      <main>
        <section className={`hero hero-top ${page ? "tool-hero" : "home-hero"}`}>
          <div className="hero-copy">
            {!page && <h1 className="countzy-reference-title">Free Online Word Counter &amp; Text Analysis Tool</h1>}
            {!page && <p className="countzy-reference-intro">Count words, characters, sentences, lines, paragraphs, and reading time in real-time.</p>}
            {page && <h1 className={(page?.h1 || t.hero) === 'Free Word Counter Online' ? 'hero-title' : undefined}>{(page?.h1 || t.hero) === 'Free Word Counter Online' ? <><span>Free</span><span className="hero-title-highlight">Word Counter</span><span>Online</span></> : (page?.h1 || t.hero).split(/(Word Counter)/i).map((part, index) => part.toLowerCase() === 'word counter' ? <span className="gradient-or-blue" key={index}>{part}</span> : part)}</h1>}
            {page && <p>{page.intro}</p>}
            <div className="hero-pills" aria-label="Tool benefits">
              <span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.2 2.8 2.7 6.2-6.1" /></svg>100% Free</span>
              <span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.2 2.8 2.7 6.2-6.1" /></svg>No Signup</span>
              <span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.2 2.8 2.7 6.2-6.1" /></svg>Private in Browser</span>
            </div>
          </div>
        </section>
        <section className="dashboard-wrap countzy-home-workspace">
          <div className="dashboard-card">
            <div className="dashboard-tool" id="counter">
              <div className="editor-column">
                <h2 className="sr">Text editing tools</h2>
                <label className="sr" htmlFor="text">Your text</label>
                <div className="actions">
                  <button type="button" className="btn sample-text-btn" onClick={loadSampleText}>Load Sample</button>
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

                        changeEditorText(extractedText)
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
                  <button type="button" className="btn copy-btn" onClick={copy} disabled={!text}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>Copy Text</button>
                  <button type="button" className="btn clear-btn" onClick={clear} disabled={!text}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6"/><path d="m6 7 1 13h10l1-13M9 7V4h6v3"/></svg>{t.clear}</button>
                  <button type="button" className="btn download-btn" onClick={download} disabled={!text}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v12m-5-5 5 5 5-5"/><path d="M4 17v3h16v-3"/></svg>Download Text</button>
                  {!page && <button type="button" className="btn home-case-action" onClick={() => document.querySelector('.editor-case-tools')?.scrollIntoView({behavior:'smooth',block:'center'})}>Case Converter</button>}
                  {!page && <button type="button" className="btn home-grammar-action" onClick={() => document.querySelector('.writing-issues')?.scrollIntoView({behavior:'smooth',block:'center'})}>Check Grammar</button>}
                  {!page && <label className="home-language"><span>Select Language</span><select value={countLocale} onChange={e => setCountLocale(e.target.value)} aria-label="Select counting language">{[['auto','Auto'],['en','English'],['ur','Urdu'],['ar','Arabic'],['es','Spanish'],['de','German'],['hi','Hindi'],['zh','Chinese'],['ja','Japanese'],['ko','Korean']].map(([code,name]) => <option key={code} value={code}>{name}</option>)}</select></label>}
                </div>
                <textarea id="text" ref={areaRef} dir="auto" value={text} onChange={(e) => changeEditorText(e.target.value)} onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() }
                  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo() }
                }} placeholder={page ? t.placeholder : "Start typing or paste your content here...\n(Get real-time word count, paragraph metrics, and smart writing statistics instantly)"} spellCheck="true" />

                <div className="editor-trust-strip" aria-label="Privacy and access"><span>✓ 100% Free</span><span>✓ No Signup</span><span>✓ Private in Browser</span></div>
                {!page && <div className="home-reference-features"><span><b><Icon name="words" /></b>Real-Time Counter</span><span><b><Icon name="chars" /></b>Grammar &amp; Spell Check</span><span><b><Icon name="reading" /></b>Reading Time</span><span><b><Icon name="lines" /></b>Word Density Analysis</span></div>}
                {!page && <div className="home-mobile-feature"><Icon name="chars" /> Mobile Friendly</div>}
                <details className="secondary-tools-drawer">
                  <summary>More writing tools</summary>
                <section className="snapshot-panel" aria-label="Draft snapshots">
                  <div className="snapshot-heading"><div><h3>Draft Snapshots</h3><p>Saved only in this browser. Up to 5 versions.</p></div><button type="button" className="editor-tool-btn" onClick={saveSnapshot} disabled={!text.trim()}>Save Snapshot</button></div>
                  {snapshots.length ? <><ul className="snapshot-list">{snapshots.map((snapshot) => { const delta = s.words - snapshot.words; return <li key={snapshot.id}><span><strong>{snapshot.words.toLocaleString()} words</strong><small>{new Date(snapshot.savedAt).toLocaleString()}</small></span><span className={'snapshot-delta' + (delta > 0 ? ' is-positive' : delta < 0 ? ' is-negative' : '')}>{delta > 0 ? '+' + delta : delta} words</span><button type="button" className="editor-tool-btn" onClick={() => restoreSnapshot(snapshot)}>Restore</button></li> })}</ul><button type="button" className="editor-tool-btn snapshot-clear" onClick={clearSnapshots}>Clear Snapshots</button></> : <p className="snapshot-empty">No snapshots saved yet. Save a draft version to compare changes later.</p>}
                </section>
                <section className="smart-cleanup-panel" aria-label="Smart text cleanup">
                  <h3>Smart Text Cleanup</h3>
                  <div className="cleanup-actions">
                    <button type="button" className="editor-tool-btn" onClick={() => cleanupText('spaces')} disabled={!text}>Extra spaces</button>
                    <button type="button" className="editor-tool-btn" onClick={() => cleanupText('empty-lines')} disabled={!text}>Empty lines</button>
                    <button type="button" className="editor-tool-btn" onClick={() => cleanupText('line-breaks')} disabled={!text}>Line breaks</button>
                    <button type="button" className="editor-tool-btn" onClick={() => cleanupText('quotes')} disabled={!text}>Quotes &amp; formatting</button>
                  </div>
                </section>
                <section className="multi-export-panel" aria-label="Multi-format export">
                  <h3>Export &amp; Share</h3>
                  <div className="cleanup-actions">
                    <button type="button" className="editor-tool-btn" onClick={copyStats} disabled={!text}>Copy Stats Card</button>
                    <button type="button" className="editor-tool-btn" onClick={download} disabled={!text}>Download .TXT</button>
                    <button type="button" className="editor-tool-btn" onClick={downloadMarkdown} disabled={!text}>Download .MD</button>
                    <button type="button" className="editor-tool-btn" onClick={downloadJson} disabled={!text}>Download .JSON</button>
                    <button type="button" className="editor-tool-btn" onClick={printText} disabled={!text}>Print / PDF</button>
                  </div>
                </section>
                <div className="editor-toolbar" role="toolbar" aria-label="Text editing toolbar">
                  <div className="editor-history">
                    <button type="button" className="editor-tool-btn" onClick={undo} disabled={!undoStack.length} aria-label="Undo" title="Undo (Ctrl+Z)">↶ <span>Undo</span></button>
                    <button type="button" className="editor-tool-btn" onClick={redo} disabled={!redoStack.length} aria-label="Redo" title="Redo (Ctrl+Y)">↷ <span>Redo</span></button>
                  </div>
                  <div className="editor-case-tools" aria-label="Case converters">
                    <button type="button" className="editor-tool-btn" onClick={() => applyCase('upper')}>UPPER</button>
                    <button type="button" className="editor-tool-btn" onClick={() => applyCase('lower')}>lower</button>
                    <button type="button" className="editor-tool-btn" onClick={() => applyCase('title')}>Title Case</button>
                    <button type="button" className="editor-tool-btn" onClick={() => applyCase('sentence')}>Sentence</button>
                  </div>
                  <button type="button" className="editor-tool-btn find-toggle" onClick={() => setFindOpen((open) => !open)} aria-expanded={findOpen}>Find &amp; Replace</button>
                </div>
                {findOpen && <div className="find-replace-panel">
                  <label>Find <input value={findText} onChange={(e) => setFindText(e.target.value)} placeholder="Text to find" /></label>
                  <label>Replace with <input value={replaceText} onChange={(e) => setReplaceText(e.target.value)} placeholder="Replacement text" /></label>
                  <button type="button" className="btn copy-btn" onClick={replaceAll} disabled={!findText}>Replace All</button>
                </div>}
                </details>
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
                <section className="print-export-sheet" aria-hidden="true">
                  <div className="print-export-title">Countzy — Text Export</div>
                  <pre>{text}</pre>
                  <p>Words: {s.words} | Characters: {s.chars} | Sentences: {s.sentences} | Paragraphs: {s.paragraphs} | Reading time: {formatReading(s.readingSeconds)}</p>
                </section>
                <p className="sr" aria-live="polite" aria-atomic="true">{announce}</p>
                {pendingClearText !== null && <div className="clear-undo-notice" role="status"><span>Large draft cleared. Restore it?</span><button type="button" className="editor-tool-btn" onClick={undoClear}>Undo clear</button></div>}
                <div className="editor-status-bar">
                  {isProcessing && <div className="upload-progress" role="status" aria-live="polite"><span className="upload-progress-spinner" aria-hidden="true" /><span>{processingMessage || "Processing your file..."}</span></div>}
                  <p className="toast" role="status">{msg}</p>
                  {<div className="home-draft-status"><span>{draftSaved ? "✓ Auto-save: Enabled" : "Auto-save unavailable"}</span><label>Target words <input type="number" min="1" max="10000000" value={wordTarget} onChange={e => setWordTarget(Math.min(10000000, Math.max(1, Math.floor(Number(e.target.value) || 1))))} /></label><span>{Math.round(s.words / wordTarget * 100)}% reached</span><progress max={wordTarget} value={Math.min(s.words, wordTarget)} aria-label="Word target progress" /></div>}
                </div>
  

              
              {page && <section className="density-card" aria-label="Top five word density">
                  <h2>{t.density}</h2>
                  {density.items.length ? <>
                    <div className="density-content word-frequency-list">
                      <div className="countzy-density-ring" style={{ background: densityGradient }} aria-hidden="true"><span>{Math.round(densityTopShare)}%<small>Top 5 share</small></span></div>
                      <ul aria-label="Most frequently used words">{density.items.map(([word, count]) => <li key={word}>
                        <span className="word-frequency-name">{word}</span>
                        <span className="word-frequency-track" aria-hidden="true"><span style={{ width: `${(count / Math.max(1, density.items[0]?.[1] || 1)) * 100}%` }} /></span>
                        <b>{Math.round((count / Math.max(1, density.total)) * 100)}%</b>
                      </li>)}</ul>
                    </div>
                  </> : <p className="density-empty">Your keyword frequency will appear here when you enter or load text.</p>}
                </section>}
              </div>
              <aside className="stats-column" aria-label="Live text statistics">
                <h2>Advanced Text Analysis</h2>
                {page && <div className="stats-grid">
                  <Tile k="words" value={n(s.words)} label={t.words} />
                  <Tile k="chars" value={n(s.chars)} label={t.chars} />
                  <Tile k="nospace" value={n(s.charsNoSpace)} label={t.nospace} />
                  <Tile k="sentences" value={n(s.sentences)} label={t.sentences} />
                  <Tile k="paragraphs" value={n(s.paragraphs)} label={t.paragraphs} />
                  <Tile k="reading" value={formatReading(s.readingSeconds)} label={t.time} />
                </div>}
                {!page && <div className="stats-grid home-inline-stats">
                  <Tile k="words" value={n(s.words)} label={t.words} />
                  <Tile k="chars" value={n(s.chars)} label={t.chars} />
                  <Tile k="sentences" value={n(s.sentences)} label={t.sentences} />
                  <Tile k="paragraphs" value={n(s.paragraphs)} label={t.paragraphs} />
                  <Tile k="lines" value={n(s.lines)} label={t.lines} />
                  <Tile k="spaces" value={n(s.spaces)} label={t.spaces} />
                  <Tile k="reading" value={formatReading(s.readingSeconds)} label={t.time} />
                </div>}
                <section className="micro-metrics" aria-label="Reading and writing micro metrics"><h3>Writing Pace</h3><div className="micro-metrics-grid"><div><span>Avg Words/Sentence</span><strong>{microMetrics.averageSentence}</strong></div><div><span>Longest Word</span><strong title={microMetrics.longestWord}>{microMetrics.longestWord}</strong></div><div><span>Speaking · 130 wpm</span><strong>{microMetrics.speakingTime}</strong></div><div><span>Reading · 200 wpm</span><strong>{microMetrics.readingTime}</strong></div></div></section>
                <section className="ad-placeholder ad-sidebar" aria-label="Advertisement space">
                  <span>Advertisement</span>
                  <div className="ad-placeholder-box" aria-hidden="true"></div>
                </section>
                <section className="analytics-panel" aria-label="Writing analytics">
                  <h2>{page ? "Analytics Panel" : "Readability & writing style"}</h2>
                  <div className="readability-card">
                    <div><strong>Flesch Reading Ease</strong><span>{readability.grade}</span></div>
                    <b className="readability-ring" style={{ "--score": `${Math.max(0, Math.min(100, readability.score || 0))}%` }}>{readability.score === null ? '—' : readability.score}</b>
                    <p>{readability.score === null ? (text.trim() ? readability.grade : "Add text or load the sample to calculate reading ease.") : 'Higher scores indicate easier-to-read English text.'}</p>
                  </div>
                  <div className="character-limits">
                    <h3>Social &amp; SEO character limits</h3>
                    {characterLimits.map((item) => {
                      const count = s.chars
                      const percent = Math.min(100, (count / item.limit) * 100)
                      const over = count > item.limit
                      return <div className="limit-row" key={item.label}>
                        <div className="limit-heading"><strong>{item.label}</strong><span>{n(count)} / {n(item.limit)}</span></div>
                        <div className="limit-track" role="progressbar" aria-label={item.label + ' character usage'} aria-valuemin="0" aria-valuemax={item.limit} aria-valuenow={Math.min(item.limit, count)}>
                          <span className={over ? 'over-limit' : ''} style={{ width: percent + '%' }} />
                        </div>
                        <small>{over ? 'Over recommended limit by ' + n(count - item.limit) + ' characters' : item.note}</small>
                      </div>
                    })}
                  </div>
                  <section className="writing-issues" aria-label="Writing style issues">
                    <h3>Writing Style / Issue Highlighter</h3>
                    <p className="analytics-hint">Select an issue to jump to and highlight the matching text in the editor.</p>
                    {writingIssues.length ? <ul>{writingIssues.slice(0, 30).map((issue, index) => (
                      <li key={issue.type + '-' + issue.start + '-' + index}>
                        <button type="button" className="issue-highlight-btn" onClick={() => selectIssue(issue)}>
                          <span><b>{issue.label}</b><small>{issue.preview}</small></span>
                          <em>{issue.type}</em>
                        </button>
                      </li>
                    ))}</ul> : <p className="analytics-empty">{text.trim() ? "No common style flags found. Keep reviewing for context and meaning." : "Add text or load the sample to see writing-style suggestions."}</p>}
                    {writingIssues.length > 30 && <p className="analytics-hint">Showing the first 30 of {writingIssues.length} flags.</p>}
                  </section>
                  <div className="keyword-analytics">
                    <h3>Keyword Density</h3>
                    <p className="analytics-hint">Click a keyword to select its next occurrence in your text.</p>
                    {[1, 2, 3].map((size) => <div className="keyword-group" key={size}>
                      <h4>{size}-word {size === 1 ? 'keywords' : 'phrases'}</h4>
                      {keywordDensity[size].length ? <ul>{keywordDensity[size].map((item) => (
                        <li key={item.phrase}>
                          <button type="button" className="keyword-highlight-btn" onClick={() => highlightKeyword(item.phrase)} title={'Find ' + item.phrase + ' in the editor'}>
                            <span>{item.phrase}</span><b>{item.count} · {item.percent.toFixed(1)}%</b>
                          </button>
                        </li>
                      ))}</ul> : <p className="analytics-empty">Enter or load sample text to see keyword and phrase frequency.</p>}
                    </div>)}
                  </div>
                </section>
                {!page && <section className="density-card home-density-card" aria-label="Top five word density">
                  <h2>{t.density}</h2>
                  {density.items.length ? <>
                    <div className="density-content word-frequency-list">
                      <ul aria-label="Most frequently used words">{density.items.map(([word, count]) => <li key={word}>
                        <span className="word-frequency-name">{word}</span>
                        <span className="word-frequency-track" aria-hidden="true"><span style={{ width: `${(count / Math.max(1, density.items[0]?.[1] || 1)) * 100}%` }} /></span>
                        <b>{Math.round((count / Math.max(1, density.total)) * 100)}%</b>
                      </li>)}</ul>
                    </div>
                  </> : <p className="density-empty">Your keyword frequency will appear here when you enter or load text.</p>}
                </section>}
</aside>
            </div>
          </div>
          <section className="ad-placeholder ad-banner" aria-label="Advertisement space">
            <span>Advertisement</span>
            <div className="ad-placeholder-box" aria-hidden="true"></div>
          </section>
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
          {page?.reference && (
            <section className="seo-reference" aria-labelledby="seo-reference-heading">
              <h3 id="seo-reference-heading">{page.reference.heading}</h3>
              <p>{page.reference.note}</p>
              <div className="seo-reference-scroll">
                <table>
                  <thead><tr>{page.reference.columns.map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead>
                  <tbody>{page.reference.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>
                  ))}</tbody>
                </table>
              </div>
            </section>
          )}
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
            <li><b>Paragraphs:</b> groups of non-empty lines separated by a blank line.</li>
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
      {!page && <Suspense fallback={null}><FeedbackSection /></Suspense>}
      <footer id="contact" className="site-footer-v2">
        <div className="site-footer-v2-inner">
          <div className="site-footer-v2-grid">
            <div className="site-footer-v2-brand">
              <a className="site-footer-v2-logo" href="/" aria-label="Countzy home"><LogoMark size={32}/><span>Countzy</span></a>
              <p>Free online writing tools to help you write with clarity. Your text stays in your browser.</p>
            </div>
            <div className="site-footer-v2-column">
              <h2>Tools</h2>
              <nav aria-label="Footer tools">
                <a href="/">Word Counter</a>
                <a href="/essay-word-counter/">Essay Counter</a>
                <a href="/character-counter/">Character Counter</a>
                <a href="/sentence-counter/">Sentence Counter</a>
                <a href="/read-time-calculator/">Reading Time</a>
                <a href="/meta-description-checker/">Meta Description Checker</a>
                <a href="/seo-character-counter/">SEO Character Counter</a>
                <a href="/social-media-character-counter/">Social Media Character Counter</a>
              </nav>
            </div>
            <div className="site-footer-v2-column">
              <h2>Guides</h2>
              <nav aria-label="Writing guides">
                <a href="/blog/">All Guides</a>
                <a href="/blog/how-to-count-words-in-an-essay/">Essay Word Count</a>
                <a href="/blog/word-count-vs-character-count/">Words vs Characters</a>
                <a href="/blog/how-to-write-clear-sentences/">Clear Sentences</a>
                <a href="/about/">About Countzy</a>
              </nav>
            </div>
            <div className="site-footer-v2-column">
              <h2>Privacy</h2>
              <nav aria-label="Privacy and legal links">
                <a href="/privacy-policy/">Privacy Policy</a>
                <a href="/terms-of-use/">Terms of Use</a>
                <a href="/disclaimer/">Disclaimer</a>
              </nav>
            </div>
            <div className="site-footer-v2-column">
              <h2>Contact</h2>
              <nav aria-label="Contact links">
                <a href="/contact/">Contact Countzy</a>
              </nav>
              <p className="site-footer-v2-contact-note">Questions or feedback? Visit our contact page.</p>
            </div>
          </div>
          <div className="site-footer-v2-bottom">
            <span>© {new Date().getFullYear()} Countzy. All rights reserved.</span>
            <span className="site-footer-v2-private"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/></svg>Private by design</span>
          </div>
        </div>
      </footer>
    </div>
  )
}