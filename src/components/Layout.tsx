import type { ReactNode } from 'react';
import {
  Bell,
  Briefcase,
  ClipboardCheck,
  Compass,
  LayoutDashboard,
  MapPin,
  ShieldCheck,
  UserCog,
} from 'lucide-react';

export type ActiveTab = 'dashboard' | 'merkezi' | 'kamu' | 'rehber' | 'basvuru' | 'profil';

interface LayoutProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  tercihSayisi: number;
  uygunIlanSayisi: number;
  acilUyariSayisi: number;
  bEhliyetAktif: boolean;
  children: ReactNode;
}

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Genel Bakış', shortLabel: 'Özet', icon: LayoutDashboard },
  { id: 'merkezi', label: 'Merkezi Atama (2026/2)', shortLabel: 'Merkezi', icon: Compass },
  { id: 'kamu', label: 'Kamu Alımları', shortLabel: 'İlanlar', icon: Briefcase },
  { id: 'rehber', label: 'Meslek & 81 İl Rehberi', shortLabel: 'Rehber', icon: MapPin },
  { id: 'basvuru', label: 'Başvuru & Belgeler', shortLabel: 'Başvuru', icon: ClipboardCheck },
  { id: 'profil', label: 'Profil & Bildirim', shortLabel: 'Profil', icon: UserCog },
];

export function Layout({
  activeTab,
  onTabChange,
  tercihSayisi,
  uygunIlanSayisi,
  acilUyariSayisi,
  bEhliyetAktif,
  children,
}: LayoutProps) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Masaüstü Sol Menü */}
      <aside className="no-print hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-900/90 border-r border-slate-800/80 backdrop-blur-xl">
        <div className="p-6 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-slate-950 font-extrabold text-sm shadow-lg shadow-emerald-500/20">
              P94
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight text-white">KPSS Atanma Merkezi</h1>
              <p className="text-xs text-emerald-400 font-medium">81,90 Puan • Kod 2001</p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-950/70 border border-slate-800 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              B Ehliyet (6506)
            </span>
            <span
              className={`px-2 py-0.5 rounded-full font-semibold ${
                bEhliyetAktif
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {bEhliyetAktif ? 'Aktif' : 'Şub 2027'}
            </span>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.id === 'merkezi' && tercihSayisi > 0 && (
                  <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-emerald-500 text-slate-950">
                    {tercihSayisi}/30
                  </span>
                )}
                {item.id === 'kamu' && uygunIlanSayisi > 0 && (
                  <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-sky-500/20 text-sky-300">
                    {uygunIlanSayisi}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 text-xs text-slate-400 space-y-2">
          <div className="flex items-center justify-between">
            <span>Resmi Başvuru Kanalları</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <a
              href="https://ais.osym.gov.tr"
              target="_blank"
              rel="noreferrer"
              className="text-center py-2 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition"
            >
              ÖSYM AİS ↗
            </a>
            <a
              href="https://kariyerkapisi.gov.tr/isealim"
              target="_blank"
              rel="noreferrer"
              className="text-center py-2 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition"
            >
              Kariyer Kapısı ↗
            </a>
          </div>
        </div>
      </aside>

      {/* Mobil Üst Bar */}
      <header className="no-print lg:hidden sticky top-0 z-30 bg-slate-900/95 backdrop-blur-lg border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-slate-950 font-extrabold text-xs">
            P94
          </div>
          <div>
            <div className="font-bold text-sm text-white leading-tight">KPSS Atanma Merkezi</div>
            <div className="text-[11px] text-emerald-400 font-medium">
              81,90 • 2001 • {bEhliyetAktif ? 'B Ehliyet Aktif' : 'B Ehliyet Korumalı'}
            </div>
          </div>
        </div>
        <button
          onClick={() => onTabChange('profil')}
          className="relative p-2 rounded-xl bg-slate-800 text-slate-200"
          aria-label="Bildirimler ve Profil"
        >
          <Bell className="w-4 h-4" />
          {acilUyariSayisi > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
              {acilUyariSayisi}
            </span>
          )}
        </button>
      </header>

      {/* Ana İçerik Alanı */}
      <main className="flex-1 lg:pl-72 pb-24 lg:pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-8">{children}</div>
      </main>

      {/* Mobil Alt Navigasyon */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-slate-900/95 backdrop-blur-xl border-t border-slate-800 pb-safe">
        <div className="grid grid-cols-6 px-0.5 pt-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                  isActive ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium mt-0.5">{item.shortLabel}</span>
                {item.id === 'merkezi' && tercihSayisi > 0 && (
                  <span className="absolute top-0.5 right-3 px-1.5 text-[9px] font-bold rounded-full bg-emerald-500 text-slate-950">
                    {tercihSayisi}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
