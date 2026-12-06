export interface SubtitleCue {
  startFrame: number;
  endFrame: number;
  text: string;
  sectionTag: string;
}

export const SUBTITLE_CUES: SubtitleCue[] = [
  // Scene 1: Intro (0 - 150)
  {
    startFrame: 8,
    endFrame: 145,
    sectionTag: "01 · OVERVIEW",
    text: "پلتفرم MixWatch یک سیستم زنده برای تشخیص، برچسب‌گذاری و ردیابی تراکنش‌های CoinJoin در شبکه بیت‌کوین است.",
  },
  // Scene 2: Backend Ingestion & SyncService (150 - 420)
  {
    startFrame: 155,
    endFrame: 285,
    sectionTag: "02 · BACKEND INGESTION",
    text: "لایه BlockchainProvider داده‌ها را به‌صورت Pluggable از Mempool.space API یا Bitcoin Core RPC دریافت می‌کند.",
  },
  {
    startFrame: 290,
    endFrame: 415,
    sectionTag: "02 · SYNC & STORAGE",
    text: "سرویس SyncService بلاک‌های جدید را پارس کرده و در SQLite (با ساختار آماده برای ClickHouse) ذخیره می‌کند.",
  },
  // Scene 3: CoinJoin Detection Engines (420 - 690)
  {
    startFrame: 425,
    endFrame: 555,
    sectionTag: "03 · WASABI WABISABI",
    text: "موتور WabiSabiDetector با مقادیر استاندارد DenominationBuilder و فیلترهای crocs-muni راندهای Wasabi را تشخیص می‌دهد.",
  },
  {
    startFrame: 560,
    endFrame: 685,
    sectionTag: "03 · SAMOURAI WHIRLPOOL",
    text: "موتور WhirlpoolDetector ساختار دقیق 5x5 استخرها را بررسی کرده و ورودی‌های Premix (Tx0) و Remix را جدا می‌کند.",
  },
  // Scene 4: Attribution, CIOH & New Mixer Discovery (690 - 960)
  {
    startFrame: 695,
    endFrame: 825,
    sectionTag: "04 · ATTRIBUTION PIPELINE",
    text: "لایه Attribution آدرس‌ها را با OFAC، Ransomwhere، GraphSense، PublicAML v2 و سوییپر صرافی‌ها غنی‌سازی می‌کند.",
  },
  {
    startFrame: 830,
    endFrame: 955,
    sectionTag: "04 · CIOH & DISCOVERY",
    text: "الگوریتم CoSpendClusterer (CIOH) کلاسترهای پرریسک را گسترش می‌دهد و موتور Discovery میکسرها و Coordinatorهای جدید را می‌یابد.",
  },
  // Scene 5: Dashboard Overview & Charts (960 - 1230)
  {
    startFrame: 965,
    endFrame: 1095,
    sectionTag: "05 · DASHBOARD & KPI",
    text: "داشبورد مونوکروم MixWatch حجم UTXOهای خرج‌نشده، تعداد راندها و میانگین Anonymity Set را لحظه‌ای نمایش می‌دهد.",
  },
  {
    startFrame: 1100,
    endFrame: 1225,
    sectionTag: "05 · FLOWS & FLAGGED",
    text: "نمودار Flow Overtime حجم ورودی و خروجی را ترسیم می‌کند و پنل Flagged Entries نهادهای پرریسک مثل Lazarus Group را جدا می‌کند.",
  },
  // Scene 6: Pin & Trace Workbench (1230 - 1470)
  {
    startFrame: 1235,
    endFrame: 1350,
    sectionTag: "06 · PIN & Δ AMOUNT",
    text: "با Pin کردن یک Deposit، تمام Withdrawals بر اساس نزدیکی مبلغ (Δ AMOUNT) و فاصله زمانی (Δ TIME) مرتب می‌شوند.",
  },
  {
    startFrame: 1355,
    endFrame: 1465,
    sectionTag: "06 · UNIQUE & EXITS",
    text: "خروجی‌های نزدیک با هایلایت سبز، Unique Outputs و مقصد نهایی صرافی‌ها یا Cross-Chain Swapها مشخص می‌شوند.",
  },
  // Scene 7: Tracer Visualizer & Timestamps (1470 - 1710)
  {
    startFrame: 1475,
    endFrame: 1590,
    sectionTag: "07 · TRACER VISUALIZER",
    text: "بخش Tracer Visualizer مسیر جریان بیت‌کوین را از نهاد مبدأ تا راند CoinJoin و Exit Destination به‌صورت گراف نمایش می‌دهد.",
  },
  {
    startFrame: 1595,
    endFrame: 1705,
    sectionTag: "07 · AUDIT TIMESTAMPS",
    text: "تمام ولت‌ها و تراکنش‌ها با زمان‌های دقیق created_at، indexed_at، spent_at و last_seen_ts قابل رهگیری هستند.",
  },
  // Scene 8: Outro & Launch (1710 - 1920)
  {
    startFrame: 1715,
    endFrame: 1910,
    sectionTag: "08 · SELF-CONTAINED RUN",
    text: "کل سیستم با معماری FastAPI + Next.js به‌صورت کاملاً Self-Contained و با یک دستور ./run.sh آماده اجراست.",
  },
];
