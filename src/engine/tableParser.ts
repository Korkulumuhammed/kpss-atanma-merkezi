import * as XLSX from 'xlsx';
import type { MerkeziKadro } from '../types/kpss';

export interface ParseResult {
  kadrolar: MerkeziKadro[];
  uyarilar: string[];
  kaynakTipi: 'pdf' | 'excel' | 'csv' | 'metin';
}

const TURKIYE_ILLERI_UPPER = [
  'ADANA', 'ADIYAMAN', 'AFYONKARAHİSAR', 'AĞRI', 'AKSARAY', 'AMASYA', 'ANKARA', 'ANTALYA',
  'ARDAHAN', 'ARTVİN', 'AYDIN', 'BALIKESİR', 'BARTIN', 'BATMAN', 'BAYBURT', 'BİLECİK',
  'BİNGÖL', 'BİTLİS', 'BOLU', 'BURDUR', 'BURSA', 'ÇANAKKALE', 'ÇANKIRI', 'ÇORUM',
  'DENİZLİ', 'DİYARBAKIR', 'DÜZCE', 'EDİRNE', 'ELAZIĞ', 'ERZİNCAN', 'ERZURUM', 'ESKİŞEHİR',
  'GAZİANTEP', 'GİRESUN', 'GÜMÜŞHANE', 'HAKKARİ', 'HATAY', 'IĞDIR', 'ISPARTA', 'İSTANBUL',
  'İZMİR', 'KAHRAMANMARAŞ', 'KARABÜK', 'KARAMAN', 'KARS', 'KASTAMONU', 'KAYSERİ', 'KIRIKKALE',
  'KIRKLARELİ', 'KIRŞEHİR', 'KİLİS', 'KOCAELİ', 'KONYA', 'KÜTAHYA', 'MALATYA', 'MANİSA',
  'MARDİN', 'MERSİN', 'MUĞLA', 'MUŞ', 'NEVŞEHİR', 'NİĞDE', 'ORDU', 'OSMANİYE',
  'RİZE', 'SAKARYA', 'SAMSUN', 'SİİRT', 'SİNOP', 'SİVAS', 'ŞANLIURFA', 'ŞIRNAK',
  'TEKİRDAĞ', 'TOKAT', 'TRABZON', 'TUNCELİ', 'UŞAK', 'VAN', 'YALOVA', 'YOZGAT', 'ZONGULDAK',
];

const ILLER_SET = new Set(TURKIYE_ILLERI_UPPER);

function normalizeHeader(h: string): string {
  return h
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '');
}

function isPdfHeaderOrFooterLine(line: string): boolean {
  const upper = line.toLocaleUpperCase('tr-TR').trim();
  if (!upper) return true;
  if (
    /^(TABLO\s*-?\s*1|KPSS-\d{4}\/\d|SAYFA\s+\d|KADRO\s*KODU|ÖSYM|TERCİH\s*KODU|BÜTÜN\s*HAKLARI|KURUM\s*ADI\s+UNVANI)/.test(
      upper
    )
  ) {
    return true;
  }
  if (/^\d+\s*\/\s*\d+$/.test(upper)) return true;
  return false;
}

/**
 * Bir hücreden veya satırdan ÖSYM nitelik kodlarını (4 haneli sayılar: 1101, 2001, 6262, 6506, 7248 vb.) çıkarır.
 */
export function extractNitelikKodlari(rawValues: unknown[]): string[] {
  const kodlar = new Set<string>();
  for (const val of rawValues) {
    if (val === null || val === undefined) continue;
    const text = String(val);
    const matches = text.match(/\b([1267]\d{3})\b/g);
    if (matches) {
      for (const m of matches) {
        // Yıl olabilecek 2020-2030 arası değerler (2023 hariç — 2023 elektrik-elektronik kodu!)
        if (m === '2026' || m === '2025' || m === '2024' || m === '2027') continue;
        kodlar.add(m);
      }
    }
  }
  return Array.from(kodlar);
}

/**
 * ÖSYM Tablo-1 PDF dosyasından çıkarılmış metin satırlarını (9 haneli ÖSYM kadro kodu ile başlayan kayıtlar)
 * eksiksiz biçimde MerkeziKadro nesnelerine dönüştürür.
 * Hem tek satırlık hem de kurum/unvan/nitelik sütunları alt satıra sarmış çok satırlı kayıtları destekler.
 */
export function parseOsymTablo1PdfLines(lines: string[]): {
  kadrolar: MerkeziKadro[];
  uyarilar: string[];
} {
  const uyarilar: string[] = [];
  const records: string[] = [];
  let current = '';

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (isPdfHeaderOrFooterLine(line)) continue;

    // 9 haneli ÖSYM tercih/kadro kodu ile başlayan yeni bir kayıt mı?
    if (/^\d{9}\b/.test(line)) {
      if (current) records.push(current);
      current = line;
    } else if (current) {
      // Devam satırını mevcut kayda ekle (ÖSYM bazen kurum/unvan veya nitelik kodlarını alt satıra sarar)
      current = `${current} ${line}`;
    }
  }
  if (current) records.push(current);

  const kadrolar: MerkeziKadro[] = [];
  const seenCodes = new Set<string>();

  for (const rec of records) {
    const codeMatch = rec.match(/^(\d{9})\s+(.*)$/);
    if (!codeMatch) continue;
    const kadroKodu = codeMatch[1];
    if (seenCodes.has(kadroKodu)) continue;
    seenCodes.add(kadroKodu);

    const rest = codeMatch[2].trim();

    // 1. Nitelik kodlarını çıkar (1xxx, 2xxx, 6xxx, 7xxx — yıldan arındırılmış)
    const nitelikKodlari = extractNitelikKodlari([rest]);

    // 2. Teşkilat bilgisini bul (TAŞRA / MERKEZ / YURTDIŞI)
    let teskilat: string | undefined;
    const teskilatMatch = rest.match(/\b(TAŞRA|TASRA|MERKEZ|YURTDIŞI|YURTDISI)\b/i);
    if (teskilatMatch) {
      const t = teskilatMatch[1].toLocaleUpperCase('tr-TR');
      teskilat = t === 'TASRA' ? 'TAŞRA' : t === 'YURTDISI' ? 'YURTDIŞI' : t;
    }

    // 3. İl bilgisini bul (ÖSYM il isimleri büyük harf ve genelde TAŞRA/MERKEZ öncesindedir)
    let il = 'Belirtilmemiş';
    let ilIndex = -1;
    const tokens = rest.split(/\s+/);
    for (let i = 0; i < tokens.length; i++) {
      const cleanTok = tokens[i].replace(/[^A-ZÇĞİÖŞÜa-zçğıöşü]/g, '').toLocaleUpperCase('tr-TR');
      if (ILLER_SET.has(cleanTok)) {
        // Genelde "KONYA" kurum adının başında da olabilir (ör. KONYA TEKNİK ÜNİVERSİTESİ);
        // o yüzden son eşleşen ili tercih ediyoruz!
        il = cleanTok;
        ilIndex = i;
      }
    }

    // 4. Kontenjan (adet): nitelik kodlarından önce gelen son 1-3 haneli tam sayı
    let kontenjan = 1;
    const withoutQuals = rest.replace(/\b([1267]\d{3})\b/g, ' ');
    const afterIl = ilIndex >= 0 ? tokens.slice(ilIndex + 1).join(' ') : withoutQuals;
    const countSearchTarget = afterIl.replace(/\b([1267]\d{3})\b/g, ' ').replace(/\b\d{1,2}\s*(?:Sınıf|Derece)\b/gi, ' ');
    const smallNums = [...countSearchTarget.matchAll(/\b(\d{1,3})\b/g)]
      .map((m) => Number(m[1]))
      .filter((n) => n >= 1 && n <= 200);
    if (smallNums.length > 0) {
      // ÖSYM Tablo-1 sırası genelde: İl | İlçe | Teşkilat | Kadro Derecesi (ör. 10, 11, 12, 13) | Adet | Nitelikler
      // Eğer sondaki sayı küçük bir adet ise (en fazla 100) onu seç; tek sayı varsa onu al.
      kontenjan = smallNums[smallNums.length - 1];
    }

    // 5. Kurum ve Unvan çıkarımı
    const coreBeforeIl =
      ilIndex > 0 ? tokens.slice(0, ilIndex).join(' ') : rest.split(/\b[1267]\d{3}\b/)[0].trim();

    let kurum = coreBeforeIl;
    let unvan = 'Ortaöğretim Kadrosu';

    const unvanKeywords =
      /(?<![A-ZÇĞİÖŞÜa-zçğıöşü])(DESTEK PERSONELİ|HİZMETLİ|ŞOFÖR|MEMUR|TEKNİSYEN|AŞÇI|KALORİFERCİ|BEKÇİ|BAHÇIVAN|KORUMA VE GÜVENLİK GÖREVLİSİ|VERİ HAZIRLAMA VE KONTROL İŞLETMENİ|V\.H\.K\.İ\.|VHKİ|İKM|ZABIT KATİBİ|ARŞİV MEMURU|SANTRAL MEMURU|DAĞITICI|BİLGİSAYAR İŞLETMENİ|SAĞLIK MEMURU|HEMŞİRE|LABORANT|VETERİNER SAĞLIK TEKNİSYENİ|İTFAİYE ERİ|ZABITA MEMURU|AMBAR MEMURU|SATINALMA MEMURU|VEZNEDAR|ŞEF|SEKRETER|TAHSİLDAR|ANTRENÖR|EBELİK|EBE|ATT)(?![A-ZÇĞİÖŞÜa-zçğıöşü])/i;

    const uMatch = coreBeforeIl.match(unvanKeywords);
    if (uMatch && uMatch.index !== undefined) {
      kurum = coreBeforeIl.slice(0, uMatch.index).trim().replace(/[-–,/]+$/, '').trim();
      unvan = coreBeforeIl.slice(uMatch.index).trim();
    } else if (coreBeforeIl.includes('  ')) {
      const parts = coreBeforeIl.split(/\s{2,}/);
      kurum = parts[0].trim();
      unvan = parts.slice(1).join(' ').trim();
    }

    // İlçe tahmini (il ile teşkilat/sayı arasındaki ilk kelime/ler)
    let ilce: string | undefined;
    if (ilIndex >= 0) {
      const afterIlTokens = tokens.slice(ilIndex + 1);
      const ilceParts: string[] = [];
      for (const t of afterIlTokens) {
        const up = t.toLocaleUpperCase('tr-TR');
        if (
          /^(TAŞRA|TASRA|MERKEZ|YURTDIŞI|YURTDISI|GİH|YH|TH|SH|AH|EH)$/.test(up) ||
          /^\d+$/.test(up)
        ) {
          break;
        }
        if (up.length >= 2) ilceParts.push(t);
        if (ilceParts.length >= 2) break;
      }
      if (ilceParts.length > 0) ilce = ilceParts.join(' ');
    }

    kadrolar.push({
      kadroKodu,
      kurum: kurum || 'Kamu Kurumu',
      unvan: unvan || 'Ortaöğretim Kadrosu',
      il,
      ilce,
      teskilat,
      kontenjan,
      nitelikKodlari,
    });
  }

  if (kadrolar.length === 0) {
    uyarilar.push(
      'PDF içinde 9 haneli ÖSYM kadro kodu (ör. 390110001) ile başlayan satır bulunamadı. Lütfen ÖSYM KPSS-2026/2 Tablo-1 (Ortaöğretim) PDF dosyasını seçtiğinizden emin olun.'
    );
  }

  return { kadrolar, uyarilar };
}

interface TextItemLike {
  str?: string;
  transform?: number[];
}

/**
 * pdfjs-dist kullanarak bir ArrayBuffer'dan y-koordinatına göre gruplanmış metin satırlarını çıkarır.
 */
export async function extractPdfLinesFromBuffer(
  data: ArrayBuffer | Uint8Array,
  options?: { maxPages?: number; isNode?: boolean }
): Promise<string[]> {
  const bytes =
    data instanceof ArrayBuffer
      ? new Uint8Array(data)
      : new Uint8Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));

  const pdfjs = options?.isNode
    ? await import('pdfjs-dist/legacy/build/pdf.mjs')
    : await import('pdfjs-dist');

  if (!options?.isNode && pdfjs.GlobalWorkerOptions) {
    // Vite'a gömülü yerel worker — CDN bağımlılığı yok
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
  }

  const loadingTask = pdfjs.getDocument({
    data: bytes,
    useSystemFonts: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const pageLimit = options?.maxPages
    ? Math.min(options.maxPages, pdfDoc.numPages)
    : pdfDoc.numPages;

  const allLines: string[] = [];

  for (let p = 1; p <= pageLimit; p++) {
    const page = await pdfDoc.getPage(p);
    const textContent = await page.getTextContent();
    const rowBuckets: { y: number; items: { x: number; str: string }[] }[] = [];

    for (const rawItem of textContent.items as TextItemLike[]) {
      const str = (rawItem.str ?? '').trim();
      if (!str) continue;
      const x = rawItem.transform ? rawItem.transform[4] : 0;
      const y = rawItem.transform ? rawItem.transform[5] : 0;

      // Aynı yatay satırdaki öğeleri (±3.5 pt tolerans) tek satırda birleştir
      let bucket = rowBuckets.find((b) => Math.abs(b.y - y) <= 3.5);
      if (!bucket) {
        bucket = { y, items: [] };
        rowBuckets.push(bucket);
      }
      bucket.items.push({ x, str });
    }

    // PDF koordinat sisteminde yukarıdan aşağıya sırala (y büyük -> küçük), satır içi x küçük -> büyük
    rowBuckets.sort((a, b) => b.y - a.y);
    for (const bucket of rowBuckets) {
      bucket.items.sort((a, b) => a.x - b.x);
      const line = bucket.items
        .map((i) => i.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (line) allLines.push(line);
    }
  }

  await loadingTask.destroy();
  return allLines;
}

/**
 * Resmi ÖSYM KPSS Tablo-1 PDF'lerinin sabit X-koordinatlı sütun yapısını kullanarak
 * 9 haneli kadro kodu, kurum, istihdam şekli, unvan, il, ilçe, teşkilat, adet ve nitelik
 * kodlarını kayıpsız ayrıştırır; standart dışı PDF'lerde satır tabanlı ayrıştırıcıya düşer.
 */
export async function parseOsymTablo1PdfBuffer(
  data: ArrayBuffer | Uint8Array,
  options?: { isNode?: boolean }
): Promise<{ kadrolar: MerkeziKadro[]; uyarilar: string[] }> {
  const bytes =
    data instanceof ArrayBuffer
      ? new Uint8Array(data)
      : new Uint8Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
  const pdfjs = options?.isNode
    ? await import('pdfjs-dist/legacy/build/pdf.mjs')
    : await import('pdfjs-dist');

  if (!options?.isNode && pdfjs.GlobalWorkerOptions) {
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
  }

  const loadingTask = pdfjs.getDocument({
    data: bytes,
    useSystemFonts: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const xParsed: MerkeziKadro[] = [];
  const seenCodes = new Set<string>();
  const fallbackLines: string[] = [];

  for (let p = 1; p <= pdfDoc.numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const textContent = await page.getTextContent();
    const rowBuckets: { y: number; items: { x: number; str: string }[] }[] = [];

    for (const rawItem of textContent.items as TextItemLike[]) {
      const str = (rawItem.str ?? '').trim();
      if (!str) continue;
      const x = Math.round(rawItem.transform ? rawItem.transform[4] : 0);
      const y = Math.round(rawItem.transform ? rawItem.transform[5] : 0);
      let bucket = rowBuckets.find((b) => Math.abs(b.y - y) <= 3);
      if (!bucket) {
        bucket = { y, items: [] };
        rowBuckets.push(bucket);
      }
      bucket.items.push({ x, str });
    }

    rowBuckets.sort((a, b) => b.y - a.y);
    for (const bucket of rowBuckets) {
      bucket.items.sort((a, b) => a.x - b.x);
      const lineText = bucket.items
        .map((i) => i.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (lineText) fallbackLines.push(lineText);

      const first = bucket.items.find((i) => i.x < 60);
      if (!first || !/^\d{9}$/.test(first.str)) continue;
      if (seenCodes.has(first.str)) continue;

      const col = (min: number, max: number) =>
        bucket.items
          .filter((i) => i.x >= min && i.x < max)
          .map((i) => i.str)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();

      const kurum = col(105, 305);
      const kadroTipi = col(305, 390);
      const unvan = col(390, 490);
      const il = col(490, 554);
      const ilce = col(554, 603);
      const teskilat = col(603, 635);
      const rawAdet = Number(col(685, 705).replace(/[^\d]/g, ''));
      const nitelikKodlari = bucket.items
        .filter((i) => i.x >= 705 && /^\d{4}$/.test(i.str))
        .map((i) => i.str);

      if (kurum && unvan && il && Number.isFinite(rawAdet) && rawAdet > 0) {
        seenCodes.add(first.str);
        xParsed.push({
          kadroKodu: first.str,
          kurum,
          unvan,
          il,
          ilce: ilce || undefined,
          teskilat: teskilat || undefined,
          kontenjan: rawAdet,
          nitelikKodlari: Array.from(new Set(nitelikKodlari)),
          kadroTipi: kadroTipi || undefined,
        });
      }
    }
  }

  await loadingTask.destroy();

  if (xParsed.length >= 10) {
    return { kadrolar: xParsed, uyarilar: [] };
  }

  return parseOsymTablo1PdfLines(fallbackLines);
}

export async function parsePdfFile(file: File): Promise<ParseResult> {
  const buffer = await file.arrayBuffer();
  const { kadrolar, uyarilar } = await parseOsymTablo1PdfBuffer(buffer);
  return { kadrolar, uyarilar, kaynakTipi: 'pdf' };
}

/**
 * 2D satır dizisinden (Excel veya CSV çıktısı) ÖSYM Tablo-1 kadro kayıtlarını akıllı sütun eşleştirme ile okur.
 */
export function parseTabloRows(rows: unknown[][]): { kadrolar: MerkeziKadro[]; uyarilar: string[] } {
  const uyarilar: string[] = [];
  if (rows.length === 0) {
    return { kadrolar: [], uyarilar: ['Dosyada okunabilir satır bulunamadı.'] };
  }

  // Başlık satırını bul (ilk 15 satır içinde "kadro", "kurum", "unvan" veya "nitelik" geçen satır)
  let headerIdx = -1;
  for (let i = 0; i < Math.min(15, rows.length); i++) {
    const joined = rows[i].map((c) => normalizeHeader(String(c ?? ''))).join(' ');
    if (
      (joined.includes('kurum') || joined.includes('unvan')) &&
      (joined.includes('kod') || joined.includes('nitelik') || joined.includes('tercih'))
    ) {
      headerIdx = i;
      break;
    }
  }

  const kadrolar: MerkeziKadro[] = [];

  if (headerIdx !== -1) {
    const headers = rows[headerIdx].map((c) => normalizeHeader(String(c ?? '')));

    const idxKadroKodu = headers.findIndex(
      (h) => h.includes('kadrokod') || h.includes('tercihkod') || h === 'kodu' || h === 'kod'
    );
    const idxKurum = headers.findIndex((h) => h.includes('kurum'));
    const idxUnvan = headers.findIndex((h) => h.includes('unvan') || h.includes('kadrounvan'));
    const idxIl = headers.findIndex((h) => h === 'il' || h.includes('sehir') || h.includes('ili'));
    const idxIlce = headers.findIndex((h) => h.includes('ilce'));
    const idxTeskilat = headers.findIndex((h) => h.includes('teskilat'));
    const idxKontenjan = headers.findIndex(
      (h) =>
        (h.includes('kadro') && (h.includes('say') || h.includes('adet'))) ||
        h.includes('kontenjan') ||
        h === 'sayi' ||
        h === 'adet'
    );
    const idxTaban = headers.findIndex((h) => h.includes('taban') || h.includes('puan'));

    const nitelikColIndices = headers
      .map((h, i) => (h.includes('nitelik') || h.includes('kosul') || h.includes('sart') ? i : -1))
      .filter((i) => i !== -1);

    for (let r = headerIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;

      const rawCode = idxKadroKodu >= 0 ? String(row[idxKadroKodu] ?? '').trim() : '';
      const kadroKodu = rawCode.replace(/\s+/g, '') || `SATIR-${r + 1}`;
      const kurum = idxKurum >= 0 ? String(row[idxKurum] ?? '').trim() : '';
      const unvan = idxUnvan >= 0 ? String(row[idxUnvan] ?? '').trim() : '';

      if (!kurum && !unvan) continue;

      const il = idxIl >= 0 ? String(row[idxIl] ?? '').trim() : 'Belirtilmemiş';
      const ilce = idxIlce >= 0 ? String(row[idxIlce] ?? '').trim() : undefined;
      const teskilat = idxTeskilat >= 0 ? String(row[idxTeskilat] ?? '').trim() : undefined;
      const rawKontenjan =
        idxKontenjan >= 0 ? Number(String(row[idxKontenjan] ?? '1').replace(/[^\d]/g, '')) : 1;
      const kontenjan = Number.isFinite(rawKontenjan) && rawKontenjan > 0 ? rawKontenjan : 1;

      const rawTaban = idxTaban >= 0 ? String(row[idxTaban] ?? '').replace(',', '.').trim() : '';
      const parsedTaban = rawTaban ? Number(rawTaban) : null;
      const gecmisTabanPuan =
        parsedTaban !== null && Number.isFinite(parsedTaban) && parsedTaban >= 40 && parsedTaban <= 100
          ? parsedTaban
          : null;

      const nitelikSources =
        nitelikColIndices.length > 0
          ? nitelikColIndices.map((idx) => row[idx])
          : row.filter((_, i) => i !== idxKadroKodu && i !== idxKontenjan);

      const nitelikKodlari = extractNitelikKodlari(nitelikSources);

      kadrolar.push({
        kadroKodu,
        kurum: kurum || 'Kamu Kurumu',
        unvan: unvan || 'Memur / Personel',
        il: il || 'Belirtilmemiş',
        ilce: ilce || undefined,
        teskilat: teskilat || undefined,
        kontenjan,
        nitelikKodlari,
        gecmisTabanPuan,
      });
    }
  } else {
    // Başlıksız düz satır ayrıştırma (9 haneli ÖSYM kadro kodu ile başlayan satırlar)
    uyarilar.push(
      'Standart tablo başlığı bulunamadı; satırlar akıllı ÖSYM kodu deseniyle ayrıştırıldı.'
    );
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const joined = row
        .map((c) => String(c ?? '').trim())
        .filter(Boolean)
        .join(' ');
      const osymCodeMatch = joined.match(/\b(\d{9})\b/);
      if (!osymCodeMatch) continue;

      const nitelikKodlari = extractNitelikKodlari(row);
      const temizMetin = joined.replace(osymCodeMatch[1], '').trim();
      const parcalar = row.map((c) => String(c ?? '').trim()).filter(Boolean);

      kadrolar.push({
        kadroKodu: osymCodeMatch[1],
        kurum: parcalar[1] || temizMetin.slice(0, 60),
        unvan: parcalar[2] || 'Ortaöğretim Kadrosu',
        il: parcalar[3] || 'Belirtilmemiş',
        kontenjan: 1,
        nitelikKodlari,
      });
    }
  }

  if (kadrolar.length === 0) {
    uyarilar.push(
      'Hiç kadro ayrıştırılamadı. ÖSYM Tablo-1 PDF/Excel (.xlsx) dosyasının "Kadro Kodu, Kurum, Unvan, İl, Nitelik" bilgilerini içerdiğinden emin olun.'
    );
  }

  return { kadrolar, uyarilar };
}

export async function parseExcelOrCsvFile(file: File): Promise<ParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { kadrolar: [], uyarilar: ['Excel çalışma sayfası bulunamadı.'], kaynakTipi: 'excel' };
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  const { kadrolar, uyarilar } = parseTabloRows(rows);
  const kaynakTipi = file.name.toLowerCase().endsWith('.csv') ? 'csv' : 'excel';
  return { kadrolar, uyarilar, kaynakTipi };
}

export function parsePastedText(text: string): ParseResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Eğer yapıştırılan metin PDF'ten kopyalanmışsa (9 haneli kadro kodu ve sekme yok)
  const hasTabs = lines.some((l) => l.includes('\t'));
  const hasOsymPdfRows = lines.some((l) => /^\d{9}\s+/.test(l));
  if (!hasTabs && hasOsymPdfRows) {
    const { kadrolar, uyarilar } = parseOsymTablo1PdfLines(lines);
    return { kadrolar, uyarilar, kaynakTipi: 'metin' };
  }

  const rows = lines.map((line) => {
    if (line.includes('\t')) return line.split('\t');
    if (line.includes(';')) return line.split(';');
    if (line.includes(',')) return line.split(',');
    return line.split(/\s{2,}/);
  });

  const { kadrolar, uyarilar } = parseTabloRows(rows);
  return { kadrolar, uyarilar, kaynakTipi: 'metin' };
}
