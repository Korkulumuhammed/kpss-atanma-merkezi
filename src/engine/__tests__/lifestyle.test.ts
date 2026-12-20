import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { IlYasamBilgisi, MeslekBilgisi } from '../../types/kpss';
import {
  findIlYasam,
  hesaplaGecimAnalizi,
  isOncelikliIl,
  matchMeslek,
} from '../lifestyle';

const dataDir = path.resolve(process.cwd(), 'public', 'data');
const iller = JSON.parse(fs.readFileSync(path.join(dataDir, 'iller-yasam.json'), 'utf-8')) as IlYasamBilgisi[];
const meslekler = JSON.parse(fs.readFileSync(path.join(dataDir, 'meslekler.json'), 'utf-8')) as MeslekBilgisi[];

describe('2026 Meslek ve 81 İl Veri Bütünlüğü', () => {
  it('iller-yasam.json tam 81 benzersiz plaka ve il içerir', () => {
    expect(iller).toHaveLength(81);
    const plakalar = new Set(iller.map((i) => i.plaka));
    const isimler = new Set(iller.map((i) => i.il));
    expect(plakalar.size).toBe(81);
    expect(isimler.size).toBe(81);
    expect(findIlYasam('İSTANBUL', iller)?.plaka).toBe('34');
    expect(findIlYasam('istanbul', iller)?.plaka).toBe('34');
    expect(findIlYasam('ŞIRNAK', iller)?.plaka).toBe('73');
  });

  it('meslekler.json 8 temel P94 mesleğini eksiksiz içerir', () => {
    expect(meslekler).toHaveLength(8);
    for (const m of meslekler) {
      expect(m.netMaasMin).toBeGreaterThan(50000);
      expect(m.netMaasMax).toBeGreaterThanOrEqual(m.netMaasMin);
      expect(m.gunlukGorevler.length).toBeGreaterThan(0);
    }
  });
});

describe('matchMeslek & hesaplaGecimAnalizi & isOncelikliIl', () => {
  it('kurum ve unvana göre KİT, 4/B, 4/A ve Şoför mesleklerini doğru eşleştirir', () => {
    expect(matchMeslek('DESTEK PERSONELİ', 'KİT (399 Sözleşmeli)', 'TMO', meslekler)?.id).toBe('kit-destek-399');
    expect(matchMeslek('ŞOFÖR', 'KİT (399 Sözleşmeli)', 'EÜAŞ', meslekler)?.id).toBe('sofor-kamu');
    expect(matchMeslek('HİZMETLİ', '657 4/A Kadrolu', 'MEB', meslekler)?.id).toBe('hizmetli-4a');
    expect(matchMeslek('DESTEK PERSONELİ', '657 4/B Sözleşmeli', 'GSB', meslekler)?.id).toBe('destek-personeli-4b');
    expect(matchMeslek('MEMUR', '657 4/A Kadrolu', 'Adalet Bakanlığı', meslekler)?.id).toBe('memur-vhki');
  });

  it('İstanbul vs Kars geçim analizinde Kars daha yüksek net birikim verir', () => {
    const kit = matchMeslek('DESTEK PERSONELİ', '399', 'TMO', meslekler)!;
    const ist = findIlYasam('İstanbul', iller)!;
    const kars = findIlYasam('Kars', iller)!;

    const gIst = hesaplaGecimAnalizi(kit, ist, '1+1', 0);
    const gKars = hesaplaGecimAnalizi(kit, kars, '1+1', 0);

    expect(gKars.netKalan).toBeGreaterThan(gIst.netKalan + 25000);
    expect(gKars.gecimDurumu).toBe('rahat_birikim');
    expect(gIst.gecimDurumu).toBe('sikisik');
  });

  it('isOncelikliIl Türkçe büyük/küçük harf duyarsız çalışır', () => {
    expect(isOncelikliIl(['İzmir', 'Aydın'], ['izmir'])).toBe(true);
    expect(isOncelikliIl(['Şırnak'], ['sirnak'])).toBe(true);
    expect(isOncelikliIl(['ŞIRNAK'], ['şırnak'])).toBe(true);
    expect(isOncelikliIl(['Şırnak'], ['Ankara'])).toBe(false);
    expect(isOncelikliIl(['Ankara'], [])).toBe(false);
  });
});
