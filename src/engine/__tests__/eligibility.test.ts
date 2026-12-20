import { describe, expect, it } from 'vitest';
import {
  degerlendirKamuIlani,
  degerlendirNitelikKodlari,
  type NitelikSozlugu,
} from '../eligibility';
import { hesaplaMerkeziStrateji } from '../scoring';
import type { AdayProfili, KamuIlani, MerkeziKadro } from '../../types/kpss';

const sozluk: NitelikSozlugu = {
  '2001': { kod: '2001', kategori: 'mezuniyet', baslik: 'Genel Lise', aciklama: '' },
  '2023': { kod: '2023', kategori: 'mezuniyet', baslik: 'Elektrik-Elektronik', aciklama: '' },
  '1101': { kod: '1101', kategori: 'cinsiyet', baslik: 'Erkek', aciklama: '' },
  '1103': { kod: '1103', kategori: 'cinsiyet', baslik: 'Kadın', aciklama: '' },
  '6225': { kod: '6225', kategori: 'sertifika', baslik: 'Bilgisayar İşletmeni', aciklama: '' },
  '6262': { kod: '6262', kategori: 'calisma_kosulu', baslik: 'Temizlik', aciklama: '' },
  '6506': { kod: '6506', kategori: 'ehliyet', baslik: 'B Sınıfı Ehliyet', aciklama: '' },
  '7248': { kod: '7248', kategori: 'calisma_kosulu', baslik: 'Vardiya', aciklama: '' },
};

const baseProfil: AdayProfili = {
  adSoyad: 'Aday',
  puanTuru: 'KPSSP94',
  puan: 81.9,
  mezuniyetKodu: '2001',
  cinsiyet: 'belirtilmedi',
  dogumYili: 2000,
  aktifNitelikKodlari: ['2001'],
  planlananNitelikler: [
    {
      kod: '6506',
      ad: 'B Sınıfı Sürücü Belgesi',
      tahminiTarih: '2027-02-01',
      aktifEdildi: false,
    },
  ],
  kabulEdilenCalismaKosullari: {
    vardiya: true,
    temizlikDestek: true,
    tehlikeliIs: false,
  },
  tercihEdilenIller: [],
  oncelikliIlSabitle: true,
  kiraTipiTercihi: '1+1',
  ekAylikGider: 0,
  mulakatsizOncelik: true,
  bildirimEmail: '',
};

describe('degerlendirNitelikKodlari (Puan Yakma Koruması)', () => {
  it('2001 düz kadro için kesin uygun döner', () => {
    const res = degerlendirNitelikKodlari(['2001'], baseProfil, sozluk, '2026-12-24');
    expect(res.durum).toBe('uygun');
    expect(res.puanYakmaRiski).toBe(false);
    expect(res.uyumSkoru).toBe(100);
  });

  it('2001 + 6506 (B Ehliyet) henüz aktif değilken KPSS-2026/2 için ASLA uygun dönmez', () => {
    const res = degerlendirNitelikKodlari(['2001', '6506'], baseProfil, sozluk, '2026-12-24');
    expect(res.durum).toBe('gelecekte_uygun');
    expect(res.puanYakmaRiski).toBe(true);
    expect(res.planlananEksikKodlar[0].kod).toBe('6506');
  });

  it('B Ehliyet Şubat 2027 sonrası aktif edildiğinde 2001 + 6506 kesin uygun olur', () => {
    const ehliyetliProfil: AdayProfili = {
      ...baseProfil,
      planlananNitelikler: [
        { ...baseProfil.planlananNitelikler[0], aktifEdildi: true },
      ],
    };
    const res = degerlendirNitelikKodlari(['2001', '6506'], ehliyetliProfil, sozluk, '2027-03-01');
    expect(res.durum).toBe('uygun');
    expect(res.puanYakmaRiski).toBe(false);
  });

  it('Meslek lisesi özel kodu (2023) açık lise (2001) için uygun_degil döner', () => {
    const res = degerlendirNitelikKodlari(['2023'], baseProfil, sozluk, '2026-12-24');
    expect(res.durum).toBe('uygun_degil');
    expect(res.puanYakmaRiski).toBe(true);
  });

  it('6225 bilgisayar sertifikası yoksa uygun_degil döner', () => {
    const res = degerlendirNitelikKodlari(['2001', '6225'], baseProfil, sozluk, '2026-12-24');
    expect(res.durum).toBe('uygun_degil');
    expect(res.eksikKodlar).toContain('6225');
  });

  it('Cinsiyet çakışması varsa (1101 vs kadın) uygun_degil, belirsizse kosullu_kontrol döner', () => {
    const belirsiz = degerlendirNitelikKodlari(['2001', '1101'], baseProfil, sozluk, '2026-12-24');
    expect(belirsiz.durum).toBe('kosullu_kontrol');

    const kadinProfil: AdayProfili = { ...baseProfil, cinsiyet: 'kadin' };
    const red = degerlendirNitelikKodlari(['2001', '1101'], kadinProfil, sozluk, '2026-12-24');
    expect(red.durum).toBe('uygun_degil');
  });

  it('Kabul edilmeyen çalışma koşulu (7247) için kosullu_kontrol döner', () => {
    const res = degerlendirNitelikKodlari(['2001', '7247'], baseProfil, sozluk, '2026-12-24');
    expect(res.durum).toBe('kosullu_kontrol');
    expect(res.kontrolEdilecekKodlar).toContain('7247');
  });

  it('Resmi KPSS-2026/2 Destek Personeli (2001+6262+7348) temizlik kabulü açıkken uygun döner', () => {
    const res = degerlendirNitelikKodlari(['2001', '6262', '7348'], baseProfil, sozluk, '2026-12-24');
    expect(res.durum).toBe('uygun');
    expect(res.puanYakmaRiski).toBe(false);
  });

  it('Kalorifer sertifikası (6251) ve D ehliyet (6514) profilde yokken uygun_degil döner', () => {
    expect(degerlendirNitelikKodlari(['2001', '6251'], baseProfil, sozluk, '2026-12-24').durum).toBe('uygun_degil');
    expect(degerlendirNitelikKodlari(['2001', '6514'], baseProfil, sozluk, '2026-12-24').durum).toBe('uygun_degil');
  });
});

describe('degerlendirKamuIlani & hesaplaMerkeziStrateji', () => {
  it('81.90 P94 için 60 barajlı mülakatsız 4/B ilanına yüksek skor verir', () => {
    const ilan: KamuIlani = {
      id: 'test-1',
      baslik: '4/B Destek Personeli',
      kurum: 'Üniversite',
      kaynak: 'kariyerkapisi',
      kaynakAdi: 'Kariyer Kapısı',
      basvuruUrl: 'https://isealimkariyerkapisi.cbiko.gov.tr',
      ilanUrl: 'https://isealimkariyerkapisi.cbiko.gov.tr',
      yayinTarihi: '2026-12-18',
      sonBasvuruTarihi: '2027-01-05',
      sehirler: ['Ankara'],
      egitimDuzeyi: 'ortaogretim',
      puanTuru: 'KPSSP94',
      minPuan: 60,
      mulakatDurumu: 'mulakatsiz',
      kontenjan: 20,
      istihdamTipi: '4/B Sözleşmeli',
      gerekliKodlar: ['2001', '6262'],
      ozet: 'Test',
    };
    const res = degerlendirKamuIlani(ilan, baseProfil, sozluk);
    expect(res.durum).toBe('uygun');
    expect(res.uyumSkoru).toBe(100);
  });

  it('81.90 puanı geçmiş tabanın üstünde olan yüksek kontenjanlı taşra kadrosuna yüksek olasılık verir', () => {
    const kadro: MerkeziKadro = {
      kadroKodu: '390110042',
      kurum: 'MEB',
      unvan: 'HİZMETLİ',
      il: 'ŞIRNAK',
      kontenjan: 8,
      nitelikKodlari: ['2001', '6262'],
      gecmisTabanPuan: 80.4,
    };
    const uyg = degerlendirNitelikKodlari(kadro.nitelikKodlari, baseProfil, sozluk, '2026-12-24');
    const strateji = hesaplaMerkeziStrateji(kadro, baseProfil, uyg);
    expect(strateji.olasilik).toBe('yuksek');
    expect(strateji.puanFarki).toBe(1.5);
  });
});
