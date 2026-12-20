import type { IlanDetayAnaliz } from '../src/types/kpss';

const TURKIYE_ILLERI = [
  'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Aksaray', 'Amasya', 'Ankara', 'Antalya', 'Ardahan', 'Artvin',
  'Aydın', 'Balıkesir', 'Bartın', 'Batman', 'Bayburt', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur',
  'Bursa', 'Çanakkale', 'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır', 'Düzce', 'Edirne', 'Elazığ', 'Erzincan',
  'Erzurum', 'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkari', 'Hatay', 'Iğdır', 'Isparta', 'İstanbul',
  'İzmir', 'Kahramanmaraş', 'Karabük', 'Karaman', 'Kars', 'Kastamonu', 'Kayseri', 'Kırıkkale', 'Kırklareli', 'Kırşehir',
  'Kilis', 'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Mardin', 'Mersin', 'Muğla', 'Muş',
  'Nevşehir', 'Niğde', 'Ordu', 'Osmaniye', 'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop', 'Sivas',
  'Şanlıurfa', 'Şırnak', 'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Uşak', 'Van', 'Yalova', 'Yozgat', 'Zonguldak',
];

const KURUM_SEHIR_HARITASI: [RegExp, string[]][] = [
  [/ege\s*üniversitesi|dokuz\s*eylül|izmir\s*/i, ['İzmir']],
  [/pamukkale\s*üniversitesi/i, ['Denizli']],
  [/atatürk\s*üniversitesi|erzurum\s*/i, ['Erzurum']],
  [/gazi\s*üniversitesi|hacettepe\s*üniversitesi|yıldırım\s*beyazıt|odtu|odtü|ankara\s*üniversitesi|sağlık\s*bilimleri|hacı\s*bayram|hazine\s*ve\s*maliye|adalet\s*bakanlığı|içişleri\s*bakanlığı|tarım\s*ve\s*orman|orman\s*genel\s*müdürlüğü|emniyet\s*genel|diyanet|nükleer\s*düzenleme|siber\s*güvenlik|tika|türk\s*işbirliği|devlet\s*demiryolları/i, ['Ankara']],
  [/marmara\s*üniversitesi|istanbul\s*üniversitesi|boğaziçi|itü|yıldız\s*teknik/i, ['İstanbul']],
  [/munzur\s*üniversitesi/i, ['Tunceli']],
  [/çanakkale\s*onsekiz\s*mart/i, ['Çanakkale']],
  [/bursa\s*teknik|uludağ\s*üniversitesi/i, ['Bursa']],
  [/mardin\s*artuklu/i, ['Mardin']],
  [/ipekyolu\s*kalkınma/i, ['Gaziantep', 'Adıyaman', 'Kilis']],
  [/akdeniz\s*üniversitesi/i, ['Antalya']],
  [/selçuk\s*üniversitesi|necmettin\s*erbakan|konya\s*teknik/i, ['Konya']],
  [/erciyes\s*üniversitesi/i, ['Kayseri']],
  [/ondokuz\s*mayıs/i, ['Samsun']],
  [/karadeniz\s*teknik/i, ['Trabzon']],
  [/fırat\s*üniversitesi/i, ['Elazığ']],
  [/dicle\s*üniversitesi/i, ['Diyarbakır']],
  [/inönü\s*üniversitesi/i, ['Malatya']],
  [/çuku?rova\s*üniversitesi/i, ['Adana']],
  [/kocaeli\s*üniversitesi/i, ['Kocaeli']],
  [/sakarya\s*üniversitesi/i, ['Sakarya']],
  [/trakya\s*üniversitesi/i, ['Edirne']],
  [/anadolu\s*üniversitesi|osmangazi\s*üniversitesi/i, ['Eskişehir']],
  [/süleyman\s*demirel/i, ['Isparta']],
  [/celal\s*bayar/i, ['Manisa']],
  [/adnan\s*menderes/i, ['Aydın']],
  [/muğla\s*sıtkı/i, ['Muğla']],
  [/van\s*yüzüncü\s*yıl/i, ['Van']],
  [/kafkas\s*üniversitesi/i, ['Kars']],
  [/recep\s*tayyip\s*erdoğan/i, ['Rize']],
  [/harran\s*üniversitesi/i, ['Şanlıurfa']],
  [/gaziantep\s*üniversitesi/i, ['Gaziantep']],
  [/cumhuriyet\s*üniversitesi/i, ['Sivas']],
];

function extractSehirler(title: string, kurum: string, pdfText: string): string[] {
  const found = new Set<string>();
  const tkLow = `${title} ${kurum}`.toLocaleLowerCase('tr-TR');
  for (const [re, cities] of KURUM_SEHIR_HARITASI) {
    if (re.test(tkLow)) {
      for (const c of cities) found.add(c);
    }
  }
  for (const il of TURKIYE_ILLERI) {
    const ilLow = il.toLocaleLowerCase('tr-TR');
    const re = new RegExp(`(?<![a-zçğıöşü])${ilLow}(?![a-zçğıöşü])`, 'i');
    if (re.test(tkLow)) found.add(il);
  }
  if (found.size === 0 && pdfText) {
    const textLow = pdfText.slice(0, 2000).toLocaleLowerCase('tr-TR');
    for (const il of TURKIYE_ILLERI) {
      const ilLow = il.toLocaleLowerCase('tr-TR');
      const re = new RegExp(`(?<![a-zçğıöşü])${ilLow}(?![a-zçğıöşü])`, 'i');
      if (re.test(textLow)) found.add(il);
      if (found.size >= 4) break;
    }
  }
  return found.size > 0 ? Array.from(found).slice(0, 5) : ['Türkiye Geneli'];
}

function splitCleanSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\u0000/g, '')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25 && s.length <= 280 && /^[A-ZÇĞİÖŞÜ0-9]/.test(s));
}

function makeCleanSummary(title: string, sentences: string[], startIso?: string, endIso?: string): string {
  const picked: string[] = [];
  const kpssSent = sentences.find((s) => /KPSS|P94|P93|P3|ortaöğretim|lise/i.test(s));
  if (kpssSent) picked.push(kpssSent);

  const appSent = sentences.find(
    (s) =>
      s !== kpssSent &&
      /Kariyer Kapısı|e-Devlet|başvurular|son başvuru|sözlü sınav|mülakat/i.test(s)
  );
  if (appSent) picked.push(appSent);

  if (picked.length === 0 && sentences.length > 0) {
    picked.push(sentences[0]);
  }

  if (picked.length === 0) {
    return `${title}${startIso && endIso ? ` (${startIso} – ${endIso})` : ''}. Kadro ve başvuru şartları için resmi duyuru ekranını kontrol edin.`;
  }

  const joined = picked.join(' ');
  if (joined.length <= 380) return joined;
  // Kelime veya cümle ortasından kesmeden temiz kısalt
  const cut = joined.slice(0, 370);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 120 ? cut.slice(0, lastSpace) : cut).trim()}...`;
}

function extractKadroDagilimi(pdfText: string): string[] {
  const results = new Set<string>();
  const re =
    /(\d{1,3})\s*(?:adet|kişi|kadro|pozisyon)?\s*(Destek Personeli|Koruma ve Güvenlik Görevlisi|Büro Personeli|Hizmetli|Şoför|Teknisyen|Tekniker|Hemşire|Sağlık Teknikeri|Mühendis|Memur|Uzman Yardımcısı|Müfettiş Yardımcısı|Komiser Yardımcısı)/gi;
  for (const m of pdfText.matchAll(re)) {
    const label = `${m[1]} × ${m[2].replace(/\s+/g, ' ').trim()}`;
    results.add(label);
    if (results.size >= 8) break;
  }
  return Array.from(results);
}

function extractGerekliBelgeler(lower: string): string[] {
  const docs: { re: RegExp; label: string }[] = [
    { re: /diploma|mezuniyet\s*belge/i, label: 'Mezuniyet Belgesi / Diploma (e-Devlet)' },
    { re: /kpss\s*sonu[çc]/i, label: 'KPSS Sonuç Belgesi' },
    { re: /adli\s*sicil/i, label: 'Adli Sicil Kaydı (e-Devlet)' },
    { re: /ikametgah|yerleşim\s*yeri/i, label: 'Yerleşim Yeri (İkametgah) Belgesi' },
    { re: /askerlik/i, label: 'Askerlik Durum Belgesi' },
    { re: /s[üu]r[üu]c[üu]\s*belge|ehliyet/i, label: 'Sürücü Belgesi (Ehliyet)' },
    { re: /özel\s*güvenlik|5188/i, label: 'Özel Güvenlik Kimlik Kartı (5188)' },
    { re: /fotoğraf|vesikalık|biyometrik/i, label: 'Biyometrik / Vesikalık Fotoğraf' },
    { re: /sgk|hizmet\s*döküm/i, label: 'SGK Tescil ve Hizmet Dökümü' },
    { re: /sertifika|bilgisayar\s*işletmen/i, label: 'Mesleki Sertifika / Bilgisayar Belgesi' },
    { re: /sağlık\s*(raporu|kurulu)/i, label: 'Sağlık Kurulu / Durum Raporu' },
  ];
  return docs.filter((d) => d.re.test(lower)).map((d) => d.label);
}

export function analyzePublicAnnouncementPdf(
  title: string,
  kurum: string,
  pdfText: string,
  startIso?: string,
  endIso?: string
): {
  temizOzet: string;
  detayAnaliz: IlanDetayAnaliz;
  cikarilanSehirler: string[];
} {
  const cleanText = pdfText.replace(/\s+/g, ' ').replace(/\u0000/g, '').trim();
  const lower = cleanText.toLocaleLowerCase('tr-TR');
  const sentences = splitCleanSentences(cleanText);

  const cikarilanSehirler = extractSehirler(title, kurum, cleanText);
  const kadroDagilimi = extractKadroDagilimi(cleanText);
  const gerekliBelgeler = extractGerekliBelgeler(lower);

  let basvuruSekli = 'Resmi Portal / Duyuru Sayfası';
  if (/kariyer\s*kapısı|isealimkariyerkapisi|kariyerkapisi\.gov\.tr/i.test(lower)) {
    basvuruSekli = 'Online (e-Devlet / Kariyer Kapısı)';
  } else if (/şahsen|posta\s*yoluyla/i.test(lower)) {
    basvuruSekli = 'Şahsen veya Posta ile Başvuru';
  } else if (/işkur|iskur/i.test(lower)) {
    basvuruSekli = 'İŞKUR Üzerinden Başvuru';
  }

  let yasSarti: string | undefined;
  const yasMatch = cleanText.match(/(?:^|\s)(1[89]|2\d|3\d|4\d)\s*yaşını\s*(?:doldurmamış|tamamlamış|bitirmemiş)[^.]{0,40}/i);
  if (yasMatch) yasSarti = yasMatch[0].trim();

  let ikametSarti: string | undefined;
  const ikametMatch = cleanText.match(/[^.]{0,50}ikamet\s*(?:etmek|eden|şartı)[^.]{0,70}/i);
  if (ikametMatch) ikametSarti = ikametMatch[0].trim();

  const ozelSartlar = sentences
    .filter((s) => /şart|KPSS|puan|mülakat|ehliyet|sertifika|vardiya|temizlik|35 yaş|30 yaş/i.test(s))
    .slice(0, 5);

  const temizOzet = makeCleanSummary(title, sentences, startIso, endIso);

  return {
    temizOzet,
    cikarilanSehirler,
    detayAnaliz: {
      kadroDagilimi,
      basvuruSekli,
      gerekliBelgeler,
      yasSarti,
      ikametSarti,
      ozelSartlar,
      analizTarihi: new Date().toISOString().slice(0, 10),
    },
  };
}
