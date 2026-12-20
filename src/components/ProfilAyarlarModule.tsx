import { useRef, useState } from 'react';
import {
  BellRing,
  Car,
  CloudDownload,
  CloudUpload,
  Download,
  Mail,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { AdayProfili, AppState, GistSyncConfig, IlYasamBilgisi } from '../types/kpss';
import { IlSecici } from './IlSecici';
import {
  exportStateAsJson,
  parseImportedState,
  pullStateFromGist,
  pushStateToGist,
} from '../engine/sync';

interface ProfilAyarlarModuleProps {
  state: AppState;
  iller: IlYasamBilgisi[];
  onUpdateProfil: (patch: Partial<AdayProfili>) => void;
  onToggleBEhliyet: (aktif: boolean) => void;
  onUpdateGist: (patch: Partial<GistSyncConfig>) => void;
  onImportState: (imported: Partial<AppState>) => void;
  notificationPermission: NotificationPermission;
  onRequestNotifications: () => void;
  onTestNotification: () => void;
}

export function ProfilAyarlarModule({
  state,
  iller,
  onUpdateProfil,
  onToggleBEhliyet,
  onUpdateGist,
  onImportState,
  notificationPermission,
  onRequestNotifications,
  onTestNotification,
}: ProfilAyarlarModuleProps) {
  const { profil, gistSync } = state;
  const bEhliyet = profil.planlananNitelikler.find((p) => p.kod === '6506');
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExportJson = () => {
    const content = exportStateAsJson(state);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kpss-atanma-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSyncMsg('Yedek dosyası indirildi. Telefonda "Yedek Yükle" ile anında aktarabilirsiniz.');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseImportedState(text);
      onImportState(parsed);
      setSyncMsg('Yedek başarıyla yüklendi!');
    } catch (err) {
      setSyncMsg(`Hata: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleGistPush = async () => {
    setSyncBusy(true);
    setSyncMsg(null);
    try {
      const res = await pushStateToGist(state, gistSync);
      onUpdateGist({ gistId: res.gistId, sonEsitleme: res.sonEsitleme });
      setSyncMsg(`Buluta kaydedildi! Gist ID: ${res.gistId} — Telefonunuzda aynı Gist ID ile çekebilirsiniz.`);
    } catch (err) {
      setSyncMsg(`Gist hatası: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSyncBusy(false);
    }
  };

  const handleGistPull = async () => {
    setSyncBusy(true);
    setSyncMsg(null);
    try {
      const parsed = await pullStateFromGist(gistSync);
      onImportState(parsed);
      onUpdateGist({ sonEsitleme: new Date().toISOString() });
      setSyncMsg('Buluttaki son veriler bu cihaza başarıyla aktarıldı!');
    } catch (err) {
      setSyncMsg(`Gist hatası: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSyncBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-white">Aday Profili, Bildirim & Senkronizasyon</h2>
        <p className="text-xs text-slate-400 mt-1">
          Profilinizde yaptığınız değişiklikler tüm Merkezi Atama ve Kamu Alımları filtrelerini
          anında günceller.
        </p>
      </div>

      {/* B Sınıfı Ehliyet Özel Anahtarı */}
      <section className="rounded-2xl bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-900 border border-amber-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
            <Car className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h3 className="font-bold text-base text-white">
              B Sınıfı Sürücü Belgesi (Kod: 6506) — Puan Yakma Koruması
            </h3>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              {bEhliyet?.aktifEdildi
                ? 'B sınıfı ehliyetiniz AKTİF! Artık 6506 kodlu tüm şoför ve saha kadroları uygun olarak listeleniyor.'
                : 'Merkezi ve 4/B alımlarda ehliyetin son başvuru gününde tescil edilmiş olması şarttır. Kurs sertifikası geçersizdir; Ocak 2027’de Nüfus’tan barkodlu Geçici Sürücü Belgenizi aldığınız gün bu anahtarı aktif edebilirsiniz.'}
            </p>
          </div>
        </div>

        <button
          onClick={() => onToggleBEhliyet(!bEhliyet?.aktifEdildi)}
          className={`shrink-0 px-4 py-2.5 rounded-xl font-bold text-xs transition cursor-pointer ${
            bEhliyet?.aktifEdildi
              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              : 'bg-amber-500/20 text-amber-200 border border-amber-500/40 hover:bg-amber-500/30'
          }`}
        >
          {bEhliyet?.aktifEdildi ? '✓ B Ehliyetim Aktif' : 'Ehliyetim Çıktı → Aktif Et'}
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Temel Aday Bilgileri */}
        <section className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2 font-bold text-sm text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            KPSS P94 ve Nitelik Bilgilerim
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">KPSS P94 Puanı</label>
              <input
                type="number"
                step="0.01"
                value={profil.puan}
                onChange={(e) => onUpdateProfil({ puan: Number(e.target.value) || 81.9 })}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-bold text-emerald-400"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Mezuniyet Kodu</label>
              <input
                value={profil.mezuniyetKodu}
                onChange={(e) => onUpdateProfil({ mezuniyetKodu: e.target.value.trim() || '2001' })}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Cinsiyet (1101 / 1103 Filtresi)
              </label>
              <select
                value={profil.cinsiyet}
                onChange={(e) =>
                  onUpdateProfil({
                    cinsiyet: e.target.value as AdayProfili['cinsiyet'],
                  })
                }
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
              >
                <option value="belirtilmedi">Belirtilmedi (Sarı uyarı göster)</option>
                <option value="erkek">Erkek (1101 uygun, 1103 elenir)</option>
                <option value="kadin">Kadın (1103 uygun, 1101 elenir)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Doğum Yılı (Yaş Şartı)</label>
              <input
                type="number"
                value={profil.dogumYili ?? ''}
                placeholder="Örn: 2001"
                onChange={(e) =>
                  onUpdateProfil({
                    dogumYili: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <IlSecici
            iller={iller}
            seciliIller={profil.tercihEdilenIller}
            onChangeIller={(next) => onUpdateProfil({ tercihEdilenIller: next })}
            oncelikliIlSabitle={profil.oncelikliIlSabitle}
            onToggleSabitle={(val) => onUpdateProfil({ oncelikliIlSabitle: val })}
            compact
          />

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kira Hesabı Ev Tipi</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['1+1', '2+1'] as const).map((tip) => (
                  <button
                    key={tip}
                    type="button"
                    onClick={() => onUpdateProfil({ kiraTipiTercihi: tip })}
                    className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      profil.kiraTipiTercihi === tip
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-950 text-slate-300 border-slate-800'
                    }`}
                  >
                    {tip}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Ek Aylık Gider (TL)</label>
              <input
                type="number"
                step="500"
                min="0"
                value={profil.ekAylikGider}
                onChange={(e) => onUpdateProfil({ ekAylikGider: Math.max(0, Number(e.target.value) || 0) })}
                placeholder="Örn: 3000"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-[11px] font-semibold text-slate-400">
              Kabul Ettiğim Çalışma Koşulları (Merkezi Atama Uygunluğu)
            </div>
            {[
              {
                key: 'temizlikDestek' as const,
                label: '6262 — Temizlik / Destek Personeli görevini kabul ediyorum',
              },
              {
                key: 'vardiya' as const,
                label: '7248 / 7300 — Vardiyalı ve nöbetli çalışmayı kabul ediyorum',
              },
              {
                key: 'tehlikeliIs' as const,
                label: '7247 — Tehlikeli / çok tehlikeli işlerde çalışabilirim',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={profil.kabulEdilenCalismaKosullari[item.key]}
                  onChange={(e) =>
                    onUpdateProfil({
                      kabulEdilenCalismaKosullari: {
                        ...profil.kabulEdilenCalismaKosullari,
                        [item.key]: e.target.checked,
                      },
                    })
                  }
                  className="rounded"
                />
                {item.label}
              </label>
            ))}
          </div>
        </section>

        {/* Bildirimler & 0 TL E-posta / Senkronizasyon */}
        <section className="space-y-5">
          {/* Masaüstü & Telefon E-posta Bildirimleri */}
          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 space-y-3.5">
            <div className="flex items-center gap-2 font-bold text-sm text-white">
              <BellRing className="w-4 h-4 text-amber-400" />
              Masaüstü & Telefona E-posta Bildirimleri (0 TL)
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={onRequestNotifications}
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                {notificationPermission === 'granted'
                  ? '✓ Masaüstü Bildirimi Açık'
                  : 'Windows Masaüstü Bildirimini Aç'}
              </button>
              {notificationPermission === 'granted' && (
                <button
                  onClick={onTestNotification}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs cursor-pointer"
                >
                  Test Bildirimi Gönder
                </button>
              )}
            </div>

            <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-xs text-slate-300 space-y-1.5">
              <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <Mail className="w-4 h-4" />
                Bilgisayar Kapalıyken Bile Telefona E-posta
              </div>
              <p className="text-slate-400 leading-relaxed">
                GitHub Actions iş akışı (<code>.github/workflows/scrape-and-notify.yml</code>) her 3
                saatte bir kamu ilanlarını ücretsiz tarar. GitHub Secrets’a ücretsiz{' '}
                <strong>Gmail Uygulama Şifrenizi</strong> eklediğinizde yeni P94 ilanı ve son 48
                saat uyarıları doğrudan telefonunuza e-posta olarak gelir. Adım adım Türkçe anlatım{' '}
                <strong>KURULUM_REHBERI.md</strong> dosyasındadır.
              </p>
            </div>
          </div>

          {/* PC <-> Telefon Senkronizasyonu */}
          <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-5 space-y-3.5">
            <div className="font-bold text-sm text-white">PC ↔ Telefon Veri Senkronizasyonu (0 TL)</div>
            <p className="text-xs text-slate-400">
              30 tercihinizi, başvurularınızı ve belge listenizi telefonunuzla eşitlemek için JSON
              dosyası kullanabilir veya ücretsiz özel GitHub Gist bağlayabilirsiniz.
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                JSON Yedek İndir
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportJson(f);
                  e.target.value = '';
                }}
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Yedek Yükle
              </button>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <div className="text-[11px] font-semibold text-slate-400">
                Opsiyonel: Ücretsiz Özel GitHub Gist Bulut Eşitleme
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="password"
                  value={gistSync.token}
                  onChange={(e) => onUpdateGist({ token: e.target.value })}
                  placeholder="GitHub Token (sadece gist izni)"
                  className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
                />
                <input
                  value={gistSync.gistId}
                  onChange={(e) => onUpdateGist({ gistId: e.target.value })}
                  placeholder="Gist ID (ilk kayıtta otomatik oluşur)"
                  className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white font-mono"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={syncBusy}
                  onClick={handleGistPush}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold cursor-pointer"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  Buluta Gönder
                </button>
                <button
                  disabled={syncBusy}
                  onClick={handleGistPull}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/30 text-xs font-semibold cursor-pointer"
                >
                  <CloudDownload className="w-3.5 h-3.5" />
                  Buluttan Çek
                </button>
              </div>
            </div>

            {syncMsg && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-200">
                {syncMsg}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
