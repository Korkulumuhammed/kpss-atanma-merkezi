import * as cheerio from 'cheerio';
import type { RawScrapedIlan } from '../classifier';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export const KPSS_2026_2_GUIDE_URL =
  'https://osym.gov.tr/kpss-20262-bazi-kamu-kurum-ve-kuruluslarinin-kadro-ve-pozisyonlarina-yerlestirme-yapmak-icin-tercih-kilavuzu-ve-tablolar';

export function parseTurkishDate(input?: string | null): string | undefined {
  if (!input) return undefined;
  const match = input.match(/(\d{2})[./-](\d{2})[./-](\d{4})/);
  if (!match) return undefined;
  const [, dd, mm, yyyy] = match;
  return `${yyyy}-${mm}-${dd}`;
}

export async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.5',
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} (${url})`);
  }
  return res.text();
}

export async function scrapeOsym(): Promise<RawScrapedIlan[]> {
  const url = 'https://www.osym.gov.tr/';
  const html = await fetchHtml(url);
  const $ = cheerio.load(html);
  const items: RawScrapedIlan[] = [];

  $('a').each((_, el) => {
    const text = $(el).text().replace(/\s+/g, ' ').trim();
    const href = $(el).attr('href') || '';
    if (!text || text.length < 15) return;
    if (!/kpss/i.test(text)) return;
    if (!/(tercih|yerleştirme|atama|kılavuz|ortaöğretim|ek yerleştirme)/i.test(text)) return;

    const isKpss2026_2 = /kpss[-\s]*2026\/?2/i.test(text);
    const fullUrl = isKpss2026_2
      ? KPSS_2026_2_GUIDE_URL
      : href.startsWith('http')
      ? href
      : `https://www.osym.gov.tr${href.startsWith('/') ? '' : '/'}${href}`;

    const parentText = $(el).parent().text().replace(/\s+/g, ' ').trim();
    const yayinTarihi = isKpss2026_2 ? '2026-12-17' : parseTurkishDate(parentText);
    const sonBasvuruTarihi = isKpss2026_2 ? '2026-12-24' : undefined;

    const slug = text
      .toLocaleLowerCase('tr-TR')
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 48);

    items.push({
      id: isKpss2026_2 ? 'osym-kpss-2026-2' : `osym-${slug}`,
      baslik: isKpss2026_2
        ? 'KPSS-2026/2 Bazı Kamu Kurum ve Kuruluşlarının Kadro ve Pozisyonlarına Merkezi Yerleştirme'
        : text,
      kurum: 'ÖSYM (Merkezi Yerleştirme)',
      kaynak: 'osym',
      kaynakAdi: 'ÖSYM',
      ilanUrl: fullUrl,
      basvuruUrl: 'https://ais.osym.gov.tr',
      yayinTarihi,
      sonBasvuruTarihi,
      metin: isKpss2026_2
        ? '2026 yılının son merkezi atama dönemi. Tercihler 17-24 Aralık 2026 tarihleri arasında ÖSYM AİS üzerinden alınmaktadır. Ortaöğretim adayları Tablo-1 üzerinden en fazla 30 tercih yapabilir.'
        : `${text} — KPSS ortaöğretim merkezi yerleştirme duyurusu (ÖSYM AİS).`,
    });
  });

  // Tekrarları temizle
  const unique = new Map<string, RawScrapedIlan>();
  for (const item of items.slice(0, 15)) {
    unique.set(item.id, item);
  }
  return Array.from(unique.values());
}
