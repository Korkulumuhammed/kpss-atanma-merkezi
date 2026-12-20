import type {
  AdayProfili,
  AtanmaOlasiligi,
  MerkeziKadro,
  StratejiAnalizi,
  UygunlukSonucu,
} from '../types/kpss';

const BUYUKSEHIR_YOGUN_ILLER = new Set([
  'ANKARA',
  'İSTANBUL',
  'ISTANBUL',
  'İZMİR',
  'IZMIR',
  'ANTALYA',
  'BURSA',
  'ESKİŞEHİR',
  'ESKISEHIR',
  'MUĞLA',
  'MUGLA',
]);

/**
 * 81,90 KPSSP94 puanı gibi gerçekçi senaryolarda kadroların kazanılabilirlik ve tercih
 * stratejisi puanını hesaplar.
 */
export function hesaplaMerkeziStrateji(
  kadro: MerkeziKadro,
  profil: AdayProfili,
  uygunluk: UygunlukSonucu
): StratejiAnalizi {
  if (uygunluk.durum === 'uygun_degil') {
    return {
      olasilik: 'dusuk',
      stratejiPuani: 0,
      puanFarki: kadro.gecmisTabanPuan != null ? profil.puan - kadro.gecmisTabanPuan : null,
      etiket: 'Başvurulamaz',
      tavsiye: 'Şartları sağlamadığınız için tercih listenize kesinlikle eklemeyin.',
    };
  }

  if (uygunluk.durum === 'gelecekte_uygun') {
    return {
      olasilik: 'dusuk',
      stratejiPuani: 20,
      puanFarki: kadro.gecmisTabanPuan != null ? profil.puan - kadro.gecmisTabanPuan : null,
      etiket: 'Şubat Sonrası Fırsat',
      tavsiye:
        'B ehliyet (6506) şu an elinizde olmadığı için bu atamada yazmayın; ehliyet çıkınca bir sonraki alımda hedef kadronuz olacak.',
    };
  }

  let skor = 50;
  let puanFarki: number | null = null;

  // 1. Geçmiş taban puan kıyası (varsa en güçlü sinyal)
  if (typeof kadro.gecmisTabanPuan === 'number') {
    puanFarki = Number((profil.puan - kadro.gecmisTabanPuan).toFixed(2));
    if (puanFarki >= 1.0) skor += 32;
    else if (puanFarki >= 0) skor += 22;
    else if (puanFarki >= -1.2) skor += 8;
    else if (puanFarki >= -3.0) skor -= 12;
    else skor -= 28;
  }

  // 2. Kontenjan etkisi (yüksek kontenjan taban puanı aşağı çeker)
  if (kadro.kontenjan >= 5) skor += 14;
  else if (kadro.kontenjan >= 3) skor += 8;
  else if (kadro.kontenjan === 1) skor -= 6;

  // 3. Özel çalışma koşulları (temizlik, vardiya, tehlikeli iş başvuru yoğunluğunu azaltır)
  const rekabetAzalticiKodSayisi = kadro.nitelikKodlari.filter((k) =>
    ['6262', '7247', '7248', '7300'].includes(k)
  ).length;
  skor += Math.min(14, rekabetAzalticiKodSayisi * 7);

  // 4. İl rekabet yoğunluğu
  const ilBuyuk = kadro.il.toLocaleUpperCase('tr-TR');
  if (BUYUKSEHIR_YOGUN_ILLER.has(ilBuyuk)) {
    skor -= 10;
  } else {
    skor += 6;
  }

  // 5. Düz memurluk / VHKİ vs Destek / Hizmetli farkı
  const unvanUpper = kadro.unvan.toLocaleUpperCase('tr-TR');
  if (unvanUpper.includes('MEMUR') && !unvanUpper.includes('DESTEK')) {
    skor -= 12;
  }

  const finalSkor = Math.min(99, Math.max(5, Math.round(skor)));

  let olasilik: AtanmaOlasiligi = 'orta';
  let etiket = 'Orta / Dengeli Tercih';
  let tavsiye = 'Tercih listenizin orta sıralarında (6-20. sıra) değerlendirilebilir.';

  if (finalSkor >= 72) {
    olasilik = 'yuksek';
    etiket = 'Güçlü / Gerçekçi Hedef';
    tavsiye =
      'Kontenjan, bölge ve koşul dengesi 81,90 P94 için güçlü şans sunuyor. Listenin güvenli sıralarında (10-30. sıra) mutlaka yer verin.';
  } else if (finalSkor < 42) {
    olasilik = 'dusuk';
    etiket = 'Yüksek Rekabet (Sürpriz)';
    tavsiye =
      'Geçmiş taban veya şehir rekabeti yüksek. Sadece ilk 1-5 "hayal tercihi" olarak yazıp listenin kalanını gerçekçi kadrolara ayırın.';
  }

  return {
    olasilik,
    stratejiPuani: finalSkor,
    puanFarki,
    etiket,
    tavsiye,
  };
}
