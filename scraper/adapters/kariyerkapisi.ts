import * as cheerio from 'cheerio';
import type { RawScrapedIlan } from '../classifier';
import { fetchHtml, parseTurkishDate } from './osym';

export async function scrapeKariyerKapisi(): Promise<RawScrapedIlan[]> {
  const url = 'https://kariyerkapisi.gov.tr/isealim';
  const html = await fetchHtml(url);
  const $ = cheerio.load(html);
  const items: RawScrapedIlan[] = [];

  $('a, .card, .ilan, article, li').each((_, el) => {
    const linkEl = $(el).is('a') ? $(el) : $(el).find('a').first();
    const href = linkEl.attr('href') || '';
    const text = $(el).text().replace(/\s+/g, ' ').trim();
    if (!text || text.length < 25 || text.length > 420) return;
    if (!/(sözleşmeli|destek|personel|memur|alım|kpss|ortaöğretim|lise|hizmetli|şoför)/i.test(text)) {
      return;
    }

    const fullUrl = href
      ? href.startsWith('http')
        ? href
        : `https://kariyerkapisi.gov.tr${href.startsWith('/') ? '' : '/'}${href}`
      : 'https://kariyerkapisi.gov.tr/isealim';

    const dates = text.match(/\d{2}[./-]\d{2}[./-]\d{4}/g) || [];
    const yayinTarihi = parseTurkishDate(dates[0]);
    const sonBasvuruTarihi = parseTurkishDate(dates[1] || dates[0]);
    const title = linkEl.text().replace(/\s+/g, ' ').trim() || text.slice(0, 120);
    const idSlug = title
      .toLocaleLowerCase('tr-TR')
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 48);

    items.push({
      id: `kk-${idSlug}`,
      baslik: title,
      kurum: 'Kamu Kurumu (Kariyer Kapısı)',
      kaynak: 'kariyerkapisi',
      kaynakAdi: 'Kariyer Kapısı',
      ilanUrl: fullUrl,
      basvuruUrl: 'https://kariyerkapisi.gov.tr/isealim',
      yayinTarihi,
      sonBasvuruTarihi,
      metin: text,
    });
  });

  const unique = new Map<string, RawScrapedIlan>();
  for (const item of items.slice(0, 30)) {
    unique.set(item.id, item);
  }
  return Array.from(unique.values());
}
