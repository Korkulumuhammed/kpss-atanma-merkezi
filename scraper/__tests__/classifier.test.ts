import { describe, expect, it } from 'vitest';
import { classifyRawIlan } from '../classifier';

describe('scraper classifier', () => {
  it('4/B mülakatsız ortaöğretim P94 destek personeli ilanını doğru sınıflandırır', () => {
    const res = classifyRawIlan({
      id: 'kk-test-1',
      baslik: '25 Sözleşmeli Destek Personeli (Temizlik) Alım İlanı',
      kurum: 'Ankara Üniversitesi Rektörlüğü',
      kaynak: 'kariyerkapisi',
      kaynakAdi: 'Kariyer Kapısı',
      ilanUrl: 'https://isealimkariyerkapisi.cbiko.gov.tr/test',
      metin:
        'Ortaöğretim (lise) mezunu, 2026 KPSS P94 en az 60 puan almış adaylar arasından yazılı ve sözlü sınav yapılmaksızın doğrudan KPSS puan üstünlüğüne göre 4/B sözleşmeli 25 destek personeli alınacaktır.',
    });

    expect(res.egitimDuzeyi).toBe('ortaogretim');
    expect(res.puanTuru).toBe('KPSSP94');
    expect(res.minPuan).toBe(60);
    expect(res.mulakatDurumu).toBe('mulakatsiz');
    expect(res.kontenjan).toBe(25);
    expect(res.sehirler).toContain('Ankara');
    expect(res.gerekliKodlar).toContain('2001');
    expect(res.gerekliKodlar).toContain('6262');
  });

  it('B sınıfı ehliyet isteyen şoför ilanına 6506 kodunu otomatik ekler', () => {
    const res = classifyRawIlan({
      id: 'sbb-test-2',
      baslik: '10 Şoför Alımı (Ortaöğretim P94)',
      kurum: 'Konya Büyükşehir Belediyesi',
      kaynak: 'kamuilan',
      kaynakAdi: 'Kamu İlan (SBB)',
      ilanUrl: 'https://kamuilan.sbb.gov.tr/test',
      metin: 'Lise mezunu, B sınıfı sürücü belgesi sahibi, KPSS P94 en az 65 puan şartı ile mülakatlı şoför alınacaktır.',
    });

    expect(res.gerekliKodlar).toContain('6506');
    expect(res.mulakatDurumu).toBe('mulakatli');
    expect(res.minPuan).toBe(65);
    expect(res.sehirler).toContain('Konya');
  });
});
