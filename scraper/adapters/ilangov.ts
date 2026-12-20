import * as cheerio from 'cheerio';
import type { RawScrapedIlan } from '../classifier';
import { fetchHtml, parseTurkishDate } from './osym';

export async function scrapeIlanGov(): Promise<RawScrapedIlan[]> {
  const url = 'https://www.ilan.gov.tr/ilan/kategori/9/kamu-akademik-personel';
  const html = await fetchHtml(url);
  const $ = cheerio.load(html);
  const items: RawScrapedIlan[] = [];

  $('a').each((_, el) => {
    const text = $(el).text().replace(/\s+/g, ' ').trim();
    const href = $(el).attr('href') || '';
    if (!text || text.length < 20) return;
    if (!/(sözleşmeli|destek|memur|zabıta|personel|hizmetli|şoför|kpss)/i.test(text)) return;
    if (/(öğretim üyesi|profesör|doçent|doktor öğretim)/i.test(text)) return; // Akademik ilanları ele

    const fullUrl = href.startsWith('http')
      ? href
      : `https://www.ilan.gov.tr${href.startsWith('/') ? '' : '/'}${href}`;

    const parentText = $(el).parent().text().replace(/\s+/g, ' ').trim();
    const dates = parentText.match(/\d{2}[./-]\d{2}[./-]\d{4}/g) || [];
    const slug = text
      .toLocaleLowerCase('tr-TR')
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 48);

    items.push({
      id: `ilangov-${slug}`,
      baslik: text,
      kurum: 'Resmi İlan Portalı (ilan.gov.tr)',
      kaynak: 'ilangov',
      kaynakAdi: 'ilan.gov.tr',
      ilanUrl: fullUrl,
      basvuruUrl: fullUrl,
      yayinTarihi: parseTurkishDate(dates[0]),
      sonBasvuruTarihi: parseTurkishDate(dates[1]),
      metin: `${text} ${parentText}`,
    });
  });

  const unique = new Map<string, RawScrapedIlan>();
  for (const item of items.slice(0, 25)) {
    unique.set(item.id, item);
  }
  return Array.from(unique.values());
}
