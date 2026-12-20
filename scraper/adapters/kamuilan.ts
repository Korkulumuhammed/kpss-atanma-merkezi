import * as cheerio from 'cheerio';
import type { RawScrapedIlan } from '../classifier';
import { analyzePublicAnnouncementPdf } from '../analyzer';
import { extractPdfLinesFromBuffer } from '../../src/engine/tableParser';
import { parseTurkishDate } from './osym';

const SBB_HOME = 'https://kamuilan.sbb.gov.tr/';
const KARIYER_KAPISI_URL = 'https://kariyerkapisi.gov.tr/isealim';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const TR_MONTHS: Record<string, number> = {
  ocak: 1,
  şubat: 2,
  subat: 2,
  mart: 3,
  nisan: 4,
  mayıs: 5,
  mayis: 5,
  haziran: 6,
  temmuz: 7,
  ağustos: 8,
  agustos: 8,
  eylül: 9,
  eylul: 9,
  ekim: 10,
  kasım: 11,
  kasim: 11,
  aralık: 12,
  aralik: 12,
};

function parseTurkishDayMonthRange(text: string): {
  cleanTitle: string;
  startIso?: string;
  endIso?: string;
} {
  const regex =
    /(\d{1,2})\s+(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)\s*[-–]\s*(\d{1,2})\s+(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)/i;
  const match = text.match(regex);
  if (!match) return { cleanTitle: text.trim() };

  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;

  const sDay = Number(match[1]);
  const sMonth = TR_MONTHS[match[2].toLocaleLowerCase('tr-TR')] ?? curMonth;
  const eDay = Number(match[3]);
  const eMonth = TR_MONTHS[match[4].toLocaleLowerCase('tr-TR')] ?? curMonth;

  const sYear = curMonth === 12 && sMonth === 1 ? curYear + 1 : curYear;
  const eYear = eMonth < sMonth ? sYear + 1 : sYear;

  const pad = (n: number) => String(n).padStart(2, '0');
  const startIso = `${sYear}-${pad(sMonth)}-${pad(sDay)}`;
  const endIso = `${eYear}-${pad(eMonth)}-${pad(eDay)}`;
  const cleanTitle = text.replace(match[0], '').replace(/\s+/g, ' ').trim();

  return { cleanTitle, startIso, endIso };
}

function extractKurumFromTitle(title: string): string {
  const m = title.match(/^(.+?)\s+\d+\s+/);
  if (m && m[1].length >= 5) return m[1].trim();
  const m2 = title.match(/^(.+?)\s+(SÖZLEŞMELİ|MEMUR|PERSONEL|İŞÇİ|ALIM|SÜRE)/i);
  if (m2 && m2[1].length >= 5) return m2[1].trim();
  return 'Kamu Kurumu (SBB Kamu İlan)';
}

/**
 * PDF metninden kalıcı, oturuma bağlı olmayan resmi URL'leri çıkarır.
 * ASLA kamuilan.sbb.gov.tr/ilanDetay.aspx?kod=... döndürmez!
 */
function extractPermanentLinksFromPdfText(text: string): {
  basvuruUrl: string;
  ilanUrl: string;
} {
  const lower = text.toLocaleLowerCase('tr-TR');
  const hasKariyerKapisi =
    /isealimkariyerkapisi\.cbiko\.gov\.tr|kariyerkapisi\.gov\.tr|kariyer kap[ıi]s[ıi]|e-devlet/i.test(
      lower
    );

  // Metindeki http(s):// veya www. ile başlayan .gov.tr / .edu.tr / .bel.tr / .org.tr linkleri
  const urlMatches = text.match(
    /(?:https?:\/\/|www\.)[a-zA-Z0-9.-]+\.(?:gov|edu|bel|org)\.tr(?:\/[^\s),;<>"]*)?/gi
  );

  let kurumUrl: string | undefined;
  if (urlMatches) {
    for (const raw of urlMatches) {
      const cleaned = raw.replace(/[.,;:)\]]+$/, '');
      if (/kamuilan\.sbb\.gov\.tr\/ilandetay/i.test(cleaned)) continue;
      if (/turkiye\.gov\.tr\/?$/i.test(cleaned)) continue;
      if (/kariyerkapisi/i.test(cleaned)) continue;
      if (/[-_/]$/.test(cleaned) && cleaned.length > 40) continue; // Satır sonu kesilmiş URL'leri atla
      const normalized = cleaned.startsWith('http') ? cleaned : `https://${cleaned}`;
      kurumUrl = normalized;
      break;
    }
  }

  if (hasKariyerKapisi) {
    return {
      basvuruUrl: KARIYER_KAPISI_URL,
      ilanUrl: kurumUrl || SBB_HOME,
    };
  }

  return {
    basvuruUrl: kurumUrl || SBB_HOME,
    ilanUrl: kurumUrl || SBB_HOME,
  };
}

interface PendingItem {
  id: string;
  cleanTitle: string;
  kurum: string;
  detailUrl: string;
  startIso?: string;
  endIso?: string;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function run() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}

export async function scrapeKamuIlan(): Promise<RawScrapedIlan[]> {
  const homeRes = await fetch(SBB_HOME, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.5',
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!homeRes.ok) {
    throw new Error(`HTTP ${homeRes.status} (${SBB_HOME})`);
  }

  // ASP.NET oturum çerezini yakala (detay PDF'leri yalnızca aynı oturumda açılır)
  const setCookies =
    typeof homeRes.headers.getSetCookie === 'function'
      ? homeRes.headers.getSetCookie()
      : homeRes.headers.get('set-cookie')
      ? [homeRes.headers.get('set-cookie') as string]
      : [];
  const cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');

  const html = await homeRes.text();
  const $ = cheerio.load(html);
  const todayIso = new Date().toISOString().slice(0, 10);

  const pendingMap = new Map<string, PendingItem>();

  $('a').each((_, el) => {
    const href = $(el).attr('href') || '';
    if (!href.includes('ilanDetay')) return;
    const rawText = $(el).text().replace(/\s+/g, ' ').trim();
    if (!rawText || rawText.length < 15) return;

    const { cleanTitle, startIso, endIso } = parseTurkishDayMonthRange(rawText);
    const fallbackDates = rawText.match(/\d{2}[./-]\d{2}[./-]\d{4}/g) || [];
    const yayinTarihi = startIso || parseTurkishDate(fallbackDates[0]);
    const sonBasvuruTarihi = endIso || parseTurkishDate(fallbackDates[1] || fallbackDates[0]);

    // Süresi geçmiş ilanları baştan ele
    if (sonBasvuruTarihi && sonBasvuruTarihi < todayIso) return;

    const kurum = extractKurumFromTitle(cleanTitle);
    const idSlug = cleanTitle
      .toLocaleLowerCase('tr-TR')
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 48);
    const detailUrl = href.startsWith('http')
      ? href
      : `https://kamuilan.sbb.gov.tr/${href.replace(/^\//, '')}`;

    if (!pendingMap.has(`kamuilan-${idSlug}`)) {
      pendingMap.set(`kamuilan-${idSlug}`, {
        id: `kamuilan-${idSlug}`,
        cleanTitle,
        kurum,
        detailUrl,
        startIso: yayinTarihi,
        endIso: sonBasvuruTarihi,
      });
    }
  });

  // En fazla 35 aktif ilanı oturum çereziyle çekip gerçek PDF metninden kalıcı link ve şart çıkar
  const pending = Array.from(pendingMap.values()).slice(0, 35);

  const enriched = await mapWithConcurrency(pending, 3, async (item): Promise<RawScrapedIlan> => {
    let pdfText = '';
    try {
      const pdfRes = await fetch(item.detailUrl, {
        headers: {
          'User-Agent': USER_AGENT,
          Referer: SBB_HOME,
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
        signal: AbortSignal.timeout(12000),
      });

      if (pdfRes.ok) {
        const buf = new Uint8Array(await pdfRes.arrayBuffer());
        const header = String.fromCharCode(...buf.subarray(0, 5));
        if (header.startsWith('%PDF')) {
          const lines = await extractPdfLinesFromBuffer(buf, { maxPages: 5, isNode: true });
          pdfText = lines.join(' ');
        }
      }
    } catch {
      // Detay PDF zaman aşımı veya hata durumunda güvenli fallback
    }

    const { basvuruUrl, ilanUrl } = extractPermanentLinksFromPdfText(pdfText);
    const { temizOzet, detayAnaliz, cikarilanSehirler } = analyzePublicAnnouncementPdf(
      item.cleanTitle,
      item.kurum,
      pdfText,
      item.startIso,
      item.endIso
    );

    return {
      id: item.id,
      baslik: item.cleanTitle,
      kurum: item.kurum,
      kaynak: 'kamuilan',
      kaynakAdi: 'Kamu İlan (SBB)',
      // ASLA oturuma bağlı kırık ilanDetay.aspx?kod=... kaydetme!
      ilanUrl,
      basvuruUrl,
      yayinTarihi: item.startIso,
      sonBasvuruTarihi: item.endIso,
      metin: `${temizOzet}\n${pdfText.slice(0, 3000)}`.trim(),
      sehirlerHint: cikarilanSehirler,
      detayAnaliz,
    };
  });

  return enriched;
}
