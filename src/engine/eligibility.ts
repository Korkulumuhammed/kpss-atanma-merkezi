import type {
  AdayProfili,
  KamuIlani,
  MerkeziKadro,
  NitelikKoduBilgisi,
  PlanlananNitelik,
  UygunlukSonucu,
} from '../types/kpss';

export type NitelikSozlugu = Record<string, NitelikKoduBilgisi>;

const CALISMA_KOSULU_KODLARI = new Set(['6262', '7247', '7248', '7300']);
const OZEL_KONTROL_KODLARI = new Set([
  '7225',
  '7257',
  '7302',
  '7322',
  '7324',
  '7325',
  '7347',
  '7348',
  '7368',
]);

function isMezuniyetKodu(kod: string): boolean {
  return /^2\d{3}$/.test(kod);
}

function isTarihOnceVeyaEsit(tarihA: string, tarihB: string): boolean {
  const a = new Date(tarihA).getTime();
  const b = new Date(tarihB).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return false;
  return a <= b;
}

/**
 * Bir kadronun veya ilanın aday profiline uygunluğunu ve puan yakma riskini değerlendirir.
 * Kritik Kural: Planlanan bir nitelik (ör. 6506 B Ehliyet) henüz aktif edilmemişse ve
 * son başvuru tarihi bu belgenin alınacağı tarihten önceyse ASLA "uygun" dönmez.
 */
export function degerlendirNitelikKodlari(
  nitelikKodlari: string[],
  profil: AdayProfili,
  sozluk: NitelikSozlugu,
  sonBasvuruTarihi?: string
): UygunlukSonucu {
  const temizKodlar = Array.from(
    new Set(nitelikKodlari.map((k) => k.trim()).filter(Boolean))
  );

  const aktifSet = new Set<string>([
    profil.mezuniyetKodu,
    ...profil.aktifNitelikKodlari,
    ...profil.planlananNitelikler.filter((p) => p.aktifEdildi).map((p) => p.kod),
  ]);

  const bekleyenPlanMap = new Map<string, PlanlananNitelik>();
  for (const plan of profil.planlananNitelikler) {
    if (!plan.aktifEdildi) {
      bekleyenPlanMap.set(plan.kod, plan);
    }
  }

  const nedenler: string[] = [];
  const uyarilar: string[] = [];
  const eksikKodlar: string[] = [];
  const planlananEksikKodlar: PlanlananNitelik[] = [];
  const kontrolEdilecekKodlar: string[] = [];

  let sertEngel = false;
  let puanYakmaRiski = false;

  // 1. Mezuniyet Kodu Kontrolü (2xxx kodlarından en az biri tutmalı)
  const mezuniyetKodlari = temizKodlar.filter(isMezuniyetKodu);
  if (mezuniyetKodlari.length > 0) {
    const mezuniyetUyuyor = mezuniyetKodlari.some((k) => aktifSet.has(k));
    if (!mezuniyetUyuyor) {
      sertEngel = true;
      puanYakmaRiski = true;
      eksikKodlar.push(...mezuniyetKodlari);
      const aciklamalar = mezuniyetKodlari
        .map((k) => `${k} (${sozluk[k]?.baslik ?? 'Özel Ortaöğretim Alanı'})`)
        .join(', ');
      nedenler.push(
        `Mezuniyet alanınız (${profil.mezuniyetKodu}) bu kadronun istediği alanla uyuşmuyor: ${aciklamalar}.`
      );
    }
  }

  // 2. Cinsiyet, Ehliyet, Sertifika ve Çalışma Koşulu Kontrolü
  for (const kod of temizKodlar) {
    if (isMezuniyetKodu(kod)) continue;

    // Cinsiyet kodları (1101 Erkek, 1103 Kadın)
    if (kod === '1101') {
      if (profil.cinsiyet === 'kadin') {
        sertEngel = true;
        puanYakmaRiski = true;
        eksikKodlar.push(kod);
        nedenler.push('1101 (Erkek aday) şartı nedeniyle başvurulamaz.');
      } else if (profil.cinsiyet === 'belirtilmedi') {
        kontrolEdilecekKodlar.push(kod);
        uyarilar.push('1101 (Sadece Erkek) şartı var — profilinizde cinsiyet seçerek kesinleştirin.');
      }
      continue;
    }

    if (kod === '1103') {
      if (profil.cinsiyet === 'erkek') {
        sertEngel = true;
        puanYakmaRiski = true;
        eksikKodlar.push(kod);
        nedenler.push('1103 (Kadın aday) şartı nedeniyle başvurulamaz.');
      } else if (profil.cinsiyet === 'belirtilmedi') {
        kontrolEdilecekKodlar.push(kod);
        uyarilar.push('1103 (Sadece Kadın) şartı var — profilinizde cinsiyet seçerek kesinleştirin.');
      }
      continue;
    }

    // Çalışma koşulları (adayın tercihine göre uyarır veya onaylı sayar)
    if (CALISMA_KOSULU_KODLARI.has(kod)) {
      if (kod === '6262' && !profil.kabulEdilenCalismaKosullari.temizlikDestek) {
        kontrolEdilecekKodlar.push(kod);
        uyarilar.push('6262: Temizlik/destek hizmetleri görevini kabul şartı içerir.');
      } else if (kod === '7247' && !profil.kabulEdilenCalismaKosullari.tehlikeliIs) {
        kontrolEdilecekKodlar.push(kod);
        uyarilar.push('7247: Tehlikeli/çok tehlikeli işlerde çalışma şartı içerir.');
      } else if (
        (kod === '7248' || kod === '7300') &&
        !profil.kabulEdilenCalismaKosullari.vardiya
      ) {
        kontrolEdilecekKodlar.push(kod);
        uyarilar.push(`${kod}: Vardiyalı / nöbetli çalışma şartı içerir.`);
      }
      continue;
    }

    // Genel kurum özel şartları (7225 güvenlik soruşturması, 7348 destek genel tanımı, 7257/7325 arazi/nakil)
    if (OZEL_KONTROL_KODLARI.has(kod)) {
      if (kod === '7225') {
        continue;
      }
      if (kod === '7348' && profil.kabulEdilenCalismaKosullari.temizlikDestek) {
        continue;
      }
      kontrolEdilecekKodlar.push(kod);
      uyarilar.push(
        `${kod} (${sozluk[kod]?.baslik ?? 'Kurum Özel Koşulu'}): Kılavuzdaki özel şart notunu doğrulayın.`
      );
      continue;
    }

    // Aktif niteliklerde varsa sorun yok
    if (aktifSet.has(kod)) {
      continue;
    }

    // Planlanan (henüz alınmamış) niteliklerde var mı? (Örn: 6506 B Sınıfı Ehliyet!)
    const plan = bekleyenPlanMap.get(kod);
    if (plan) {
      const sonTarihSonraMi =
        sonBasvuruTarihi && isTarihOnceVeyaEsit(plan.tahminiTarih, sonBasvuruTarihi);

      if (sonTarihSonraMi) {
        // İlanın son başvuru tarihi ehliyetin tahmini çıkış tarihinden sonra olsa bile
        // belge henüz fiilen elde edilmediği için kesin "uygun" demeyip uyarıyoruz!
        planlananEksikKodlar.push(plan);
        uyarilar.push(
          `${kod} (${plan.ad}): Belgeniz henüz aktif değil; son başvuru tarihine (${sonBasvuruTarihi}) kadar elinizde olacağından emin olmadan başvurmayın.`
        );
      } else {
        puanYakmaRiski = true;
        planlananEksikKodlar.push(plan);
        nedenler.push(
          `${kod} (${plan.ad}) son başvuru tarihinde elinizde olmayacağı için ŞU AN BAŞVURAMAZSINIZ (Puan yakma riski!). Tahmini hazır olma: ${plan.tahminiTarih}.`
        );
      }
      continue;
    }

    // Diğer tüm eksik belgeler/ehliyetler/sertifikalar (6225, 6510, 6514, 6551 vb.)
    sertEngel = true;
    puanYakmaRiski = true;
    eksikKodlar.push(kod);
    const bilgi = sozluk[kod];
    nedenler.push(
      `${kod} (${bilgi?.baslik ?? 'Özel Belge/Sertifika'}) profilinizde bulunmadığı için başvurulamaz.`
    );
  }

  // Sonuç durumunu belirle
  if (sertEngel) {
    return {
      durum: 'uygun_degil',
      puanYakmaRiski: true,
      nedenler,
      uyarilar,
      eksikKodlar,
      planlananEksikKodlar,
      kontrolEdilecekKodlar,
      uyumSkoru: 10,
    };
  }

  if (planlananEksikKodlar.length > 0) {
    return {
      durum: 'gelecekte_uygun',
      puanYakmaRiski,
      nedenler,
      uyarilar,
      eksikKodlar,
      planlananEksikKodlar,
      kontrolEdilecekKodlar,
      uyumSkoru: 55,
    };
  }

  if (kontrolEdilecekKodlar.length > 0) {
    return {
      durum: 'kosullu_kontrol',
      puanYakmaRiski: false,
      nedenler,
      uyarilar,
      eksikKodlar,
      planlananEksikKodlar,
      kontrolEdilecekKodlar,
      uyumSkoru: 82,
    };
  }

  return {
    durum: 'uygun',
    puanYakmaRiski: false,
    nedenler: ['Tüm mezuniyet ve nitelik şartlarını eksiksiz sağlıyorsunuz.'],
    uyarilar,
    eksikKodlar,
    planlananEksikKodlar,
    kontrolEdilecekKodlar,
    uyumSkoru: 100,
  };
}

export function degerlendirMerkeziKadro(
  kadro: MerkeziKadro,
  profil: AdayProfili,
  sozluk: NitelikSozlugu,
  sonBasvuruTarihi: string
): UygunlukSonucu {
  return degerlendirNitelikKodlari(
    kadro.nitelikKodlari,
    profil,
    sozluk,
    sonBasvuruTarihi
  );
}

export function degerlendirKamuIlani(
  ilan: KamuIlani,
  profil: AdayProfili,
  sozluk: NitelikSozlugu
): UygunlukSonucu {
  // Eğitim düzeyi kontrolü
  if (ilan.egitimDuzeyi !== 'ortaogretim' && ilan.egitimDuzeyi !== 'karma') {
    return {
      durum: 'uygun_degil',
      puanYakmaRiski: true,
      nedenler: [`Bu ilan ${ilan.egitimDuzeyi} düzeyindedir; KPSS Ortaöğretim (P94) ile uyumlu değil.`],
      uyarilar: [],
      eksikKodlar: [],
      planlananEksikKodlar: [],
      kontrolEdilecekKodlar: [],
      uyumSkoru: 0,
    };
  }

  // Taban puan barajı kontrolü
  if (ilan.minPuan !== null && profil.puan < ilan.minPuan) {
    return {
      durum: 'uygun_degil',
      puanYakmaRiski: true,
      nedenler: [
        `İlan minimum ${ilan.minPuan} puan şartı arıyor; sizin puanınız ${profil.puan.toFixed(2)}.`,
      ],
      uyarilar: [],
      eksikKodlar: [],
      planlananEksikKodlar: [],
      kontrolEdilecekKodlar: [],
      uyumSkoru: 5,
    };
  }

  const temelSonuc = degerlendirNitelikKodlari(
    ilan.gerekliKodlar,
    profil,
    sozluk,
    ilan.sonBasvuruTarihi
  );

  // Uyum skorunu ilan özelliklerine göre (mülakatsız, puan marjı, şehir, kontenjan) ince ayarla
  let skor = temelSonuc.uyumSkoru;
  const ekstraNedenler = [...temelSonuc.nedenler];
  const ekstraUyarilar = [...temelSonuc.uyarilar];

  if (temelSonuc.durum === 'uygun' || temelSonuc.durum === 'kosullu_kontrol') {
    if (ilan.minPuan !== null) {
      const marj = profil.puan - ilan.minPuan;
      if (marj >= 15) {
        ekstraNedenler.push(
          `81,90 puanınız ilan barajının (${ilan.minPuan}) +${marj.toFixed(1)} puan üzerinde!`
        );
      }
    }

    if (ilan.mulakatDurumu === 'mulakatsiz') {
      ekstraNedenler.push('Mülakatsız — doğrudan KPSS P94 puan üstünlüğüne göre yerleştirme.');
    } else if (ilan.mulakatDurumu === 'mulakatli') {
      if (profil.mulakatsizOncelik) skor = Math.max(60, skor - 12);
      ekstraUyarilar.push('Sözlü/uygulamalı mülakat içerir.');
    }

    if (profil.tercihEdilenIller.length > 0) {
      const sehirUyuyor =
        ilan.sehirler.some((s) => s.toLowerCase().includes('türkiye')) ||
        ilan.sehirler.some((s) =>
          profil.tercihEdilenIller.some((t) => t.toLowerCase() === s.toLowerCase())
        );
      if (!sehirUyuyor) {
        skor = Math.max(50, skor - 10);
        ekstraUyarilar.push('Tercih ettiğiniz öncelikli şehir listesinin dışında.');
      }
    }
  }

  return {
    ...temelSonuc,
    nedenler: ekstraNedenler,
    uyarilar: ekstraUyarilar,
    uyumSkoru: Math.min(100, Math.max(0, Math.round(skor))),
  };
}
