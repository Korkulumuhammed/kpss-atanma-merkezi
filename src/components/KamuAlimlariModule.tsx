import { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Car,
  CheckCircle2,
  Clock,
  ExternalLink,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  AdayProfili,
  BasvuruKaydi,
  GunlukAnalizRaporu,
  IlYasamBilgisi,
  KamuIlani,
  MeslekBilgisi,
  TaramaMeta,
} from '../types/kpss';
import { degerlendirKamuIlani, type NitelikSozlugu } from '../engine/eligibility';
import {
  findIlYasam,
  formatTL,
  hesaplaGecimAnalizi,
  isOncelikliIl,
  matchMeslek,
} from '../engine/lifestyle';
import { IlSecici } from './IlSecici';

interface KamuAlimlariModuleProps {
  ilanlar: KamuIlani[];
  meta: TaramaMeta | null;
  gunlukAnaliz: GunlukAnalizRaporu | null;
  profil: AdayProfili;
  sozluk: NitelikSozlugu;
  meslekler: MeslekBilgisi[];
  iller: IlYasamBilgisi[];
  basvurular: BasvuruKaydi[];
  onTrackIlan: (ilan: KamuIlani) => void;
  onAddManuelIlan: (ilan: KamuIlani) => void;
  onRemoveManuelIlan: (id: string) => void;
  onRefreshData: () => void;
  onUpdateProfil: (patch: Partial<AdayProfili>) => void;
  refreshing: boolean;
}

type KamuFilter = 'uygun' | 'oncelikli_il' | 'mulakatsiz' | 'gelecek_ehliyet' | 'tumu';

function daysLeft(dateStr: string): number {
  const ts = new Date(`${dateStr}T23:59:59+03:00`).getTime();
  if (Number.isNaN(ts)) return 99;
  return Math.ceil((ts - Date.now()) / 86400_000);
}

export function KamuAlimlariModule({
  ilanlar,
  meta,
  gunlukAnaliz,
  profil,
  sozluk,
  meslekler,
  iller,
  basvurular,
  onTrackIlan,
  onAddManuelIlan,
  onRemoveManuelIlan,
  onRefreshData,
  onUpdateProfil,
  refreshing,
}: KamuAlimlariModuleProps) {
  const [filter, setFilter] = useState<KamuFilter>('uygun');
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedIlanId, setExpandedIlanId] = useState<string | null>(null);

  // Manuel Hızlı İlan Ekle form state
  const [baslik, setBaslik] = useState('');
  const [kurum, setKurum] = useState('');
  const [url, setUrl] = useState('https://kariyerkapisi.gov.tr/isealim');
  const [sonTarih, setSonTarih] = useState('2027-01-15');
  const [sehir, setSehir] = useState('Türkiye Geneli');
  const [minPuan, setMinPuan] = useState('60');
  const [mulakat, setMulakat] = useState<'mulakatsiz' | 'mulakatli'>('mulakatsiz');
  const [ehliyetGerekli, setEhliyetGerekli] = useState(false);

  const trackedIds = useMemo(() => new Set(basvurular.map((b) => b.ilanId)), [basvurular]);

  const enriched = useMemo(() => {
    return ilanlar.map((ilan) => {
      const uygunluk = degerlendirKamuIlani(ilan, profil, sozluk);
      const oncelikli = isOncelikliIl(ilan.sehirler, profil.tercihEdilenIller);
      const ilkIl = findIlYasam(ilan.sehirler[0], iller);
      const meslek = matchMeslek(ilan.baslik, ilan.istihdamTipi, ilan.kurum, meslekler);
      const gecim =
        meslek && ilkIl
          ? hesaplaGecimAnalizi(meslek, ilkIl, profil.kiraTipiTercihi, profil.ekAylikGider)
          : null;
      return {
        ilan,
        uygunluk,
        kalanGun: daysLeft(ilan.sonBasvuruTarihi),
        oncelikli,
        ilkIl,
        meslek,
        gecim,
      };
    });
  }, [ilanlar, profil, sozluk, iller, meslekler]);

  const oncelikliSayisi = useMemo(
    () =>
      enriched.filter(
        (x) =>
          x.oncelikli &&
          (x.uygunluk.durum === 'uygun' || x.uygunluk.durum === 'kosullu_kontrol')
      ).length,
    [enriched]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return enriched
      .filter(({ ilan, uygunluk, oncelikli }) => {
        if (filter === 'uygun') {
          if (uygunluk.durum !== 'uygun' && uygunluk.durum !== 'kosullu_kontrol') return false;
        } else if (filter === 'oncelikli_il') {
          if (!oncelikli) return false;
        } else if (filter === 'mulakatsiz') {
          if (
            ilan.mulakatDurumu !== 'mulakatsiz' ||
            (uygunluk.durum !== 'uygun' && uygunluk.durum !== 'kosullu_kontrol')
          ) {
            return false;
          }
        } else if (filter === 'gelecek_ehliyet') {
          if (uygunluk.durum !== 'gelecekte_uygun') return false;
        }
        if (!q) return true;
        return (
          ilan.baslik.toLocaleLowerCase('tr-TR').includes(q) ||
          ilan.kurum.toLocaleLowerCase('tr-TR').includes(q) ||
          ilan.sehirler.some((s) => s.toLocaleLowerCase('tr-TR').includes(q)) ||
          ilan.ozet.toLocaleLowerCase('tr-TR').includes(q)
        );
      })
      .sort((a, b) => {
        if (profil.oncelikliIlSabitle && a.oncelikli !== b.oncelikli) {
          return a.oncelikli ? -1 : 1;
        }
        return b.uygunluk.uyumSkoru - a.uygunluk.uyumSkoru || a.kalanGun - b.kalanGun;
      });
  }, [enriched, filter, search, profil.oncelikliIlSabitle]);

  const handleSaveManuel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!baslik.trim()) return;
    const kodlar = ['2001'];
    if (ehliyetGerekli) kodlar.push('6506');
    onAddManuelIlan({
      id: `manuel-${Date.now()}`,
      baslik: baslik.trim(),
      kurum: kurum.trim() || 'Kamu Kurumu',
      kaynak: 'manuel',
      kaynakAdi: 'Manuel Eklendi',
      basvuruUrl: url.trim() || 'https://kariyerkapisi.gov.tr/isealim',
      ilanUrl: url.trim() || 'https://kariyerkapisi.gov.tr/isealim',
      yayinTarihi: new Date().toISOString().slice(0, 10),
      sonBasvuruTarihi: sonTarih,
      sehirler: sehir
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      egitimDuzeyi: 'ortaogretim',
      puanTuru: 'KPSSP94',
      minPuan: minPuan ? Number(minPuan) : null,
      mulakatDurumu: mulakat,
      kontenjan: null,
      istihdamTipi: '4/B / Kurumsal Alım',
      gerekliKodlar: kodlar,
      ozet: 'Kullanıcı tarafından manuel olarak takip listesine eklendi.',
      ornekVeri: false,
    });
    setBaslik('');
    setKurum('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-5">
      {/* Kaynak Durum Çubuğu */}
      <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-white">Anlık Kamu Alımları Takibi</h2>
            <p className="text-xs text-slate-400 mt-1">
              ÖSYM, Kamu İlan (SBB), Kariyer Kapısı ve ilan.gov.tr kaynakları GitHub Actions ile her
              3 saatte bir 0 TL maliyetle taranır ve yeni P94 ilanları e-postanıza gelir.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={onRefreshData}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Veriyi Yenile
            </button>
            <button
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              Hızlı İlan Ekle
            </button>
          </div>
        </div>

        {/* Resmi Portal Kısayolları & Sağlık */}
        {meta && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {meta.kaynaklar.map((k) => (
              <a
                key={k.id}
                href={k.url}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl bg-slate-950/70 border border-slate-800 hover:border-slate-700 px-3 py-2.5 flex items-center justify-between text-xs transition"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-200 truncate">{k.ad}</div>
                  <div className="text-[11px] text-slate-400">{k.bulunan} kayıt</div>
                </div>
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    k.durum === 'basarili'
                      ? 'bg-emerald-400'
                      : k.durum === 'hata'
                      ? 'bg-rose-400'
                      : 'bg-amber-400'
                  }`}
                  title={k.hataMesaji || k.durum}
                />
              </a>
            ))}
          </div>
        )}

        {/* Manuel Hızlı İlan Ekleme Formu */}
        {showAddForm && (
          <form
            onSubmit={handleSaveManuel}
            className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3"
          >
            <div className="text-xs font-bold text-emerald-300">
              İnternette Gördüğünüz Bir Kamu İlanını Takibe Ekleyin
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={baslik}
                onChange={(e) => setBaslik(e.target.value)}
                placeholder="İlan başlığı (Örn: 4/B Destek Personeli Alımı)"
                className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white"
              />
              <input
                value={kurum}
                onChange={(e) => setKurum(e.target.value)}
                placeholder="Kurum adı (Örn: Hacettepe Üniversitesi)"
                className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white"
              />
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Resmi başvuru URL"
                className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={sonTarih}
                  onChange={(e) => setSonTarih(e.target.value)}
                  className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white"
                />
                <input
                  value={sehir}
                  onChange={(e) => setSehir(e.target.value)}
                  placeholder="Şehir"
                  className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  value={minPuan}
                  onChange={(e) => setMinPuan(e.target.value)}
                  placeholder="Min P94 Puan"
                  className="w-28 rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white"
                />
                <select
                  value={mulakat}
                  onChange={(e) => setMulakat(e.target.value as 'mulakatsiz' | 'mulakatli')}
                  className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white"
                >
                  <option value="mulakatsiz">Mülakatsız (Puan Sırası)</option>
                  <option value="mulakatli">Mülakatlı</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ehliyetGerekli}
                  onChange={(e) => setEhliyetGerekli(e.target.checked)}
                  className="rounded"
                />
                B Sınıfı Ehliyet (6506) şartı var
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer"
              >
                İptal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
              >
                İlanı Kaydet
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Günlük Derin Analiz Raporu & Öncelikli İl Seçici */}
      {gunlukAnaliz && (
        <section className="rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950/30 border border-indigo-500/25 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-indigo-200">
              📊 Günlük Derin Kamu İlanları Analiz Raporu
            </h3>
            <span className="text-[11px] text-slate-400">
              Son Analiz: {gunlukAnaliz.tarih} • {gunlukAnaliz.saat}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
              <div className="text-lg font-extrabold text-white">{gunlukAnaliz.toplamAktifIlan}</div>
              <div className="text-[10px] text-slate-400">Aktif Kamu İlanı</div>
            </div>
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
              <div className="text-lg font-extrabold text-emerald-400">{gunlukAnaliz.ortaogretimIlanSayisi}</div>
              <div className="text-[10px] text-slate-400">Lise / Karma İlan</div>
            </div>
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
              <div className="text-lg font-extrabold text-sky-400">{gunlukAnaliz.mulakatsizSayisi}</div>
              <div className="text-[10px] text-slate-400">Mülakatsız P94</div>
            </div>
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-2.5">
              <div className="text-lg font-extrabold text-amber-300">{oncelikliSayisi}</div>
              <div className="text-[10px] text-slate-400">Öncelikli İllerim</div>
            </div>
          </div>
          <ul className="text-xs text-slate-300 space-y-1">
            {gunlukAnaliz.bulgular.map((b, i) => (
              <li key={i}>• {b}</li>
            ))}
          </ul>
        </section>
      )}

      <IlSecici
        iller={iller}
        seciliIller={profil.tercihEdilenIller}
        onChangeIller={(next) => onUpdateProfil({ tercihEdilenIller: next })}
        oncelikliIlSabitle={profil.oncelikliIlSabitle}
        onToggleSabitle={(val) => onUpdateProfil({ oncelikliIlSabitle: val })}
        compact
      />

      {/* Filtre & Arama */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'uygun' as const, label: 'Bana Uygun (Şu An)' },
            ...(profil.tercihEdilenIller.length > 0
              ? [{ id: 'oncelikli_il' as const, label: `⭐ Öncelikli İllerim (${oncelikliSayisi})` }]
              : []),
            { id: 'mulakatsiz' as const, label: 'Mülakatsız 4/B Öncelikli' },
            { id: 'gelecek_ehliyet' as const, label: 'Şubat Sonrası (B Ehliyet)' },
            { id: 'tumu' as const, label: `Tümü (${ilanlar.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                filter === tab.id
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Kurum, şehir veya başlık ara..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* İlan Kartları */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.length === 0 ? (
          <div className="md:col-span-2 rounded-2xl bg-slate-900/80 border border-slate-800 p-8 text-center text-sm text-slate-400">
            Bu filtreye uyan ilan bulunamadı.
          </div>
        ) : (
          filtered.map(({ ilan, uygunluk, kalanGun, oncelikli, ilkIl, meslek, gecim }) => {
            const takipte = trackedIds.has(ilan.id);
            const acik = expandedIlanId === ilan.id;
            return (
              <article
                key={ilan.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition ${
                  oncelikli
                    ? 'bg-amber-950/15 border-amber-500/40'
                    : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {oncelikli && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                          ⭐ Öncelikli İl
                        </span>
                      )}
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          uygunluk.durum === 'uygun'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : uygunluk.durum === 'gelecekte_uygun'
                            ? 'bg-sky-500/15 text-sky-300'
                            : uygunluk.durum === 'kosullu_kontrol'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        Uyum %{uygunluk.uyumSkoru}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                        {ilan.kaynakAdi}
                      </span>
                      {ilan.mulakatDurumu === 'mulakatsiz' && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300">
                          Mülakatsız
                        </span>
                      )}
                      {ilan.ornekVeri && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">
                          Şablon Örnek
                        </span>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                        kalanGun <= 3 ? 'text-rose-400' : 'text-slate-400'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      {kalanGun > 0 ? `${kalanGun} gün kaldı` : 'Süresi Doldu'}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-white leading-snug">
                      {ilan.baslik}
                    </h3>
                    <div className="text-xs text-slate-400 mt-1">
                      {ilan.kurum} • {ilan.sehirler.join(', ')} • {ilan.istihdamTipi}
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{ilan.ozet}</p>

                  {/* Maaş / Kira / Net Birikim Şeridi */}
                  {meslek && gecim && ilkIl && (
                    <div className="rounded-xl bg-slate-950/75 border border-slate-800 px-3 py-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-300">
                      <span>
                        💰 <strong className="text-emerald-300">{formatTL(meslek.ortalamaNetMaas)}</strong>
                      </span>
                      <span>
                        🏠 {ilkIl.il} {profil.kiraTipiTercihi}:{' '}
                        <strong className="text-amber-300">{formatTL(gecim.tahminiKira)}</strong>
                      </span>
                      <span>
                        📊 Net Kalan:{' '}
                        <strong
                          className={
                            gecim.netKalan >= 25000
                              ? 'text-emerald-400'
                              : gecim.netKalan >= 14000
                              ? 'text-sky-300'
                              : 'text-rose-400'
                          }
                        >
                          {formatTL(gecim.netKalan)}
                        </strong>
                      </span>
                    </div>
                  )}

                  {/* Açılır Detaylı Günlük Analiz */}
                  {ilan.detayAnaliz && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setExpandedIlanId(acik ? null : ilan.id)}
                        className="text-[11px] font-semibold text-indigo-300 hover:text-indigo-200 cursor-pointer"
                      >
                        {acik
                          ? 'Detaylı Analizi Gizle ▲'
                          : 'Detaylı Günlük Analiz (Kadro, Belgeler, Şartlar) ▼'}
                      </button>
                      {acik && (
                        <div className="mt-2 rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2 text-[11px] text-slate-300">
                          <div>
                            <strong className="text-slate-100">Başvuru Şekli:</strong>{' '}
                            {ilan.detayAnaliz.basvuruSekli}
                          </div>
                          {ilan.detayAnaliz.yasSarti && (
                            <div>
                              <strong className="text-slate-100">Yaş Şartı:</strong>{' '}
                              {ilan.detayAnaliz.yasSarti}
                            </div>
                          )}
                          {ilan.detayAnaliz.kadroDagilimi.length > 0 && (
                            <div>
                              <strong className="text-slate-100">Tespit Edilen Kadrolar:</strong>{' '}
                              {ilan.detayAnaliz.kadroDagilimi.join(' • ')}
                            </div>
                          )}
                          {ilan.detayAnaliz.gerekliBelgeler.length > 0 && (
                            <div>
                              <strong className="text-slate-100">Gerekli Belgeler:</strong>{' '}
                              {ilan.detayAnaliz.gerekliBelgeler.join(', ')}
                            </div>
                          )}
                          {ilan.detayAnaliz.ozelSartlar.length > 0 && (
                            <ul className="list-disc pl-4 space-y-0.5 text-slate-400">
                              {ilan.detayAnaliz.ozelSartlar.slice(0, 3).map((s, i) => (
                                <li key={i}>{s}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {ilan.minPuan && (
                      <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-emerald-300 font-semibold">
                        Baraj: {ilan.minPuan} (Siz: +{(profil.puan - ilan.minPuan).toFixed(1)})
                      </span>
                    )}
                    {ilan.kontenjan && (
                      <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
                        Kontenjan: {ilan.kontenjan}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
                      Son Tarih: {ilan.sonBasvuruTarihi}
                    </span>
                  </div>

                  {uygunluk.durum === 'gelecekte_uygun' && (
                    <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 p-2.5 text-xs text-sky-200 flex items-start gap-2">
                      <Car className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
                      <span>
                        B Sınıfı Ehliyet (6506) gerektirir. Ehliyetiniz çıkana kadar puan yakma
                        koruması aktif — Şubat 2027 sonrası bu tip ilanlar size açılacak.
                      </span>
                    </div>
                  )}

                  {uygunluk.durum === 'uygun_degil' && (
                    <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-2.5 text-xs text-rose-200 flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                      <span>{uygunluk.nedenler[0]}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onTrackIlan(ilan)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                        takipte
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      {takipte ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Takipte
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          Takibe Al
                        </>
                      )}
                    </button>
                    {ilan.kaynak === 'manuel' && (
                      <button
                        onClick={() => onRemoveManuelIlan(ilan.id)}
                        className="p-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                        aria-label="Manuel ilanı sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap justify-end">
                    {ilan.ilanUrl && ilan.ilanUrl !== ilan.basvuruUrl && (
                      <a
                        href={ilan.ilanUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition"
                      >
                        İlan Portalı
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <a
                      href={ilan.basvuruUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
                    >
                      Başvuru Ekranı
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
