import type { IlanDetayAnaliz, KamuIlani } from '../src/types/kpss';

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

export interface RawScrapedIlan {
  id: string;
  baslik: string;
  kurum: string;
  kaynak: KamuIlani['kaynak'];
  kaynakAdi: string;
  ilanUrl: string;
  basvuruUrl?: string;
  yayinTarihi?: string;
  sonBasvuruTarihi?: string;
  metin: string;
  sehirHint?: string;
  sehirlerHint?: string[];
  detayAnaliz?: IlanDetayAnaliz;
}

export function normalizeTr(text: string): string {
  return text.toLocaleLowerCase('tr-TR');
}

/**
 * Ham kamu ilanı başlık ve metninden KPSS P94, ortaöğretim, taban puan, mülakat,
 * B ehliyet, temizlik/vardiya ve şehir bilgilerini otomatik çıkarır.
 */
export function classifyRawIlan(raw: RawScrapedIlan): KamuIlani {
  const titleLower = normalizeTr(`${raw.baslik} ${raw.kurum}`);
  const fullText = `${raw.baslik} ${raw.kurum} ${raw.metin}`;
  const lower = normalizeTr(fullText);

  // 1. Eğitim düzeyi (başlıktaki kesin unvanları önce değerlendir)
  const isLisansOnlyTitle =
    /bilişim personeli|uzman yardımcısı|müfettiş yardımcısı|denetçi yardımcısı|kontrolör|komiser yardımcısı|hakim|savcı|kaymakam|avukat|mühendis|mimar|doktor|öğretim üyesi|araştırma görevlisi|alan uzmanı|uzmanı al/.test(
      titleLower
    );
  const isOnlisansOnlyTitle = /kişilik önlisans|önlisans mezunu/.test(titleLower);
  const isLisansTitleOnly = /kişilik lisans|lisans mezunu/.test(titleLower);
  const isAskeriTemin = /sözleşmeli er|subay|astsubay/.test(titleLower);

  const hasOrtaogretimText =
    /orta[öo]ğretim|\blise\b|p94|kpssp94|2001|destek personeli|hizmetli|şof[öo]r|koruma ve g[üu]venlik|veri hazırlama|vhki/.test(
      lower
    );
  const hasOnlisans = /[öo]nlisans|ön\s*lisans|p93/.test(lower);
  const hasLisans = isLisansOnlyTitle || isLisansTitleOnly || /\blisans\b|p3\b/.test(lower);

  let egitimDuzeyi: KamuIlani['egitimDuzeyi'] = 'karma';
  if (isLisansOnlyTitle || isLisansTitleOnly) {
    egitimDuzeyi = 'lisans';
  } else if (isOnlisansOnlyTitle) {
    egitimDuzeyi = 'onlisans';
  } else if (hasOrtaogretimText && !hasOnlisans && !hasLisans) {
    egitimDuzeyi = 'ortaogretim';
  } else if (hasOrtaogretimText) {
    egitimDuzeyi = 'karma';
  } else if (hasOnlisans && !hasLisans) {
    egitimDuzeyi = 'onlisans';
  } else if (hasLisans) {
    egitimDuzeyi = 'lisans';
  } else if (isAskeriTemin) {
    egitimDuzeyi = 'karma';
  }

  // 2. Puan türü
  let puanTuru: KamuIlani['puanTuru'] = 'KPSS';
  if (/p94|kpssp94|orta[öo]ğretim/.test(lower)) puanTuru = 'KPSSP94';
  else if (!/kpss/.test(lower)) puanTuru = 'diger';

  // 3. Minimum taban puan çıkarımı (ör: "en az 60 puan", "70 puan ve üzeri", "P94 65")
  let minPuan: number | null = null;
  const puanMatch =
    lower.match(/en az\s*(\d{2})\s*puan/) ||
    lower.match(/(\d{2})\s*puan\s*(ve\s*[üu]zeri|almış|şart)/) ||
    lower.match(/p94[^\d]{0,15}(\d{2})\b/);
  if (puanMatch) {
    const val = Number(puanMatch[1]);
    if (val >= 50 && val <= 95) minPuan = val;
  }

  // 4. Mülakat durumu
  let mulakatDurumu: KamuIlani['mulakatDurumu'] = 'belirsiz';
  if (/yazılı\s*(ve\/veya|ve)?\s*s[öo]zl[üu]\s*sınav\s*yapılmaksızın|m[üu]lakatsız|doğrudan\s*kpss\s*puan\s*[üu]st[üu]nl[üu]ğ[üu]|merkezi\s*yerleştirme/.test(lower)) {
    mulakatDurumu = 'mulakatsiz';
  } else if (/s[öo]zl[üu]\s*sınav|m[üu]lakat|uygulamalı\s*sınav/.test(lower)) {
    mulakatDurumu = 'mulakatli';
  }

  // 5. Gerekli nitelik kodları çıkarımı
  const kodlar = new Set<string>();
  if (egitimDuzeyi === 'ortaogretim' || egitimDuzeyi === 'karma') kodlar.add('2001');

  if (/\bb\s*sınıfı\s*(s[üu]r[üu]c[üu]|ehliyet)|şof[öo]r/.test(lower)) kodlar.add('6506');
  if (/\bd\s*sınıfı\s*(s[üu]r[üu]c[üu]|ehliyet)/.test(lower)) kodlar.add('6514');
  if (/bilgisayar\s*işletmen|6225/.test(lower)) kodlar.add('6225');
  if (/[öo]zel\s*g[üu]venlik\s*(kimlik|kart)|5188|6551/.test(lower)) kodlar.add('6551');
  if (/temizlik|6262/.test(lower)) kodlar.add('6262');
  if (/vardiya|n[öo]bet|7248/.test(lower)) kodlar.add('7248');

  // 6. Kontenjan çıkarımı
  let kontenjan: number | null = null;
  const kontMatch = lower.match(/\b(\d{1,4})\s*(adet\s*)?(s[öo]zleşmeli\s*)?(destek\s*personeli|personel|memur|hizmetli|şof[öo]r|işçi|kadro)/);
  if (kontMatch) {
    const val = Number(kontMatch[1]);
    if (val > 0 && val < 50000) kontenjan = val;
  }

  // 7. Şehir çıkarımı (kurum-şehir analizörü öncelikli)
  const sehirSet = new Set<string>();
  if (raw.sehirHint) sehirSet.add(raw.sehirHint);
  if (raw.sehirlerHint) {
    for (const s of raw.sehirlerHint) {
      if (s && s !== 'Türkiye Geneli') sehirSet.add(s);
    }
  }
  if (sehirSet.size === 0) {
    for (const il of TURKIYE_ILLERI) {
      const regex = new RegExp(`(?<![a-zçğıöşü])${normalizeTr(il)}(?![a-zçğıöşü])`, 'i');
      if (regex.test(lower)) sehirSet.add(il);
    }
  }
  const sehirler = sehirSet.size > 0 ? Array.from(sehirSet).slice(0, 5) : ['Türkiye Geneli'];

  // 8. İstihdam tipi
  let istihdamTipi = 'Kamu Personeli';
  if (/merkezi\s*yerleştirme|merkezi\s*atama|kpss-202/.test(lower)) istihdamTipi = 'Merkezi Atama (ÖSYM)';
  else if (/4\/b|s[öo]zleşmeli/.test(lower)) istihdamTipi = '4/B Sözleşmeli';
  else if (/belediye|zabıta|itfaiye/.test(lower)) istihdamTipi = '657 4/A Memur (Belediye)';
  else if (/s[üu]rekli\s*işçi|işkur/.test(lower)) istihdamTipi = 'Kamu İşçisi (İŞKUR)';

  const today = new Date().toISOString().slice(0, 10);
  const defaultDeadline = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);

  return {
    id: raw.id,
    baslik: raw.baslik.trim(),
    kurum: raw.kurum.trim() || 'Kamu Kurumu',
    kaynak: raw.kaynak,
    kaynakAdi: raw.kaynakAdi,
    basvuruUrl: raw.basvuruUrl || raw.ilanUrl,
    ilanUrl: raw.ilanUrl,
    yayinTarihi: raw.yayinTarihi || today,
    sonBasvuruTarihi: raw.sonBasvuruTarihi || defaultDeadline,
    sehirler,
    egitimDuzeyi,
    puanTuru,
    minPuan,
    mulakatDurumu,
    kontenjan,
    istihdamTipi,
    gerekliKodlar: Array.from(kodlar),
    ozet: raw.metin.split('\n')[0].trim().slice(0, 420) || raw.baslik.trim(),
    detayAnaliz: raw.detayAnaliz,
    ornekVeri: false,
  };
}
