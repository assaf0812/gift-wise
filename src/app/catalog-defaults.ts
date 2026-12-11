import { Category, Gift, normalizeGift } from './models';

export interface GiftThemePreset {
  id: string;
  label: string;
  gradient: string;
  iconSvg: string;
}

type GiftSeed = Omit<Gift, 'categories' | 'orgIds' | 'createdAt'> & { category: Category };

const DEFAULT_GIFT_SEEDS: GiftSeed[] = [
  {
    id: 'espresso-nomad',
    title: 'מכונת אספרסו ניידת BaristaGo Pro',
    shortDescription: 'אספרסו עשיר עם קרמה מושלמת בלחיצת כפתור – במשרד, בטיול או ברכב.',
    fullDescription: 'מכונת אספרסו אלחוטית קומפקטית ומתקדמת המשלבת לחץ חליטה מקצועי של 20 בר עם חימום מים מהיר. מתאימה לקפסולות נספרסו וגם לקפה טחון טרי, ומאפשרת ליהנות מקפה של בית קפה בכל מקום בעולם.',
    whyItsGreat: 'משלבת עיצוב מינימליסטי יוקרתי עם שימושיות יומיומית ממכרת – מתנה שכל חובב קפה מתלהב ממנה מהרגע הראשון.',
    price: 420,
    category: 'קולינריה',
    occasion: 'יום הולדת / מתנה לעובדים',
    gradient: 'linear-gradient(135deg, #78350f 0%, #b45309 55%, #d97706 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M18 8h1a4 4 0 010 8h-1M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8zm4-7v3m4-3v3m4-3v3" /></svg>`,
    whatsIncluded: [
      'מכונת אספרסו ניידת בגימור אלומיניום מוברש',
      'מתאם לקפסולות + סלסילה לקפה טחון',
      'כבל טעינה מהיר USB-C ונרתיק נשיאה קשיח',
      'כוס תרמית מובנית מנירוסטה'
    ],
    suitableFor: ['חובבי קפה', 'אנשי הייטק', 'מטיילים', 'מתנה למנהל/ת'],
    deliveryInfo: 'משלוח שליח עד הבית תוך 1–2 ימי עסקים באריזת מתנה מהודרת.',
    rating: 4.9,
    reviewsCount: 142,
    badge: 'הנמכר ביותר'
  },
  {
    id: 'anc-headphones',
    title: 'אוזניות פרימיום מבטלות רעשים StudioPulse',
    shortDescription: 'סאונד היקפי צלול עם סינון רעשים אקטיבי חכם ו-45 שעות סוללה.',
    fullDescription: 'אוזניות Over-Ear ארגונומיות בעלות כריות Memory Foam רכות במיוחד, טכנולוגיית ביטול רעשים אדפטיבית המתאימה את עצמה לסביבה, וחיבור מרובה מכשירים למעבר חלק בין המחשב לסמארטפון.',
    whyItsGreat: 'מעניקות שקט מיידי וריכוז מקסימלי בעבודה, בטיסות או בבית, עם איכות שמע שמגלה מחדש כל שיר.',
    price: 680,
    category: 'טכנולוגיה',
    occasion: 'הישג מיוחד / יום הולדת עגול',
    gradient: 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 55%, #6366f1 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M3 18v-6a9 9 0 0118 0v6M3 18a3 3 0 003 3h1a2 2 0 002-2v-3a2 2 0 00-2-2H3v4zm18 0a3 3 0 01-3 3h-1a2 2 0 01-2-2v-3a2 2 0 012-2h4v4z" /></svg>`,
    whatsIncluded: [
      'אוזניות אלחוטיות StudioPulse ANC',
      'קייס נסיעות קשיח מעוצב',
      'כבל אודיו 3.5 מ״מ + מתאם למטוס',
      'אחריות יבואן רשמי ל-24 חודשים'
    ],
    suitableFor: ['חובבי מוזיקה', 'עובדים מהבית', 'טסים לחו״ל', 'גיימרים'],
    deliveryInfo: 'משלוח חינם עד הבית תוך 24–48 שעות.',
    rating: 4.8,
    reviewsCount: 98,
    badge: 'בחירת העורכים'
  },
  {
    id: 'chef-tasting-experience',
    title: 'ארוחת טעימות זוגית במסעדת שף',
    shortDescription: 'חוויה קולינרית בת 7 מנות ויין מותאם באחת ממסעדות השף המובילות.',
    fullDescription: 'שובר חוויה פתוח לבחירה מתוך נבחרת של 15 מסעדות שף מוערכות בתל אביב, ירושלים והצפון. הארוחה כוללת תפריט טעימות עונתי עשיר, פתיחים, מנות עיקריות, קינוח זוגי וכוס יין לכל סועד.',
    whyItsGreat: 'חוויות יוצרות זיכרונות שנשארים הרבה אחרי שהמתנה נפתחת – מתנה מרגשת לזוגות ולאוהבי אוכל טוב.',
    price: 590,
    category: 'חוויות',
    occasion: 'יום נישואין / מתנה זוגית',
    gradient: 'linear-gradient(135deg, #881337 0%, #be123c 55%, #f43f5e 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M21 15.546c-.523 0-1.046.151-1.5.454a2.704 2.704 0 01-3 0 2.704 2.704 0 00-3 0 2.704 2.704 0 01-3 0 2.704 2.704 0 00-3 0 2.704 2.704 0 01-3 0A1.75 1.75 0 013 15.546V12a9 9 0 0118 0v3.546zM12 3v2m0 14v2" /></svg>`,
    whatsIncluded: [
      'שובר דיגיטלי / מודפס בתוקף לשנתיים',
      'ארוחת טעימות זוגית מלאה (7 מנות)',
      '2 כוסות יין בוטיק ישראלי',
      'אפשרות להמרה חופשית למגוון חוויות אחרות'
    ],
    suitableFor: ['זוגות', 'הורים', 'חובבי קולינריה', 'מתנת תודה מיוחדת'],
    deliveryInfo: 'נשלח מיידית ב-SMS/מייל או במעטפת זהב עם שליח.',
    rating: 4.9,
    reviewsCount: 215
  },
  {
    id: 'smart-desk-lamp',
    title: 'מנורת שולחן חכמה עם טעינה אלחוטית AuraLight',
    shortDescription: 'תאורה נעימה לעיניים בעיצוב נורדי, משטח טעינה מהיר ושעון מינימליסטי.',
    fullDescription: 'גוף תאורה שולחני המשלב זרוע אלומיניום דקה, 4 מצבי טמפרטורת צבע (מתאורת קריאה חמה ועד אור יום ממוקד), ומשטח טעינה אלחוטית בתקן Qi המשולב בבסיס העץ הטבעי.',
    whyItsGreat: 'משדרגת מיידית כל שולחן עבודה או שידת לילה, חוסכת כבלים מיותרים ומוסיפה אווירה חמימה ואינטליגנטית.',
    price: 230,
    category: 'לבית ולמשרד',
    occasion: 'חנוכת בית / התחלה חדשה',
    gradient: 'linear-gradient(135deg, #0f766e 0%, #0d9488 55%, #14b8a6 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>`,
    whatsIncluded: [
      'מנורת AuraLight בגימור אלון ואלומיניום',
      'ספק כוח תואם וכבל קלוע',
      'מדריך התאמת תאורה לשעות היום'
    ],
    suitableFor: ['סטודנטים', 'עובדים מהבית', 'חנוכת בית', 'חובבי עיצוב'],
    deliveryInfo: 'משלוח עד הבית תוך 2 ימי עסקים.',
    rating: 4.7,
    reviewsCount: 84,
    badge: 'תמורה מעולה'
  },
  {
    id: 'boutique-spa-day',
    title: 'בוקר של שלווה: ספא בוטיק וארוחת בוקר',
    shortDescription: 'עיסוי שוודי/רקמות עמוק 50 דקות, גישה למתקני הספא וארוחת בוקר עשירה.',
    fullDescription: 'חבילת פינוק והתחדשות באחד ממתחמי הספא היוקרתיים בארץ. כוללת קבלת פנים עם חליטות צמחים, עיסוי מקצועי לבחירה, שימוש חופשי בסאונה, חמאם ובריכת מלח, וארוחת בוקר מול הנוף.',
    whyItsGreat: 'המתנה האולטימטיבית למי שעובד קשה וזקוק לפסק זמן אמיתי של רוגע וטעינת מצברים.',
    price: 460,
    category: 'חוויות',
    occasion: 'יום הולדת / פינוק אישי',
    gradient: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 55%, #a78bfa 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>`,
    whatsIncluded: [
      'עיסוי גוף מלא למשך 50 דקות',
      'חלוק מגבת, נעלי ספא ולוקר אישי',
      'כניסה חופשית למתחם הסאונות והבריכה',
      'ארוחת בוקר עשירה בבית הקפה של הספא'
    ],
    suitableFor: ['אמא / אבא', 'בת/בן זוג', 'חברה טובה', 'יולדת טרייה'],
    deliveryInfo: 'קבלת שובר דיגיטלי מיידי לנייד או למייל.',
    rating: 4.9,
    reviewsCount: 176
  },
  {
    id: 'smart-notebook',
    title: 'מחברת חכמה רב-פעמית NoteSync + עט דיגיטלי',
    shortDescription: 'כותבים בכתב יד טבעי ומסנכרנים מיידית לענן ב-PDF, מוחקים ומשתמשים שוב.',
    fullDescription: 'מחברת חדשנית בעלת דפים סינתטיים עמידים המעניקים תחושת כתיבה חלקה של נייר איכותי. סריקה מהירה באפליקציה מעבירה את הסיכומים ישירות ל-Google Drive, Notion או למייל, ולאחר מכן ניתן לנגב את הדף ולהתחיל מחדש.',
    whyItsGreat: 'שילוב גאוני בין החוויה היצירתית של כתיבה ביד לבין הסדר והנגישות של העולם הדיגיטלי – וגם ידידותית לסביבה.',
    price: 185,
    category: 'לבית ולמשרד',
    occasion: 'קידום בעבודה / לימודים',
    gradient: 'linear-gradient(135deg, #1e293b 0%, #334155 55%, #475569 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>`,
    whatsIncluded: [
      'מחברת NoteSync בגודל A5 (36 עמודים רב-פעמיים)',
      'עט Pilot FriXion ייעודי',
      'מטלית מיקרופייבר לניקוי מהיר',
      'גישה מלאה לאפליקציית הסריקה החכמה'
    ],
    suitableFor: ['מנהלי פרויקטים', 'סטודנטים', 'כותבים ויוצרים', 'מתנה לצוות'],
    deliveryInfo: 'משלוח מהיר תוך 1–2 ימי עסקים.',
    rating: 4.6,
    reviewsCount: 63
  },
  {
    id: 'wine-sommelier-box',
    title: 'מארז יינות בוטיק ואביזרי סומלייה',
    shortDescription: 'שני יינות זוכי מדליות מיקבי בוטיק בגליל לצד פותחן חשמלי ומאוורר יין.',
    fullDescription: 'מארז עץ יוקרתי הכולל קברנה סוביניון ושרדונה מיושנים בחביות עץ אלון מיקבים משפחתיים מובחרים, בליווי סט אביזרי מזיגה מקצועיים לשדרוג כל ארוחת ערב או אירוח.',
    whyItsGreat: 'מתנה קלאסית עם טוויסט מודרני שמשדרת יוקרה, טעם טוב ותשומת לב לפרטים הקטנים.',
    price: 340,
    category: 'קולינריה',
    occasion: 'חג / אירוח / תודה',
    gradient: 'linear-gradient(135deg, #4a044e 0%, #86198f 55%, #a21caf 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`,
    whatsIncluded: [
      'בקבוק קברנה סוביניון רזרב 750 מ״ל',
      'בקבוק שרדונה גלילי 750 מ״ל',
      'פותחן יין חשמלי + פקק ואקום',
      'קופסת עץ מעוצבת עם חריטת ברכה'
    ],
    suitableFor: ['מארחים', 'חובבי יין', 'מתנות לחג', 'לקוחות עסקיים'],
    deliveryInfo: 'משלוח מבוקר טמפרטורה עד בית הלקוח.',
    rating: 4.8,
    reviewsCount: 119
  },
  {
    id: 'urban-backpack',
    title: 'תיק גב אורבני חכם NomadPack 20L',
    shortDescription: 'עמיד למים, תא מרופד למחשב נייד, יציאת טעינה חיצונית ועיצוב ארגונומי.',
    fullDescription: 'תיק גב יומיומי המשלב אסתטיקה נקייה עם הנדסת אנוש מתקדמת. עשוי מבד ממוחזר דוחה מים, בעל רוכסנים נסתרים נגד גניבות, רצועה להלבשה על טרולי וחלוקה פנימית חכמה.',
    whyItsGreat: 'מלווה נאמן ליום-יום ולנסיעות שנראה אלגנטי גם בפגישה עסקית וגם בטיול סוף שבוע.',
    price: 390,
    category: 'לייף סטייל',
    occasion: 'עבודה חדשה / טיסה / יום הולדת',
    gradient: 'linear-gradient(135deg, #0369a1 0%, #0284c7 55%, #38bdf8 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>`,
    whatsIncluded: [
      'תיק גב NomadPack בנפח 20 ליטר',
      'נרתיק ארגונית לכבלים ומטענים',
      'כיסוי גשם נשלף בתחתית התיק'
    ],
    suitableFor: ['אנשי עסקים', 'נוסעים מתמידים', 'סטודנטים', 'יוממים'],
    deliveryInfo: 'משלוח שליח עד הבית תוך 1–2 ימי עסקים.',
    rating: 4.8,
    reviewsCount: 154,
    badge: 'עיצוב זוכה פרסים'
  },
  {
    id: 'smart-garden',
    title: 'גינת תבלינים הידרופונית חכמה לבית',
    shortDescription: 'גידול בזיליקום, נענע ועגבניות שרי על השיש במטבח ללא מאמץ ועם תאורת LED חכמה.',
    fullDescription: 'מערכת גידול ביתית אוטומטית המדמה אור שמש אופטימלי ומספקת מים וחומרי הזנה לשורשים. מאפשרת לקטוף עשבי תיבול טריים ואורגניים כל השנה ישירות לצלחת.',
    whyItsGreat: 'מכניסה ירוק, חיים וטריות למטבח – חוויה מרגיעה ומספקת שכיף לראות צומחת מדי יום.',
    price: 295,
    category: 'לבית ולמשרד',
    occasion: 'חנוכת בית / מתנה למשפחה',
    gradient: 'linear-gradient(135deg, #15803d 0%, #16a34a 55%, #4ade80 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>`,
    whatsIncluded: [
      'אדנית הידרופונית חכמה ל-6 שתילים',
      'זרוע תאורת LED מתכווננת עם טיימר',
      'ערכה ראשונית של כמוסות זרעים ודשן אורגני'
    ],
    suitableFor: ['אוהבי בישול', 'משפחות עם ילדים', 'דירות עירוניות', 'חובבי קיימות'],
    deliveryInfo: 'משלוח עד הבית תוך 2 ימי עסקים.',
    rating: 4.7,
    reviewsCount: 91
  },
  {
    id: 'smart-mug',
    title: 'ספל חכם שומר טמפרטורה ThermoCup',
    shortDescription: 'שומר על הקפה או התה בטמפרטורה המדויקת שבחרתם (55°–65°) עד הלגימה האחרונה.',
    fullDescription: 'ספל קרמי עם גוף חימום נסתר ותחתית טעינה אלגנטית. באמצעות אפליקציה ייעודית או כפתור מגע בתחתית, הספל שומר על המשקה חם בדיוק במידה הרצויה למשך שעות.',
    whyItsGreat: 'פותר אחת ולתמיד את הבעיה של קפה שהתקרר באמצע ישיבה – פינוק יומיומי חכם ומפתיע.',
    price: 360,
    category: 'טכנולוגיה',
    occasion: 'מתנה למשרד / יום הולדת',
    gradient: 'linear-gradient(135deg, #374151 0%, #4b5563 55%, #6b7280 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>`,
    whatsIncluded: [
      'ספל חכם 350 מ״ל בגימור מט יוקרתי',
      'תחתית טעינה אלחוטית דקה',
      'מכסה תרמי לשמירת חום בנסיעה'
    ],
    suitableFor: ['אנשי משרד', 'הורים טריים', 'מורים ומרצים', 'חובבי גאדג׳טים'],
    deliveryInfo: 'משלוח שליח עד הבית תוך 1–2 ימי עסקים.',
    rating: 4.8,
    reviewsCount: 132
  },
  {
    id: 'aromatherapy-diffuser',
    title: 'מפיץ ריח על-קולי ומכשיר אדים PureMist',
    shortDescription: 'עיצוב קרמי מרגיע, תאורת אווירה רכה וסט שמנים אתריים טהורים.',
    fullDescription: 'מכשיר ארומתרפיה שקט במיוחד המפזר ערפל מיקרוסקופי קר לשמירה על איכות השמנים האתריים. כולל טיימר אוטומטי ותאורה חמה המעניקה תחושת ספא בכל חדר.',
    whyItsGreat: 'יוצר אווירה של רוגע, שלווה וניקיון בבית – מתנה עדינה ומלאת סטייל שמתאימה לכל אחד.',
    price: 210,
    category: 'לייף סטייל',
    occasion: 'חנוכת בית / תודה / יום הולדת',
    gradient: 'linear-gradient(135deg, #9d174d 0%, #db2777 55%, #f472b6 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>`,
    whatsIncluded: [
      'מפיץ ריח קרמי בעבודת יד',
      '3 בקבוקוני שמנים אתריים (לבנדר, אקליפטוס, הדרים)',
      'כבל חשמל ומיכל מילוי מדוד'
    ],
    suitableFor: ['חובבי יוגה ומדיטציה', 'מתנה לחברה', 'עיצוב הבית', 'קליניקות ומשרדים'],
    deliveryInfo: 'משלוח עד הבית תוך 2 ימי עסקים.',
    rating: 4.7,
    reviewsCount: 77
  },
  {
    id: 'pottery-workshop',
    title: 'סדנת קדרות ויצירה באובניים לזוג',
    shortDescription: 'מפגש חווייתי בן שעתיים וחצי בסטודיו בוטיק כולל יצירת כלים וצביעה.',
    fullDescription: 'סדנה מעשית ומהנה ללא צורך בניסיון קודם, בה תלמדו לעבוד על אובניים ולעצב כלים מחימר בליווי אמן קרמיקה. בסיום התהליך הכלים עוברים שריפה וזיגוג ונמסרים אליכם לשימוש יומיומי.',
    whyItsGreat: 'זמן איכות יצירתי ומגבש שמתנתק מהמסכים ומשאיר מזכרת שימושית מעשה ידיכם.',
    price: 520,
    category: 'חוויות',
    occasion: 'דייט מיוחד / יום הולדת',
    gradient: 'linear-gradient(135deg, #9a3412 0%, #ea580c 55%, #fb923c 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" /></svg>`,
    whatsIncluded: [
      'סדנה פרטית / קבוצה קטנה של 2.5 שעות',
      'כל החומרים, הצבעים והגלזורות',
      'שריפה בתנור קרמי ואיסוף הכלים המוכנים',
      'כיבוד קל ויין במהלך הסדנה'
    ],
    suitableFor: ['זוגות', 'חברים טובים', 'אמא ובת', 'אנשים יצירתיים'],
    deliveryInfo: 'שובר דיגיטלי גמיש לתיאום מועד נוח בסטודיו.',
    rating: 4.9,
    reviewsCount: 108,
    badge: 'חוויה בלתי נשכחת'
  }
];

// Descending createdAt keeps the seeds in the order they are listed above (newest first in the catalog)
export const DEFAULT_GIFTS: Gift[] = DEFAULT_GIFT_SEEDS.map((seed, index) =>
  normalizeGift({ ...seed, createdAt: DEFAULT_GIFT_SEEDS.length - index })
);

export const THEME_PRESETS: GiftThemePreset[] = [
  {
    id: 'indigo-tech',
    label: 'אינדיגו טכנולוגי',
    gradient: 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 55%, #6366f1 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>`
  },
  {
    id: 'amber-culinary',
    label: 'ענבר קולינרי',
    gradient: 'linear-gradient(135deg, #78350f 0%, #b45309 55%, #d97706 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M18 8h1a4 4 0 010 8h-1M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8zm4-7v3m4-3v3m4-3v3" /></svg>`
  },
  {
    id: 'rose-experience',
    label: 'ורוד חוויתי',
    gradient: 'linear-gradient(135deg, #881337 0%, #be123c 55%, #f43f5e 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>`
  },
  {
    id: 'emerald-home',
    label: 'אמרלד טבעי',
    gradient: 'linear-gradient(135deg, #065f46 0%, #059669 55%, #10b981 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>`
  },
  {
    id: 'sky-lifestyle',
    label: 'תכלת לייף סטייל',
    gradient: 'linear-gradient(135deg, #0369a1 0%, #0284c7 55%, #38bdf8 100%)',
    iconSvg: `<svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" /></svg>`
  }
];

const LEGACY_STORAGE_KEY = 'giftwise_catalog_v1';

/** Catalog saved in this browser by the earlier browser-only version of the app, if any. */
export function loadLegacyCatalog(): Gift[] | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) ?? "null");
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed
      .filter((item): item is object => typeof item === 'object' && item !== null)
      .map((item, index) => normalizeGift({ ...item, orgIds: [], createdAt: parsed.length - index }))
      .filter(gift => gift.id && gift.title);
  } catch {
    return null;
  }
}
