import fs from 'node:fs/promises';
import path from 'node:path';
import { parseOsymTablo1PdfBuffer } from '../src/engine/tableParser';
import type { MerkeziAtamaVerisi } from '../src/types/kpss';

const OUTPUT_PATH = path.resolve(process.cwd(), 'public', 'data', 'kpss-2026-2-ornek.json');
const OFFICIAL_GUIDE_URL =
  'https://osym.gov.tr/kpss-20262-bazi-kamu-kurum-ve-kuruluslarinin-kadro-ve-pozisyonlarina-yerlestirme-yapmak-icin-tercih-kilavuzu-ve-tablolar';

async function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    console.error(
      'Kullanım: npm run import:tablo1 -- "C:\\tam\\yol\\tablo-1-ortaogretim.pdf"'
    );
    process.exitCode = 1;
    return;
  }

  const resolved = path.resolve(inputPath);
  const data = await fs.readFile(resolved);
  console.log(`[Tablo-1 Aktarım] Okunuyor: ${resolved} (${data.length} bayt)...`);

  const { kadrolar, uyarilar } = await parseOsymTablo1PdfBuffer(data, { isNode: true });

  if (kadrolar.length === 0) {
    console.error('[Tablo-1 Aktarım] Kadro bulunamadı!', uyarilar);
    process.exitCode = 1;
    return;
  }

  const toplamKontenjan = kadrolar.reduce((acc, k) => acc + k.kontenjan, 0);
  const kod2001 = kadrolar.filter((k) => k.nitelikKodlari.includes('2001'));
  const kod2001Kont = kod2001.reduce((acc, k) => acc + k.kontenjan, 0);
  const kod6506 = kadrolar.filter((k) => k.nitelikKodlari.includes('6506')).length;

  const veri: MerkeziAtamaVerisi = {
    donem: 'KPSS-2026/2 (Resmi ÖSYM Tablo-1)',
    sonBasvuruTarihi: '2026-12-24T23:59:00+03:00',
    ornekVeri: false,
    aciklama: `ÖSYM resmi KPSS-2026/2 Ortaöğretim Tablo-1 PDF dosyasından eksiksiz aktarıldı (${kadrolar.length} kadro satırı, toplam ${toplamKontenjan} kontenjan). Kaynak: ${OFFICIAL_GUIDE_URL}`,
    kadrolar,
  };

  await fs.writeFile(OUTPUT_PATH, JSON.stringify(veri, null, 2), 'utf-8');
  console.log(`✓ ${kadrolar.length} kadro (${toplamKontenjan} kontenjan) kaydedildi -> ${OUTPUT_PATH}`);
  console.log(`  • 2001 (Genel Lise): ${kod2001.length} kadro satırı (${kod2001Kont} kontenjan)`);
  console.log(`  • 6506 (B Ehliyet): ${kod6506} kadro satırı`);
  if (uyarilar.length > 0) {
    console.warn('  Uyarılar:', uyarilar);
  }
}

main().catch((err) => {
  console.error('[Tablo-1 Aktarım] Hata:', err);
  process.exitCode = 1;
});
