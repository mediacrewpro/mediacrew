/**
 * Per-service preview identity for the Services explorer. Each entry drives the
 * right-hand preview panel: an accent colour, the real service image, a themed
 * "expertise motif", a one-line descriptor and two live-feeling metrics.
 *
 * Keyed by `${categoryKey}:${itemKey}` to match the message tree. Copy is kept
 * inline (tr/en) so the panel needs no extra message plumbing.
 */
export type PreviewMotif = 'graph' | 'nodes' | 'pipeline' | 'film' | 'camera';
export type PreviewFrame = 'plain' | 'browser' | 'phone';

export type Bilingual = { tr: string; en: string };
export type PreviewMetric = { value: string; label: Bilingual };

export type ServicePreview = {
  accent: string;
  image: string;
  motif: PreviewMotif;
  frame: PreviewFrame;
  desc: Bilingual;
  metrics: [PreviewMetric, PreviewMetric];
};

const img = (name: string) => `/services/cards/${name}.webp`;

export const SERVICE_PREVIEWS: Record<string, ServicePreview> = {
  // ── Advertising ────────────────────────────────────────────────
  'ads:seo': {
    accent: '#4c8dff',
    image: img('google-seo'),
    motif: 'graph',
    frame: 'browser',
    desc: {
      tr: 'Müşterileriniz sizi aradığında karşılarına çıkın.',
      en: 'Be there when customers search for you.',
    },
    metrics: [
      { value: '+312%', label: { tr: 'Organik trafik', en: 'Organic traffic' } },
      { value: '#1–3', label: { tr: 'Anahtar kelime', en: 'Keyword rank' } },
    ],
  },
  'ads:meta': {
    accent: '#7c5cff',
    image: img('meta-reklamlari'),
    motif: 'graph',
    frame: 'browser',
    desc: {
      tr: 'Reklam bütçenizi yeni müşteri fırsatlarına dönüştürün.',
      en: 'Turn your ad budget into new customer opportunities.',
    },
    metrics: [
      { value: '4.8x', label: { tr: 'ROAS', en: 'ROAS' } },
      { value: '2.1%', label: { tr: 'CTR', en: 'CTR' } },
    ],
  },
  'ads:tiktok': {
    accent: '#ff2d55',
    image: img('tiktok-reklamlari'),
    motif: 'graph',
    frame: 'phone',
    desc: {
      tr: 'Dikkatin yoğunlaştığı yerde markanızla yer alın.',
      en: 'Put your brand where attention lives.',
    },
    metrics: [
      { value: '1.9M', label: { tr: 'Gösterim', en: 'Impressions' } },
      { value: '6.4%', label: { tr: 'Etkileşim', en: 'Engagement' } },
    ],
  },
  'ads:youtube': {
    accent: '#ff4d4d',
    image: img('youtube-reklamlari'),
    motif: 'graph',
    frame: 'browser',
    desc: {
      tr: 'İzlenen içeriklerden hatırlanan markalara.',
      en: 'From watched content to remembered brands.',
    },
    metrics: [
      { value: '820K', label: { tr: 'İzlenme', en: 'Views' } },
      { value: '38s', label: { tr: 'Ort. izlenme', en: 'Avg. watch' } },
    ],
  },

  // ── Web Solutions ──────────────────────────────────────────────
  'web:design': {
    accent: '#0adce4',
    image: img('web-tasarimi'),
    motif: 'nodes',
    frame: 'browser',
    desc: {
      tr: 'Markanızın dijitaldeki en güçlü temsilcisi.',
      en: 'Your brand\'s strongest representative online.',
    },
    metrics: [
      { value: '98', label: { tr: 'Performans', en: 'Performance' } },
      { value: '0.4s', label: { tr: 'Yüklenme', en: 'Load time' } },
    ],
  },
  'web:crm': {
    accent: '#22d3a0',
    image: img('crm'),
    motif: 'pipeline',
    frame: 'browser',
    desc: {
      tr: 'Müşteri ilişkilerinizi yönetilebilir bir sisteme dönüştürün.',
      en: 'Turn customer relationships into a manageable system.',
    },
    metrics: [
      { value: '+27%', label: { tr: 'Dönüşüm', en: 'Conversion' } },
      { value: '12k', label: { tr: 'Kayıt', en: 'Records' } },
    ],
  },
  'web:automation': {
    accent: '#38bdf8',
    image: img('web-otomasyonlari'),
    motif: 'nodes',
    frame: 'browser',
    desc: {
      tr: 'İşletmeniz için çalışmaya devam eden sistemler.',
      en: 'Systems that keep working for your business.',
    },
    metrics: [
      { value: '24/7', label: { tr: 'Çalışma', en: 'Uptime' } },
      { value: '−60%', label: { tr: 'Manuel iş', en: 'Manual work' } },
    ],
  },

  // ── Social Media ───────────────────────────────────────────────
  'social:instagram': {
    accent: '#e1306c',
    image: '/services/preview/social-instagram.webp',
    motif: 'camera',
    frame: 'phone',
    desc: {
      tr: 'Reels, carousel ve topluluk yönetimiyle büyüyen profiller.',
      en: 'Profiles that grow through reels, carousels and community.',
    },
    metrics: [
      { value: '+18K', label: { tr: 'Takipçi', en: 'Followers' } },
      { value: '7.2%', label: { tr: 'Etkileşim', en: 'Engagement' } },
    ],
  },
  'social:facebook': {
    accent: '#1877f2',
    image: '/services/preview/social-facebook.webp',
    motif: 'graph',
    frame: 'browser',
    desc: {
      tr: 'İçerik ve topluluk yönetimiyle erişimi katlıyoruz.',
      en: 'Content and community management that multiplies reach.',
    },
    metrics: [
      { value: '3.4M', label: { tr: 'Erişim', en: 'Reach' } },
      { value: '+22%', label: { tr: 'Etkileşim', en: 'Engagement' } },
    ],
  },
  'social:tiktok': {
    accent: '#25f4ee',
    image: img('tiktok-reklamlari'),
    motif: 'camera',
    frame: 'phone',
    desc: {
      tr: 'Trend odaklı dikey içerik üretimi ve profil yönetimi.',
      en: 'Trend-driven vertical content and profile management.',
    },
    metrics: [
      { value: '2.6M', label: { tr: 'İzlenme', en: 'Views' } },
      { value: '9.1%', label: { tr: 'Etkileşim', en: 'Engagement' } },
    ],
  },
  'social:youtube': {
    accent: '#ff0033',
    image: img('youtube-reklamlari'),
    motif: 'film',
    frame: 'browser',
    desc: {
      tr: 'Kanal stratejisi, yayın takvimi ve analitik yönetimi.',
      en: 'Channel strategy, publishing calendar and analytics.',
    },
    metrics: [
      { value: '+41%', label: { tr: 'İzlenme', en: 'Views' } },
      { value: '5.3K', label: { tr: 'Abone', en: 'Subscribers' } },
    ],
  },

  // ── Production & PR ────────────────────────────────────────────
  'pr:photo': {
    accent: '#f5b74c',
    image: '/services/preview/pr-photo.webp',
    motif: 'camera',
    frame: 'plain',
    desc: {
      tr: 'Markanızın kalitesi ilk bakışta hissedilsin.',
      en: 'Let your brand\'s quality show at first glance.',
    },
    metrics: [
      { value: '4K', label: { tr: 'Çözünürlük', en: 'Resolution' } },
      { value: 'RAW', label: { tr: 'İş akışı', en: 'Workflow' } },
    ],
  },
  'pr:commercial': {
    accent: '#ff6a3d',
    image: '/services/preview/pr-commercial.webp',
    motif: 'film',
    frame: 'plain',
    desc: {
      tr: 'Markanızın hikâyesini sinemanın gücüyle anlatın.',
      en: 'Tell your brand\'s story with the power of cinema.',
    },
    metrics: [
      { value: '6K', label: { tr: 'Kamera', en: 'Camera' } },
      { value: '48fps', label: { tr: 'Kayıt', en: 'Capture' } },
    ],
  },
  'pr:video': {
    accent: '#ff8a5b',
    image: '/services/preview/pr-video.webp',
    motif: 'film',
    frame: 'plain',
    desc: {
      tr: 'İzleyicinin dikkatini kalıcı bir marka algısına dönüştürün.',
      en: 'Turn viewer attention into a lasting brand perception.',
    },
    metrics: [
      { value: '4K', label: { tr: 'Kalite', en: 'Quality' } },
      { value: '10-bit', label: { tr: 'Renk', en: 'Colour' } },
    ],
  },
  'pr:direction': {
    accent: '#c084fc',
    image: '/services/preview/pr-direction.webp',
    motif: 'film',
    frame: 'plain',
    desc: {
      tr: 'Canlı prodüksiyonun tüm kontrolü tek ekipte.',
      en: 'Full control of live production, in one team.',
    },
    metrics: [
      { value: 'Multi', label: { tr: 'Kamera', en: 'Camera' } },
      { value: 'Live', label: { tr: 'Yayın', en: 'Broadcast' } },
    ],
  },
  'pr:shortFilm': {
    accent: '#f472b6',
    image: '/services/preview/pr-shortfilm.webp',
    motif: 'film',
    frame: 'plain',
    desc: {
      tr: 'Hikâye anlatımı güçlü, festival kalitesinde kısa filmler.',
      en: 'Story-led, festival-grade short films.',
    },
    metrics: [
      { value: '2.39:1', label: { tr: 'Format', en: 'Aspect' } },
      { value: 'Grade', label: { tr: 'Renk', en: 'Colour' } },
    ],
  },
  'pr:live': {
    accent: '#ef4444',
    image: '/services/preview/pr-live.webp',
    motif: 'film',
    frame: 'browser',
    desc: {
      tr: 'Anı, profesyonel bir yayın deneyimine dönüştürün.',
      en: 'Turn the moment into a professional broadcast experience.',
    },
    metrics: [
      { value: '1080p', label: { tr: 'Akış', en: 'Stream' } },
      { value: '0 kes.', label: { tr: 'Kesinti', en: 'Downtime' } },
    ],
  },
  'pr:event': {
    accent: '#f59e0b',
    image: '/services/preview/pr-event.webp',
    motif: 'camera',
    frame: 'plain',
    desc: {
      tr: 'Etkinliğin enerjisini yakalayan foto ve video ekibi.',
      en: 'Photo & video crew that captures the event’s energy.',
    },
    metrics: [
      { value: 'Multi', label: { tr: 'Ekip', en: 'Crew' } },
      { value: 'Same-day', label: { tr: 'Teslim', en: 'Delivery' } },
    ],
  },
  'pr:drone': {
    accent: '#38bdf8',
    image: '/services/preview/pr-drone.webp',
    motif: 'camera',
    frame: 'plain',
    desc: {
      tr: 'Markanıza farklı bir perspektif kazandırın.',
      en: 'Give your brand a new perspective.',
    },
    metrics: [
      { value: '120m', label: { tr: 'İrtifa', en: 'Altitude' } },
      { value: '5.4K', label: { tr: 'Kayıt', en: 'Capture' } },
    ],
  },
  'pr:influencer': {
    accent: '#e11d74',
    image: '/services/preview/pr-influencer.webp',
    motif: 'nodes',
    frame: 'phone',
    desc: {
      tr: 'Markanızı doğru insanların sesiyle buluşturun.',
      en: 'Connect your brand with the right voices.',
    },
    metrics: [
      { value: '120+', label: { tr: 'Yaratıcı', en: 'Creators' } },
      { value: '8.7%', label: { tr: 'Etkileşim', en: 'Engagement' } },
    ],
  },
  'pr:brand': {
    accent: '#a78bfa',
    image: '/services/preview/pr-brand.webp',
    motif: 'nodes',
    frame: 'browser',
    desc: {
      tr: 'Markanızın bugününü yönetiyor, geleceğini tasarlıyoruz.',
      en: 'We manage your brand\'s present and design its future.',
    },
    metrics: [
      { value: '360°', label: { tr: 'Strateji', en: 'Strategy' } },
      { value: '+33%', label: { tr: 'Bilinirlik', en: 'Awareness' } },
    ],
  },
  'pr:identity': {
    accent: '#34d399',
    image: '/services/preview/pr-identity.webp',
    motif: 'nodes',
    frame: 'browser',
    desc: {
      tr: 'Markanız konuşmadan önce kimliğiniz konuşur.',
      en: 'Your identity speaks before your brand does.',
    },
    metrics: [
      { value: 'Kit', label: { tr: 'Sistem', en: 'System' } },
      { value: '∞', label: { tr: 'Ölçek', en: 'Scale' } },
    ],
  },
  'pr:graphic': {
    accent: '#f472b6',
    image: '/services/preview/pr-graphic.webp',
    motif: 'nodes',
    frame: 'browser',
    desc: {
      tr: 'Markanızın görsel dilini güçlendirin.',
      en: 'Strengthen your brand\'s visual language.',
    },
    metrics: [
      { value: 'Vector', label: { tr: 'Format', en: 'Format' } },
      { value: 'Print+Web', label: { tr: 'Kullanım', en: 'Usage' } },
    ],
  },
};

/** Order categories appear in — mirrors the page's CATEGORY_MAP. */
export const PREVIEW_FALLBACK: ServicePreview = SERVICE_PREVIEWS['web:design'];
