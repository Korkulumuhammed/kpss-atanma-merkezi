import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Briefcase,
  CalendarClock,
  Car,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileCheck2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  AdayProfili,
  BasvuruKaydi,
  BelgeItem,
  GunlukAnalizRaporu,
  KamuIlani,
} from '../types/kpss';
import type { InAppAlert } from '../hooks/useNotifications';
import type { ActiveTab } from './Layout';

interface DashboardProps {
  profil: AdayProfili;
  tercihSayisi: number;
  uygunMerkeziSayisi: number;
  ehliyetleAcilacakSayisi: number;
  uygunKamuSayisi: number;
  oncelikliIlIlanSayisi: number;
  gunlukAnaliz: GunlukAnalizRaporu | null;
  basvurular: BasvuruKaydi[];
  belgeler: BelgeItem[];
  alerts: InAppAlert[];
  enIyiIlanlar: { ilan: KamuIlani; skor: number }[];
  onNavigate: (tab: ActiveTab) => void;
  onRequestNotifications: () => void;
  notificationPermission: NotificationPermission;
}

function getCountdown(targetIso: string) {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const gun = Math.floor(diff / 86400_000);
  const saat = Math.floor((diff % 86400_000) / 3600_000);
  const dakika = Math.floor((diff % 3600_000) / 60_000);
  const saniye = Math.floor((diff % 60_000) / 1000);
  return { diff, gun, saat, dakika, saniye };
}

export function Dashboard({
  profil,
  tercihSayisi,
  uygunMerkeziSayisi,
  ehliyetleAcilacakSayisi,
  uygunKamuSayisi,
  oncelikliIlIlanSayisi,
  gunlukAnaliz,
  basvurular,
  belgeler,
  alerts,
  enIyiIlanlar,
  onNavigate,
  onRequestNotifications,
  notificationPermission,
}: DashboardProps) {
  const [countdown, setCountdown] = useState(() => getCountdown('2026-12-24T23:59:00+03:00'));

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(getCountdown('2026-12-24T23:59:00+03:00'));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const bEhliyet = profil.planlananNitelikler.find((p) => p.kod === '6506');
  const hazirBelgeSayisi = belgeler.filter((b) => b.hazir).length;
  const aktifBasvuruSayisi = basvurular.filter((b) => b.asama !== 'atandi_kapandi').length;

  return (
    <div className="space-y-6">
      {/* KPSS-2026/2 Acil Geri Sayım Banner'ı */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-emerald-950/50 to-slate-900 border border-emerald-500/30 p-5 sm:p-7 shadow-2xl shadow-emerald-950/30">
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold">
              <CalendarClock className="w-3.5 h-3.5" />
              ACİL: KPSS-2026/2 Merkezi Atama Tercihleri Açık (17–24 Aralık 2026)
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              KPSSP94 <span className="text-emerald-400">{profil.puan.toFixed(2).replace('.', ',')}</span> Puanla Atanma Kontrol Merkezi
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Açık Lise (<strong className="text-white">2001</strong>) profiliniz ve{' '}
              <strong className="text-amber-300">Ocak–Şubat 2027 B Ehliyet (6506)</strong> puan yakma
              koruması aktif. ÖSYM Tablo-1’i yükleyip 30 tercihinizi hatasız hazırlayın ve yıl boyu
              mülakatsız 4/B kamu alımlarını kaçırmayın.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={() => onNavigate('merkezi')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition cursor-pointer shadow-lg shadow-emerald-500/20"
              >
                <Compass className="w-4 h-4" />
                KPSS-2026/2 Tercih Robotu
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="https://ais.osym.gov.tr"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm border border-slate-700 transition"
              >
                ÖSYM AİS’e Git
                <ExternalLink className="w-4 h-4" />
              </a>
              {notificationPermission !== 'granted' && (
                <button
                  onClick={onRequestNotifications}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-semibold text-sm border border-amber-500/30 transition cursor-pointer"
                >
                  <BellRing className="w-4 h-4" />
                  Masaüstü Bildirimlerini Aç
                </button>
              )}
            </div>
          </div>

          {/* Geri Sayım Kutusu */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 sm:p-5 shrink-0">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 text-center mb-3">
              24 Aralık 2026 • 23:59’a Kalan
            </div>
            {countdown.diff > 0 ? (
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { val: countdown.gun, label: 'Gün' },
                  { val: countdown.saat, label: 'Saat' },
                  { val: countdown.dakika, label: 'Dk' },
                  { val: countdown.saniye, label: 'Sn' },
                ].map((box) => (
                  <div
                    key={box.label}
                    className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 min-w-[58px]"
                  >
                    <div className="text-xl sm:text-2xl font-extrabold text-emerald-400 tabular-nums">
                      {String(box.val).padStart(2, '0')}
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium">{box.label}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-amber-300 font-semibold text-sm py-2">
                KPSS-2026/2 Tercih Süresi Doldu
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Canlı Uyarılar */}
      {alerts.length > 0 && (
        <div className="space-y-2.5">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={`rounded-2xl px-4 py-3.5 border flex items-start gap-3 ${
                alert.tip === 'acil'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              }`}
            >
              {alert.tip === 'acil' ? (
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-semibold text-sm">{alert.baslik}</div>
                <div className="text-xs opacity-90 mt-0.5">{alert.mesaj}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Özet İstatistik Kartları */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <button
          onClick={() => onNavigate('merkezi')}
          className="text-left rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 p-4 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Merkezi Tercih Sepeti</span>
            <Compass className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-white">
            {tercihSayisi} <span className="text-sm font-medium text-slate-400">/ 30</span>
          </div>
          <div className="mt-1 text-xs text-emerald-400">
            {uygunMerkeziSayisi} uygun 2001 kadrosu hazır
          </div>
        </button>

        <button
          onClick={() => onNavigate('kamu')}
          className="text-left rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-sky-500/40 p-4 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Uygun Kamu Alımları</span>
            <Briefcase className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-white">{uygunKamuSayisi}</div>
          <div className="mt-1 text-xs text-sky-400">
            {profil.tercihEdilenIller.length > 0
              ? `⭐ ${oncelikliIlIlanSayisi} öncelikli ilinizde`
              : '4/B Sözleşmeli & Kurumsal P94'}
          </div>
        </button>

        <button
          onClick={() => onNavigate('profil')}
          className="text-left rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-amber-500/40 p-4 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>B Ehliyet (6506)</span>
            <Car className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 text-xl font-extrabold text-amber-300">
            {bEhliyet?.aktifEdildi ? 'Aktif' : 'Korumada'}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {bEhliyet?.aktifEdildi
              ? 'Şoför kadroları açık'
              : `Şubat’ta +${ehliyetleAcilacakSayisi} kadro açılacak`}
          </div>
        </button>

        <button
          onClick={() => onNavigate('basvuru')}
          className="text-left rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-purple-500/40 p-4 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Belge & Başvurular</span>
            <FileCheck2 className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-white">
            {hazirBelgeSayisi}/{belgeler.length}
          </div>
          <div className="mt-1 text-xs text-purple-300">{aktifBasvuruSayisi} aktif süreç takipte</div>
        </button>
      </section>

      {/* Günlük Derin Analiz & Meslek/İl Rehberi Hızlı Kartı */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl bg-slate-900/90 border border-slate-800 p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-white">📊 Günlük Kamu İlanları Analiz Özeti</h3>
            {gunlukAnaliz && (
              <span className="text-[11px] text-slate-400">
                {gunlukAnaliz.tarih} • {gunlukAnaliz.saat}
              </span>
            )}
          </div>
          {gunlukAnaliz && gunlukAnaliz.bulgular.length > 0 ? (
            <ul className="space-y-1 text-xs text-slate-300">
              {gunlukAnaliz.bulgular.slice(0, 4).map((b, i) => (
                <li key={i}>• {b}</li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">
              Günlük analiz raporu her taramada otomatik güncellenir.
            </p>
          )}
        </div>
        <button
          onClick={() => onNavigate('rehber')}
          className="text-left rounded-2xl bg-gradient-to-br from-emerald-950/50 to-slate-900 border border-emerald-500/30 hover:border-emerald-400/60 p-5 flex flex-col justify-between transition cursor-pointer"
        >
          <div>
            <div className="text-xs font-bold text-emerald-300">2026 Maaş & Kira Kıyaslayıcı</div>
            <div className="font-extrabold text-base text-white mt-1">
              Meslek & 81 İl Rehberi
            </div>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              8 kamu mesleğinin görev, tayin ve net maaşını; 81 ilin kira ve yaşam standartlarıyla
              yan yana karşılaştırın.
            </p>
          </div>
          <div className="text-xs font-bold text-emerald-400 mt-3">Rehberi Aç →</div>
        </button>
      </section>

      {/* İki Sütunlu Strateji ve Öne Çıkan Fırsatlar */}
      <section className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* 81,90 P94 Atanma Yol Haritası */}
        <div className="lg:col-span-3 rounded-2xl bg-slate-900/90 border border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-base text-white">81,90 P94 İçin 3 Aşamalı Atanma Stratejisi</h3>
          </div>

          <div className="space-y-3 text-sm">
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5">
              <div className="font-semibold text-emerald-300">
                1. Şimdi (17–24 Aralık): KPSS-2026/2 Merkezi Atama
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                ÖSYM’den resmi <strong>Tablo-1</strong> dosyasını indirip Merkezi Atama sekmesine
                sürükleyin. Düz 2001 büyükşehir memurlukları 87–90+ kapattığı için 30 tercihinizin en
                az 20’sini <strong>yüksek kontenjanlı taşra/doğu hizmetli, KİT ve vardiya/temizlik şartlı 2001</strong>{' '}
                kadrolarına ayırın.
              </p>
            </div>

            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5">
              <div className="font-semibold text-sky-300">
                2. Sürekli Takip: Kariyer Kapısı Mülakatsız 4/B Alımları
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Üniversiteler, bakanlıklar ve hastaneler yıl boyunca <strong>KPSS P94 en az 60–70</strong>{' '}
                barajıyla mülakatsız 4/B Destek Personeli alır. 81,90 puan bu ilanlarda çok güçlü bir
                avantaj sağlar; tarayıcı bunları yakalayıp telefonunuza e-posta atar.
              </p>
            </div>

            <div className="rounded-xl bg-slate-950/70 border border-amber-500/20 p-3.5">
              <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                3. Ocak–Şubat 2027 Dönüm Noktası: B Sınıfı Ehliyet (6506)
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                <strong>Merkezi Atama:</strong> Evraklar aylar sonra istense bile sürücü belgesi{' '}
                <strong>24 Aralık 2026 23:59</strong> itibarıyla tescil edilmiş olmalıdır.{' '}
                <strong>Kamu İlanları (4/B):</strong> Aksi yazmadıkça bağlayıcı tarih{' '}
                <strong>son başvuru günüdür</strong>. <em>Kurs sertifikası geçersizdir</em>; ancak
                Ocak 2027’de Nüfus’tan alınacak barkodlu <strong>Geçici Sürücü Belgesi</strong>{' '}
                plastik kart gelmeden de geçerlidir!
              </p>
            </div>
          </div>
        </div>

        {/* En Uygun Aktif İlanlar */}
        <div className="lg:col-span-2 rounded-2xl bg-slate-900/90 border border-slate-800 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-base text-white">Öne Çıkan P94 Fırsatları</h3>
              <button
                onClick={() => onNavigate('kamu')}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                Tümünü Gör →
              </button>
            </div>

            <div className="space-y-2.5">
              {enIyiIlanlar.slice(0, 4).map(({ ilan, skor }) => (
                <div
                  key={ilan.id}
                  className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 hover:border-slate-700 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
                      Uyum %{skor}
                    </span>
                    <span className="text-[11px] text-slate-400">Son: {ilan.sonBasvuruTarihi}</span>
                  </div>
                  <div className="font-semibold text-xs text-white mt-1.5 line-clamp-2">
                    {ilan.baslik}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 flex items-center justify-between">
                    <span className="truncate">{ilan.kurum}</span>
                    <a
                      href={ilan.basvuruUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-400 hover:underline shrink-0 ml-2 font-medium"
                    >
                      Başvur ↗
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-400">
            Resmi başvurular güvenlik gereği her zaman e-Devlet / ÖSYM AİS / Kariyer Kapısı ekranından
            sizin onayınızla tamamlanır.
          </div>
        </div>
      </section>
    </div>
  );
}
