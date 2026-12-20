import { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  ClipboardList,
  ExternalLink,
  FileCheck2,
  Trash2,
} from 'lucide-react';
import type { BasvuruAsamasi, BasvuruKaydi, BelgeItem } from '../types/kpss';

interface BasvuruTakipModuleProps {
  basvurular: BasvuruKaydi[];
  belgeler: BelgeItem[];
  onUpdateBasvuru: (id: string, patch: Partial<BasvuruKaydi>) => void;
  onRemoveBasvuru: (id: string) => void;
  onToggleBelge: (id: string) => void;
}

const ASAMA_LABELS: { id: BasvuruAsamasi; label: string; color: string }[] = [
  { id: 'incelenecek', label: 'İncelenecek', color: 'bg-slate-700 text-slate-200' },
  { id: 'belge_hazirlaniyor', label: 'Belge Hazırlanıyor', color: 'bg-amber-500/20 text-amber-300' },
  { id: 'basvuruldu', label: 'Başvuruldu', color: 'bg-sky-500/20 text-sky-300' },
  { id: 'sonuc_bekleniyor', label: 'Sonuç / Yedek', color: 'bg-purple-500/20 text-purple-300' },
  { id: 'atandi_kapandi', label: 'Atandı / Kapandı', color: 'bg-emerald-500/20 text-emerald-300' },
];

export function BasvuruTakipModule({
  basvurular,
  belgeler,
  onUpdateBasvuru,
  onRemoveBasvuru,
  onToggleBelge,
}: BasvuruTakipModuleProps) {
  const [subTab, setSubTab] = useState<'basvurular' | 'belgeler'>('basvurular');

  const hazirSayisi = belgeler.filter((b) => b.hazir).length;
  const belgeYuzde = Math.round((hazirSayisi / Math.max(1, belgeler.length)) * 100);

  return (
    <div className="space-y-5">
      {/* Üst Sekme Seçici */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white">Başvuru Takip & Belge Kasası</h2>
          <p className="text-xs text-slate-400 mt-1">
            Tüm e-Devlet/ÖSYM belgelerinizi önceden hazırlayın; başvurularınızın onay numaralarını
            ve son tarihlerini tek yerden yönetin.
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-1 self-start">
          <button
            onClick={() => setSubTab('basvurular')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              subTab === 'basvurular'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            Başvurularım ({basvurular.length})
          </button>
          <button
            onClick={() => setSubTab('belgeler')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              subTab === 'belgeler'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileCheck2 className="w-4 h-4" />
            Belge Kasası ({hazirSayisi}/{belgeler.length})
          </button>
        </div>
      </div>

      {subTab === 'basvurular' ? (
        <div className="space-y-3.5">
          {basvurular.length === 0 ? (
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-10 text-center text-sm text-slate-400">
              Henüz takibe aldığınız bir başvuru yok. Kamu Alımları sekmesinden istediğiniz ilanı
              “Takibe Al” ile buraya ekleyebilirsiniz.
            </div>
          ) : (
            basvurular.map((b) => {
              const stage = ASAMA_LABELS.find((a) => a.id === b.asama) ?? ASAMA_LABELS[0];
              return (
                <article
                  key={b.id}
                  className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${stage.color}`}>
                          {stage.label}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <Calendar className="w-3.5 h-3.5" />
                          Son Tarih: <strong className="text-slate-200">{b.sonBasvuruTarihi}</strong>
                        </span>
                      </div>
                      <h3 className="font-bold text-base text-white mt-1.5">{b.baslik}</h3>
                      <div className="text-xs text-slate-400">{b.kurum}</div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={b.basvuruUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
                      >
                        Resmi Ekran
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        onClick={() => onRemoveBasvuru(b.id)}
                        className="p-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                        aria-label="Başvuruyu sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Aşama Seçici */}
                  <div className="flex flex-wrap gap-1.5">
                    {ASAMA_LABELS.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => onUpdateBasvuru(b.id, { asama: item.id })}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                          b.asama === item.id
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  {/* Takip No & Notlar */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Başvuru / Onay Takip Numarası
                      </label>
                      <input
                        value={b.takipNo}
                        onChange={(e) => onUpdateBasvuru(b.id, { takipNo: e.target.value })}
                        placeholder="Örn: KK-2026-98412"
                        className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Kişisel Notlar / Eksik Kontroller
                      </label>
                      <input
                        value={b.notlar}
                        onChange={(e) => onUpdateBasvuru(b.id, { notlar: e.target.value })}
                        placeholder="Mülakat tarihi, yedek sırası, kurum özel şartı notları..."
                        className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Hazırlık İlerleme Çubuğu */}
          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="font-bold text-white">Başvuru Evrak Hazırlık Durumu</span>
              <span className="font-extrabold text-emerald-400">%{belgeYuzde}</span>
            </div>
            <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                style={{ width: `${belgeYuzde}%` }}
              />
            </div>
            <p className="text-xs text-slate-400 mt-2">
              Gizlilik: Gerçek PDF belgeleriniz sunucuya yüklenmez; yalnızca kendi cihazınızda
              hazırlık durumunuzu ve son güncelleme tarihini takip edersiniz.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {belgeler.map((belge) => (
              <div
                key={belge.id}
                className={`rounded-2xl border p-4 flex items-start justify-between gap-3 transition ${
                  belge.hazir
                    ? 'bg-emerald-950/20 border-emerald-500/40'
                    : 'bg-slate-900/90 border-slate-800'
                }`}
              >
                <button
                  onClick={() => onToggleBelge(belge.id)}
                  className="flex items-start gap-3 text-left flex-1 cursor-pointer"
                >
                  {belge.hazir ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold text-sm text-white flex items-center gap-2 flex-wrap">
                      {belge.ad}
                      {belge.zorunlu && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300">
                          Temel
                        </span>
                      )}
                      {belge.planlananTarih && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                          Hedef: {belge.planlananTarih}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{belge.aciklama}</p>
                    {belge.sonGuncelleme && (
                      <div className="text-[11px] text-emerald-400 mt-1">
                        Son kontrol: {belge.sonGuncelleme}
                        {belge.gecerlilikGun ? ` (${belge.gecerlilikGun} gün geçerli)` : ''}
                      </div>
                    )}
                  </div>
                </button>
                <a
                  href={belge.kaynak}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                  title="e-Devlet / ÖSYM sayfasına git"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
