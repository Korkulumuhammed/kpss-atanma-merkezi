import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Building2,
  Check,
  Home,
  MapPin,
  Search,
  Star,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { AdayProfili, IlYasamBilgisi, MeslekBilgisi } from '../types/kpss';
import {
  formatTL,
  hesaplaGecimAnalizi,
  normalizeIlAdi,
} from '../engine/lifestyle';

interface MeslekIlRehberiModuleProps {
  meslekler: MeslekBilgisi[];
  iller: IlYasamBilgisi[];
  profil: AdayProfili;
  onUpdateProfil: (patch: Partial<AdayProfili>) => void;
}

type RehberSubTab = 'meslekler' | 'iller';
type IlSort = 'birikim' | 'kira' | 'kalite' | 'plaka';

const MALIYET_BADGE: Record<IlYasamBilgisi['yasamMaliyetiSeviyesi'], { label: string; cls: string }> = {
  dusuk: { label: 'Ekonomik', cls: 'bg-emerald-500/15 text-emerald-300' },
  orta: { label: 'Orta', cls: 'bg-sky-500/15 text-sky-300' },
  yuksek: { label: 'Yüksek', cls: 'bg-amber-500/15 text-amber-300' },
  cok_yuksek: { label: 'Çok Yüksek', cls: 'bg-rose-500/15 text-rose-300' },
};

const GECIM_BADGE = {
  rahat_birikim: { label: 'Rahat Birikim', cls: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30' },
  dengeli: { label: 'Dengeli Geçim', cls: 'text-sky-300 bg-sky-500/15 border-sky-500/30' },
  sikisik: { label: 'Sıkışık Bütçe', cls: 'text-rose-300 bg-rose-500/15 border-rose-500/30' },
};

export function MeslekIlRehberiModule({
  meslekler,
  iller,
  profil,
  onUpdateProfil,
}: MeslekIlRehberiModuleProps) {
  const [subTab, setSubTab] = useState<RehberSubTab>('meslekler');
  const [seciliMeslekId, setSeciliMeslekId] = useState<string>('destek-personeli-4b');
  const [il1Plaka, setIl1Plaka] = useState<string>('06'); // Ankara
  const [il2Plaka, setIl2Plaka] = useState<string>('36'); // Kars

  // 81 İl tablo filtreleri
  const [ilAra, setIlAra] = useState('');
  const [bolgeFiltre, setBolgeFiltre] = useState('Tümü');
  const [maliyetFiltre, setMaliyetFiltre] = useState('Tümü');
  const [ilSort, setIlSort] = useState<IlSort>('birikim');

  const seciliMeslek = useMemo(
    () => meslekler.find((m) => m.id === seciliMeslekId) ?? meslekler[0] ?? null,
    [meslekler, seciliMeslekId]
  );

  const il1 = useMemo(() => iller.find((i) => i.plaka === il1Plaka) ?? iller[0] ?? null, [iller, il1Plaka]);
  const il2 = useMemo(() => iller.find((i) => i.plaka === il2Plaka) ?? iller[1] ?? null, [iller, il2Plaka]);

  const bolgeler = useMemo(
    () => ['Tümü', ...Array.from(new Set(iller.map((i) => i.bolge)))],
    [iller]
  );

  const prefNormSet = useMemo(
    () => new Set(profil.tercihEdilenIller.map(normalizeIlAdi)),
    [profil.tercihEdilenIller]
  );

  const toggleIlOncelik = (ilAdi: string) => {
    const norm = normalizeIlAdi(ilAdi);
    if (prefNormSet.has(norm)) {
      onUpdateProfil({
        tercihEdilenIller: profil.tercihEdilenIller.filter((x) => normalizeIlAdi(x) !== norm),
      });
    } else {
      onUpdateProfil({
        tercihEdilenIller: [...profil.tercihEdilenIller, ilAdi],
      });
    }
  };

  const hesap1 = useMemo(
    () =>
      seciliMeslek && il1
        ? hesaplaGecimAnalizi(seciliMeslek, il1, profil.kiraTipiTercihi, profil.ekAylikGider)
        : null,
    [seciliMeslek, il1, profil.kiraTipiTercihi, profil.ekAylikGider]
  );

  const hesap2 = useMemo(
    () =>
      seciliMeslek && il2
        ? hesaplaGecimAnalizi(seciliMeslek, il2, profil.kiraTipiTercihi, profil.ekAylikGider)
        : null,
    [seciliMeslek, il2, profil.kiraTipiTercihi, profil.ekAylikGider]
  );

  const filteredIller = useMemo(() => {
    if (!seciliMeslek) return [];
    const q = normalizeIlAdi(ilAra);
    return iller
      .filter((il) => {
        if (bolgeFiltre !== 'Tümü' && il.bolge !== bolgeFiltre) return false;
        if (maliyetFiltre !== 'Tümü' && il.yasamMaliyetiSeviyesi !== maliyetFiltre) return false;
        if (q && !normalizeIlAdi(il.il).includes(q) && !il.plaka.includes(q)) return false;
        return true;
      })
      .map((il) => ({
        il,
        gecim: hesaplaGecimAnalizi(seciliMeslek, il, profil.kiraTipiTercihi, profil.ekAylikGider),
        oncelikli: prefNormSet.has(normalizeIlAdi(il.il)),
      }))
      .sort((a, b) => {
        if (ilSort === 'kira') return a.gecim.tahminiKira - b.gecim.tahminiKira;
        if (ilSort === 'kalite') return b.il.yasamKalitesiPuani - a.il.yasamKalitesiPuani;
        if (ilSort === 'plaka') return a.il.plaka.localeCompare(b.il.plaka);
        return b.gecim.netKalan - a.gecim.netKalan;
      });
  }, [iller, seciliMeslek, ilAra, bolgeFiltre, maliyetFiltre, ilSort, profil.kiraTipiTercihi, profil.ekAylikGider, prefNormSet]);

  return (
    <div className="space-y-6">
      {/* Başlık */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white">
            Meslek & 81 İl Yaşam, Kira ve Maaş Rehberi (2026)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            2026 Temmuz–Aralık (%13,52 zamlı) yaklaşık net memur maaşları ve Endeksa/Emlakjet
            referanslı 81 il kira bantlarıyla gerçekçi geçim & birikim hesabı.
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-1 self-start">
          <button
            onClick={() => setSubTab('meslekler')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              subTab === 'meslekler' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            Meslekler ({meslekler.length})
          </button>
          <button
            onClick={() => setSubTab('iller')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              subTab === 'iller' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <MapPin className="w-4 h-4" />
            81 İl & Kiralar
          </button>
        </div>
      </div>

      {/* İnteraktif Maaş vs. Kira Kıyaslayıcı */}
      {seciliMeslek && il1 && il2 && hesap1 && hesap2 && (
        <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border border-emerald-500/25 p-5 space-y-4">
          <div className="flex items-center gap-2 font-bold text-sm text-emerald-300">
            <ArrowLeftRight className="w-4 h-4" />
            Canlı Geçim & İki İl Kıyaslama Aracı
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Meslek / Unvan</label>
              <select
                value={seciliMeslekId}
                onChange={(e) => setSeciliMeslekId(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
              >
                {meslekler.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.ad}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">1. İl</label>
              <select
                value={il1Plaka}
                onChange={(e) => setIl1Plaka(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
              >
                {iller.map((i) => (
                  <option key={i.plaka} value={i.plaka}>
                    {i.plaka} — {i.il}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">2. İl (Kıyasla)</label>
              <select
                value={il2Plaka}
                onChange={(e) => setIl2Plaka(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
              >
                {iller.map((i) => (
                  <option key={i.plaka} value={i.plaka}>
                    {i.plaka} — {i.il}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Ev Tipi</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['1+1', '2+1'] as const).map((tip) => (
                  <button
                    key={tip}
                    type="button"
                    onClick={() => onUpdateProfil({ kiraTipiTercihi: tip })}
                    className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      profil.kiraTipiTercihi === tip
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-950 text-slate-300 border-slate-700'
                    }`}
                  >
                    {tip}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { il: il1, hesap: hesap1 },
              { il: il2, hesap: hesap2 },
            ].map(({ il, hesap }) => {
              const gBadge = GECIM_BADGE[hesap.gecimDurumu];
              return (
                <div
                  key={il.plaka}
                  className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-base text-white">
                        {il.il}{' '}
                        <span className="text-xs font-normal text-slate-400">({il.bolge})</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Yaşam Kalitesi: <strong className="text-slate-200">{il.yasamKalitesiPuani}/100</strong> •{' '}
                        {il.iklim}
                      </div>
                    </div>
                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${gBadge.cls}`}>
                      {gBadge.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="rounded-xl bg-slate-900 p-2.5">
                      <div className="text-[10px] text-slate-400">Ort. Net Maaş</div>
                      <div className="font-bold text-emerald-300 mt-0.5">{formatTL(hesap.tahminiMaas)}</div>
                    </div>
                    <div className="rounded-xl bg-slate-900 p-2.5">
                      <div className="text-[10px] text-slate-400">{profil.kiraTipiTercihi} Ort. Kira</div>
                      <div className="font-bold text-amber-300 mt-0.5">{formatTL(hesap.tahminiKira)}</div>
                    </div>
                    <div className="rounded-xl bg-slate-900 p-2.5">
                      <div className="text-[10px] text-slate-400">Temel Gider</div>
                      <div className="font-bold text-slate-200 mt-0.5">
                        {formatTL(hesap.temelYasamGideri + hesap.ekGider)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-900 p-2.5 border border-emerald-500/20">
                      <div className="text-[10px] text-slate-400">Net Kalan</div>
                      <div
                        className={`font-extrabold mt-0.5 ${
                          hesap.netKalan >= 25000
                            ? 'text-emerald-400'
                            : hesap.netKalan >= 14000
                            ? 'text-sky-300'
                            : 'text-rose-400'
                        }`}
                      >
                        {formatTL(hesap.netKalan)}
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {il.memurIcinOzet} <strong className="text-slate-300">Kira/Maaş:</strong> %{hesap.kiraOraniYuzde}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {subTab === 'meslekler' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {meslekler.map((m) => (
            <article
              key={m.id}
              className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-extrabold text-base text-white">{m.ad}</h3>
                  <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    {m.statu}
                  </div>
                </div>
                <div className="text-right shrink-0 rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5">
                  <div className="text-[10px] text-emerald-300 font-semibold">2026 Net Maaş Bandı</div>
                  <div className="text-xs font-extrabold text-white">
                    {formatTL(m.netMaasMin)} – {formatTL(m.netMaasMax)}
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="font-bold text-slate-200">Günlük Görevler</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-300">
                  {m.gunlukGorevler.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-emerald-950/25 border border-emerald-500/20 p-3 space-y-1.5">
                  <div className="font-bold text-emerald-300">✓ Avantajları</div>
                  <ul className="space-y-1 text-slate-300">
                    {m.avantajlar.map((a, i) => (
                      <li key={i}>• {a}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-rose-950/20 border border-rose-500/20 p-3 space-y-1.5">
                  <div className="font-bold text-rose-300">! Zorlukları</div>
                  <ul className="space-y-1 text-slate-300">
                    {m.zorluklar.map((z, i) => (
                      <li key={i}>• {z}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] text-slate-300 pt-2 border-t border-slate-800">
                <div>
                  <strong className="text-slate-100">Tayin / Nakil:</strong> {m.tayinNakilHakki}
                </div>
                <div>
                  <strong className="text-slate-100">Görevde Yükselme:</strong> {m.yukselmeImkani}
                </div>
              </div>

              <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3 text-xs text-amber-200">
                <strong>81,90 P94 Strateji Notu:</strong> {m.kpss8190Notu}
              </div>
              <div className="text-[10px] text-slate-500">{m.kaynakNotu}</div>
            </article>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {/* 81 İl Filtreleri */}
          <div className="flex flex-col md:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={ilAra}
                onChange={(e) => setIlAra(e.target.value)}
                placeholder="81 il içinde ara (ad veya plaka)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <select
              value={bolgeFiltre}
              onChange={(e) => setBolgeFiltre(e.target.value)}
              className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-200"
            >
              {bolgeler.map((b) => (
                <option key={b} value={b}>
                  Bölge: {b}
                </option>
              ))}
            </select>
            <select
              value={maliyetFiltre}
              onChange={(e) => setMaliyetFiltre(e.target.value)}
              className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-200"
            >
              <option value="Tümü">Maliyet: Tümü</option>
              <option value="dusuk">Ekonomik</option>
              <option value="orta">Orta</option>
              <option value="yuksek">Yüksek</option>
              <option value="cok_yuksek">Çok Yüksek</option>
            </select>
            <select
              value={ilSort}
              onChange={(e) => setIlSort(e.target.value as IlSort)}
              className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-slate-200"
            >
              <option value="birikim">Sırala: En Yüksek Net Birikim</option>
              <option value="kira">Sırala: En Düşük Kira</option>
              <option value="kalite">Sırala: Yaşam Kalitesi</option>
              <option value="plaka">Sırala: Plaka No</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredIller.map(({ il, gecim, oncelikli }) => {
              const mBadge = MALIYET_BADGE[il.yasamMaliyetiSeviyesi];
              return (
                <article
                  key={il.plaka}
                  className={`rounded-2xl border p-4 space-y-3 transition ${
                    oncelikli
                      ? 'bg-amber-950/15 border-amber-500/40'
                      : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {il.plaka}
                        </span>
                        <h3 className="font-bold text-sm text-white">{il.il}</h3>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${mBadge.cls}`}>
                          {mBadge.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {il.bolge} • Kalite: <strong className="text-slate-200">{il.yasamKalitesiPuani}/100</strong>
                      </div>
                    </div>
                    <button
                      onClick={() => toggleIlOncelik(il.il)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer shrink-0 ${
                        oncelikli
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {oncelikli ? <Check className="w-3 h-3" /> : <Star className="w-3 h-3" />}
                      {oncelikli ? 'Öncelikli' : 'Ekle'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="rounded-lg bg-slate-950 p-2">
                      <div className="text-slate-500 flex items-center gap-1">
                        <Home className="w-3 h-3" /> 1+1
                      </div>
                      <div className="font-bold text-slate-200 mt-0.5">
                        {Math.round(il.kira1Arti1Min / 1000)}–{Math.round(il.kira1Arti1Max / 1000)} bin
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950 p-2">
                      <div className="text-slate-500 flex items-center gap-1">
                        <Wallet className="w-3 h-3" /> 2+1 Ort.
                      </div>
                      <div className="font-bold text-amber-300 mt-0.5">
                        {formatTL(il.kiraOrtalama2Arti1)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950 p-2">
                      <div className="text-slate-500 flex items-center gap-1">
                        <TrendingUp className="w-3 h-3" /> Net Kalan
                      </div>
                      <div
                        className={`font-extrabold mt-0.5 ${
                          gecim.netKalan >= 25000
                            ? 'text-emerald-400'
                            : gecim.netKalan >= 14000
                            ? 'text-sky-300'
                            : 'text-rose-400'
                        }`}
                      >
                        {Math.round(gecim.netKalan / 1000)} bin
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-300 leading-relaxed">{il.memurIcinOzet}</p>
                  <div className="text-[10px] text-slate-400 space-y-0.5 pt-2 border-t border-slate-800/80">
                    <div>
                      <strong className="text-slate-300">Ulaşım:</strong> {il.ulasimNotu}
                    </div>
                    <div>
                      <strong className="text-slate-300">Lojman/Sosyal:</strong> {il.lojmanMisafirhane} • {il.sosyalImkan}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
