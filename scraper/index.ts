import fs from 'node:fs/promises';
import path from 'node:path';
import type { GunlukAnalizRaporu, KamuIlani, KaynakDurumu, TaramaMeta } from '../src/types/kpss';
import { isOncelikliIl } from '../src/engine/lifestyle';
import { classifyRawIlan, type RawScrapedIlan } from './classifier';
import { scrapeIlanGov } from './adapters/ilangov';
import { scrapeKamuIlan } from './adapters/kamuilan';
import { scrapeKariyerKapisi } from './adapters/kariyerkapisi';
import { scrapeOsym } from './adapters/osym';
import { sendNotificationEmail } from './notifier';

const DATA_DIR = path.resolve(process.cwd(), 'public', 'data');
const ILANLAR_PATH = path.join(DATA_DIR, 'ilanlar.json');
const META_PATH = path.join(DATA_DIR, 'meta.json');
const ANALIZ_PATH = path.join(DATA_DIR, 'gunluk-analiz.json');

interface AdapterSpec {
  id: string;
  ad: string;
  url: string;
  fn: () => Promise<RawScrapedIlan[]>;
}

const ADAPTERS: AdapterSpec[] = [
  { id: 'osym', ad: 'ÖSYM Duyurular', url: 'https://www.osym.gov.tr', fn: scrapeOsym },
  { id: 'kamuilan', ad: 'Kamu İlan (SBB)', url: 'https://kamuilan.sbb.gov.tr', fn: scrapeKamuIlan },
  {
    id: 'kariyerkapisi',
    ad: 'Kariyer Kapısı',
    url: 'https://kariyerkapisi.gov.tr/isealim',
    fn: scrapeKariyerKapisi,
  },
  { id: 'ilangov', ad: 'ilan.gov.tr Kamu', url: 'https://www.ilan.gov.tr', fn: scrapeIlanGov },
];

async function readExistingIlanlar(): Promise<KamuIlani[]> {
  try {
    const raw = await fs.readFile(ILANLAR_PATH, 'utf-8');
    return JSON.parse(raw) as KamuIlani[];
  } catch {
    return [];
  }
}

function isNotExpired(dateStr: string): boolean {
  const todayIso = new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return true;
  return dateStr >= todayIso;
}

function hoursUntilDeadline(dateStr: string): number {
  const ts = new Date(`${dateStr}T23:59:59+03:00`).getTime();
  if (Number.isNaN(ts)) return 999;
  return (ts - Date.now()) / 3600_000;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const gunlukOzetMi = process.argv.includes('--daily-digest');
  const ehliyetAktif = process.env.B_EHLIYET_AKTIF === 'true';
  const oncelikliIller = (process.env.ONCELIKLI_ILLER || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  console.log(`[KPSS Tarayıcı] Başlatılıyor (dryRun=${dryRun}, gunlukOzet=${gunlukOzetMi})...`);

  const existing = await readExistingIlanlar();
  const existingIds = new Set(existing.map((i) => i.id));

  const kaynakDurumlari: KaynakDurumu[] = [];
  const scrapedClassified: KamuIlani[] = [];

  for (const adapter of ADAPTERS) {
    try {
      const rawItems = await adapter.fn();
      const classified = rawItems.map(classifyRawIlan);
      scrapedClassified.push(...classified);
      kaynakDurumlari.push({
        id: adapter.id,
        ad: adapter.ad,
        durum: 'basarili',
        bulunan: classified.length,
        url: adapter.url,
      });
      console.log(`  ✓ ${adapter.ad}: ${classified.length} ilan bulundu.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      kaynakDurumlari.push({
        id: adapter.id,
        ad: adapter.ad,
        durum: 'hata',
        bulunan: 0,
        url: adapter.url,
        hataMesaji: msg.slice(0, 140),
      });
      console.warn(`  ! ${adapter.ad} geçici hata: ${msg}`);
    }
  }

  // Canlı veri geldiyse örnek (seed) kayıtları temizle; hiç canlı veri gelemediyse mevcut veriyi koru
  const liveCount = scrapedClassified.length;
  const mergedMap = new Map<string, KamuIlani>();

  for (const item of existing) {
    if (liveCount > 0 && item.ornekVeri) continue;
    // Eski oturuma bağlı kırık SBB kod=... URL'lerini veya çiftlenen ÖSYM kayıtlarını temizle
    if (/kamuilan\.sbb\.gov\.tr\/ilandetay\.aspx\?kod=/i.test(item.basvuruUrl)) continue;
    if (/kamuilan\.sbb\.gov\.tr\/ilandetay\.aspx\?kod=/i.test(item.ilanUrl)) continue;
    if (item.id.startsWith('osym-kpss-2026-2-') || item.id === 'osym-kpss-2026-2-baz-kamu-kurum-ve-kurulu-lar-n-n-kad') continue;
    if (isNotExpired(item.sonBasvuruTarihi)) {
      mergedMap.set(item.id, item);
    }
  }

  const yeniUygunIlanlar: KamuIlani[] = [];

  for (const item of scrapedClassified) {
    if (!isNotExpired(item.sonBasvuruTarihi)) continue;
    const isNew = !existingIds.has(item.id);
    mergedMap.set(item.id, item);

    const egitimUygun = item.egitimDuzeyi === 'ortaogretim' || item.egitimDuzeyi === 'karma';
    const puanUygun = item.minPuan === null || item.minPuan <= 81.9;
    const ehliyetEngeli = !ehliyetAktif && item.gerekliKodlar.includes('6506');

    if (isNew && egitimUygun && puanUygun && !ehliyetEngeli) {
      yeniUygunIlanlar.push(item);
    }
  }

  const finalIlanlar = Array.from(mergedMap.values()).sort((a, b) =>
    b.yayinTarihi.localeCompare(a.yayinTarihi)
  );

  const acilSonTarihIlanlar = finalIlanlar.filter((item) => {
    const hours = hoursUntilDeadline(item.sonBasvuruTarihi);
    const egitimUygun = item.egitimDuzeyi === 'ortaogretim' || item.egitimDuzeyi === 'karma';
    const ehliyetEngeli = !ehliyetAktif && item.gerekliKodlar.includes('6506');
    return hours > 0 && hours <= 48 && egitimUygun && !ehliyetEngeli && !item.ornekVeri;
  });

  const meta: TaramaMeta = {
    sonTarama: new Date().toISOString(),
    durum: liveCount > 0 ? 'canli_guncel' : 'mevcut_korundu',
    kaynaklar: kaynakDurumlari,
  };

  const ortaogretimUyumlular = finalIlanlar.filter(
    (i) => i.egitimDuzeyi === 'ortaogretim' || i.egitimDuzeyi === 'karma'
  );
  const mulakatsizSayisi = ortaogretimUyumlular.filter(
    (i) => i.mulakatDurumu === 'mulakatsiz'
  ).length;
  const ehliyetliSayisi = ortaogretimUyumlular.filter((i) =>
    i.gerekliKodlar.includes('6506')
  ).length;
  const oncelikliIlIlanlari = ortaogretimUyumlular.filter((i) =>
    isOncelikliIl(i.sehirler, oncelikliIller)
  );
  const enCokKontenjanliKurumlar = ortaogretimUyumlular
    .filter((i) => typeof i.kontenjan === 'number' && i.kontenjan > 0)
    .sort((a, b) => (b.kontenjan ?? 0) - (a.kontenjan ?? 0))
    .slice(0, 5)
    .map((i) => ({
      baslik: i.baslik,
      kontenjan: i.kontenjan ?? 0,
      sonTarih: i.sonBasvuruTarihi,
      sehir: i.sehirler.join(', '),
    }));

  const nowDate = new Date();
  const bulgular: string[] = [
    `Bugün ${finalIlanlar.length} aktif kamu ilanı tarandı; bunların ${ortaogretimUyumlular.length} tanesi ortaöğretim/karma düzeyinde.`,
    `Mülakatsız (doğrudan KPSS P94 puan sıralamalı) tespit edilen ilan sayısı: ${mulakatsizSayisi}.`,
    `B sınıfı ehliyet (6506) şartı tespit edilen ilan sayısı: ${ehliyetliSayisi} (Şubat 2027’de ehliyetiniz çıkınca değerlendirebilirsiniz).`,
  ];
  if (oncelikliIller.length > 0) {
    bulgular.push(
      `Öncelikli illerinizde (${oncelikliIller.join(', ')}) şu an ${oncelikliIlIlanlari.length} aktif ilan bulundu.`
    );
  }
  if (enCokKontenjanliKurumlar.length > 0) {
    bulgular.push(
      `En yüksek kontenjanlı aktif ilan: ${enCokKontenjanliKurumlar[0].baslik} (${enCokKontenjanliKurumlar[0].kontenjan} kişi).`
    );
  }

  const gunlukAnaliz: GunlukAnalizRaporu = {
    tarih: nowDate.toISOString().slice(0, 10),
    saat: nowDate.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    toplamAktifIlan: finalIlanlar.length,
    ortaogretimIlanSayisi: ortaogretimUyumlular.length,
    mulakatsizSayisi,
    ehliyetliSayisi,
    yeniIlanSayisi: yeniUygunIlanlar.length,
    oncelikliIller,
    oncelikliIlIlanSayisi: oncelikliIlIlanlari.length,
    enCokKontenjanliKurumlar,
    bulgular,
  };

  if (!dryRun) {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(ILANLAR_PATH, JSON.stringify(finalIlanlar, null, 2), 'utf-8');
    await fs.writeFile(META_PATH, JSON.stringify(meta, null, 2), 'utf-8');
    await fs.writeFile(ANALIZ_PATH, JSON.stringify(gunlukAnaliz, null, 2), 'utf-8');
    console.log(`[KPSS Tarayıcı] ${finalIlanlar.length} ilan ve günlük analiz raporu kaydedildi.`);
  } else {
    console.log(`[DRY-RUN] Toplam ${finalIlanlar.length} ilan, ${yeniUygunIlanlar.length} yeni uygun ilan.`);
  }

  if (
    yeniUygunIlanlar.length > 0 ||
    acilSonTarihIlanlar.length > 0 ||
    oncelikliIlIlanlari.length > 0 ||
    gunlukOzetMi
  ) {
    const mailRes = await sendNotificationEmail(
      {
        yeniUygunIlanlar,
        acilSonTarihIlanlar,
        oncelikliIlIlanlari,
        gunlukOzetBulgular: bulgular,
        gunlukOzetMi,
        appUrl: process.env.APP_PUBLIC_URL || 'https://ais.osym.gov.tr',
      },
      dryRun
    );
    console.log(`[Bildirim] Durum:`, mailRes);
  }
}

main().catch((err) => {
  console.error('[KPSS Tarayıcı] Kritik hata:', err);
  process.exitCode = 1;
});
