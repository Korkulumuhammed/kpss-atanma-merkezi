import { describe, expect, it } from 'vitest';
import { analyzePublicAnnouncementPdf } from '../analyzer';

describe('scraper analyzer', () => {
  it('üniversite adından şehir eşleştirir, kadro dağılımı ve belgeleri çıkarır', () => {
    const samplePdf =
      'Ege Üniversitesi Rektörlüğünden 2026 yılı 4/B sözleşmeli personel alımı. 25 Destek Personeli ve 10 Büro Personeli alınacaktır. Adayların 2026 KPSS P94 puan türünden en az 60 puan almış olması gerekmektedir. Başvurular e-Devlet üzerinden Kariyer Kapısı platformundan alınacaktır. 35 yaşını doldurmamış olmak şartı aranır. Mezuniyet belgesi, adli sicil kaydı ve sürücü belgesi istenmektedir.';

    const res = analyzePublicAnnouncementPdf(
      'EGE ÜNİVERSİTESİ 35 SÖZLEŞMELİ PERSONEL ALACAK',
      'EGE ÜNİVERSİTESİ',
      samplePdf,
      '2026-12-17',
      '2026-12-31'
    );

    expect(res.cikarilanSehirler).toContain('İzmir');
    expect(res.detayAnaliz.kadroDagilimi.length).toBeGreaterThanOrEqual(1);
    expect(res.detayAnaliz.basvuruSekli).toContain('Kariyer Kapısı');
    expect(res.detayAnaliz.yasSarti).toContain('35 yaş');
    expect(res.detayAnaliz.gerekliBelgeler).toContain('Adli Sicil Kaydı (e-Devlet)');
    expect(res.detayAnaliz.gerekliBelgeler).toContain('Sürücü Belgesi (Ehliyet)');
    // Temiz özet yarım kelimeyle başlamamalı
    expect(/^[A-ZÇĞİÖŞÜ0-9]/.test(res.temizOzet)).toBe(true);
  });
});
