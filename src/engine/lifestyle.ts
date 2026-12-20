import type { GecimHesabi, IlYasamBilgisi, MeslekBilgisi } from '../types/kpss';

export function normalizeIlAdi(name: string): string {
  return name
    .trim()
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

export function findIlYasam(
  ilAdi: string | undefined | null,
  iller: IlYasamBilgisi[]
): IlYasamBilgisi | null {
  if (!ilAdi || !iller.length) return null;
  const target = normalizeIlAdi(ilAdi);
  if (!target || target === 'turkiyegeneli' || target === 'belirtilmemis') return null;
  return iller.find((item) => normalizeIlAdi(item.il) === target) ?? null;
}

export function isOncelikliIl(
  sehirler: string[],
  tercihEdilenIller: string[]
): boolean {
  if (!tercihEdilenIller.length || !sehirler.length) return false;
  const prefSet = new Set(tercihEdilenIller.map(normalizeIlAdi).filter(Boolean));
  if (prefSet.size === 0) return false;
  return sehirler.some((s) => prefSet.has(normalizeIlAdi(s)));
}

const KIT_KURUM_RE =
  /dhm[iİı]|te[iİı]aş|eüaş|tmo|tcdd|çaykur|eti\s*maden|botaş|tpao|türkiye\s*petrolleri|türkiye\s*elektrik|toprak\s*mahsulleri|devlet\s*hava\s*meydanları|çay\s*işletmeleri|devlet\s*demiryolları|399|k[iİı]t/i;

export function matchMeslek(
  unvan: string,
  kadroTipi: string | undefined,
  kurum: string | undefined,
  meslekler: MeslekBilgisi[]
): MeslekBilgisi | null {
  if (!meslekler.length) return null;
  const byId = new Map(meslekler.map((m) => [m.id, m]));
  const combined = `${unvan} ${kadroTipi ?? ''} ${kurum ?? ''}`.toLocaleLowerCase('tr-TR');
  const unvanLow = unvan.toLocaleLowerCase('tr-TR');

  if (/şoför|sofor|sürücü/.test(unvanLow)) {
    return byId.get('sofor-kamu') ?? null;
  }
  if (/koruma ve güvenlik|güvenlik görevlisi/.test(unvanLow)) {
    return byId.get('koruma-guvenlik') ?? null;
  }
  if (/zabıta|itfaiye/.test(unvanLow) || /belediye/.test(combined) && /zabıta|itfaiye/.test(combined)) {
    return byId.get('zabita-belediye') ?? null;
  }
  if (/teknisyen/.test(unvanLow)) {
    return byId.get('teknisyen-meslek') ?? null;
  }
  if (KIT_KURUM_RE.test(combined)) {
    return byId.get('kit-destek-399') ?? null;
  }
  if (/vhki|veri hazırlama|büro personeli|düz memur/.test(unvanLow) || /\bmemur\b/.test(unvanLow)) {
    return byId.get('memur-vhki') ?? null;
  }
  if (/destek personeli|4\/b|sözleşmeli/.test(combined)) {
    return byId.get('destek-personeli-4b') ?? null;
  }
  if (/hizmetli|kaloriferci|aşçı|dağıtıcı|bekçi|bahçıvan/.test(unvanLow)) {
    return byId.get('hizmetli-4a') ?? null;
  }

  return byId.get('destek-personeli-4b') ?? meslekler[0] ?? null;
}

export function hesaplaGecimAnalizi(
  meslek: MeslekBilgisi,
  il: IlYasamBilgisi,
  kiraTipi: '1+1' | '2+1' = '1+1',
  ekGider = 0
): GecimHesabi {
  const tahminiMaas = meslek.ortalamaNetMaas;
  const tahminiKira =
    kiraTipi === '1+1'
      ? Math.round((il.kira1Arti1Min + il.kira1Arti1Max) / 2)
      : il.kiraOrtalama2Arti1;
  const temelYasamGideri = il.temelYasamGideri;
  const guvenliEk = Math.max(0, Number.isFinite(ekGider) ? ekGider : 0);
  const toplamGider = tahminiKira + temelYasamGideri + guvenliEk;
  const netKalan = tahminiMaas - toplamGider;
  const kiraOraniYuzde = Math.round((tahminiKira / Math.max(1, tahminiMaas)) * 100);

  let gecimDurumu: GecimHesabi['gecimDurumu'] = 'dengeli';
  if (netKalan >= 25000) gecimDurumu = 'rahat_birikim';
  else if (netKalan < 16000) gecimDurumu = 'sikisik';

  return {
    tahminiMaas,
    tahminiKira,
    temelYasamGideri,
    ekGider: guvenliEk,
    toplamGider,
    netKalan,
    kiraOraniYuzde,
    gecimDurumu,
  };
}

export function formatTL(amount: number): string {
  return `${Math.round(amount).toLocaleString('tr-TR')} TL`;
}
