import { describe, expect, it } from 'vitest';
import {
  extractNitelikKodlari,
  parseOsymTablo1PdfLines,
  parsePastedText,
  parseTabloRows,
} from '../tableParser';

describe('tableParser (ÖSYM Tablo-1 Ayrıştırıcı)', () => {
  it('hücrelerden 4 haneli nitelik kodlarını doğru çıkarır ve yıl sayılarını (2026) eler', () => {
    const kodlar = extractNitelikKodlari(['KPSS-2026/2', '2001', '6506, 7248', '2023']);
    expect(kodlar).toContain('2001');
    expect(kodlar).toContain('6506');
    expect(kodlar).toContain('7248');
    expect(kodlar).toContain('2023');
    expect(kodlar).not.toContain('2026');
  });

  it('standart ÖSYM Tablo-1 başlık satırından kadroları eksiksiz ayrıştırır', () => {
    const rows = [
      ['KPSS-2026/2 ORTAÖĞRETİM TABLO-1'],
      ['Kadro Kodu', 'Kurum Adı', 'Unvan', 'İl', 'Kadro Sayısı', 'Nitelik 1', 'Nitelik 2', 'Nitelik 3'],
      ['390110001', 'TMO GENEL MÜDÜRLÜĞÜ', 'DESTEK PERSONELİ', 'KARS', '5', '2001', '6262', '7248'],
      ['390110088', 'EÜAŞ GENEL MÜDÜRLÜĞÜ', 'ŞOFÖR', 'ELAZIĞ', '4', '2001', '6506', ''],
    ];

    const res = parseTabloRows(rows);
    expect(res.kadrolar).toHaveLength(2);
    expect(res.kadrolar[0].kadroKodu).toBe('390110001');
    expect(res.kadrolar[0].kontenjan).toBe(5);
    expect(res.kadrolar[0].nitelikKodlari).toEqual(['2001', '6262', '7248']);
    expect(res.kadrolar[1].nitelikKodlari).toEqual(['2001', '6506']);
  });

  it('kopyala-yapıştır (tab ile ayrılmış) metni ayrıştırabilir', () => {
    const text = [
      'Kadro Kodu\tKurum\tUnvan\tİl\tAdet\tNitelikler',
      '390110042\tMEB\tHİZMETLİ\tŞIRNAK\t8\t2001 6262',
    ].join('\n');

    const res = parsePastedText(text);
    expect(res.kadrolar).toHaveLength(1);
    expect(res.kadrolar[0].il).toBe('ŞIRNAK');
    expect(res.kadrolar[0].nitelikKodlari).toEqual(['2001', '6262']);
  });

  it('ÖSYM Tablo-1 PDF metin satırlarını (çok satırlı sarmalar dahil) doğru ayrıştırır', () => {
    const pdfLines = [
      'KPSS-2026/2 TABLO-1 ORTAÖĞRETİM',
      '390110001 DEVLET HAVA MEYDANLARI İŞLETMESİ GENEL MÜDÜRLÜĞÜ',
      'DESTEK PERSONELİ AĞRI TAŞRA 4 2001 7225 7248',
      '390110088 EÜAŞ GENEL MÜDÜRLÜĞÜ ŞOFÖR ELAZIĞ TAŞRA 3 2001 6506',
      'Sayfa 1',
      '390110140 ETİ MADEN İŞLETMELERİ TEKNİSYEN BALIKESİR TAŞRA 2 2023 7247',
    ];

    const res = parseOsymTablo1PdfLines(pdfLines);
    expect(res.kadrolar).toHaveLength(3);
    expect(res.kadrolar[0].kadroKodu).toBe('390110001');
    expect(res.kadrolar[0].il).toBe('AĞRI');
    expect(res.kadrolar[0].teskilat).toBe('TAŞRA');
    expect(res.kadrolar[0].kontenjan).toBe(4);
    expect(res.kadrolar[0].nitelikKodlari).toEqual(['2001', '7225', '7248']);
    expect(res.kadrolar[1].unvan).toBe('ŞOFÖR');
    expect(res.kadrolar[1].nitelikKodlari).toEqual(['2001', '6506']);
    expect(res.kadrolar[2].nitelikKodlari).toEqual(['2023', '7247']);
  });
});
