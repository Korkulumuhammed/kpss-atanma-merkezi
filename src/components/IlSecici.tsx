import { useMemo, useState } from 'react';
import { MapPin, Pin, Plus, Search, Star, X } from 'lucide-react';
import type { IlYasamBilgisi } from '../types/kpss';
import { normalizeIlAdi } from '../engine/lifestyle';

interface IlSeciciProps {
  iller: IlYasamBilgisi[];
  seciliIller: string[];
  onChangeIller: (next: string[]) => void;
  oncelikliIlSabitle?: boolean;
  onToggleSabitle?: (val: boolean) => void;
  compact?: boolean;
}

export function IlSecici({
  iller,
  seciliIller,
  onChangeIller,
  oncelikliIlSabitle,
  onToggleSabitle,
  compact = false,
}: IlSeciciProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const selectedNormSet = useMemo(
    () => new Set(seciliIller.map(normalizeIlAdi)),
    [seciliIller]
  );

  const suggestions = useMemo(() => {
    const q = normalizeIlAdi(query);
    return iller
      .filter((i) => !selectedNormSet.has(normalizeIlAdi(i.il)))
      .filter((i) => !q || normalizeIlAdi(i.il).includes(q) || i.plaka.includes(q))
      .slice(0, compact ? 8 : 12);
  }, [iller, query, selectedNormSet, compact]);

  const addIl = (ilAdi: string) => {
    if (selectedNormSet.has(normalizeIlAdi(ilAdi))) return;
    onChangeIller([...seciliIller, ilAdi]);
    setQuery('');
  };

  const removeIl = (ilAdi: string) => {
    onChangeIller(seciliIller.filter((s) => normalizeIlAdi(s) !== normalizeIlAdi(ilAdi)));
  };

  return (
    <div
      className={`rounded-2xl bg-slate-950/70 border border-slate-800 ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
          Öncelikli İllerim ({seciliIller.length > 0 ? seciliIller.length : 'Tüm Türkiye'})
        </div>
        {onToggleSabitle !== undefined && oncelikliIlSabitle !== undefined && (
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={oncelikliIlSabitle}
              onChange={(e) => onToggleSabitle(e.target.checked)}
              className="rounded"
            />
            <Pin className="w-3 h-3 text-emerald-400" />
            Öncelikli illerimi hep en üste sabitle
          </label>
        )}
      </div>

      {/* Seçili il rozetleri */}
      {seciliIller.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {seciliIller.map((il) => (
            <span
              key={il}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-200 text-[11px] font-semibold"
            >
              <MapPin className="w-3 h-3" />
              {il}
              <button
                type="button"
                onClick={() => removeIl(il)}
                className="ml-0.5 hover:text-white cursor-pointer"
                aria-label={`${il} ilini kaldır`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => onChangeIller([])}
            className="text-[11px] text-slate-400 hover:text-rose-300 px-2 py-1 cursor-pointer"
          >
            Tümünü temizle
          </button>
        </div>
      )}

      {/* Arama ve ekleme */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="İl ara ve ekle (ör. Ankara, İzmir, Kars, 06)..."
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
        />
        {open && suggestions.length > 0 && (
          <div className="absolute z-30 left-0 right-0 mt-1.5 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl max-h-56 overflow-y-auto p-1.5 grid grid-cols-2 sm:grid-cols-3 gap-1">
            {suggestions.map((il) => (
              <button
                key={il.plaka}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  addIl(il.il);
                }}
                className="flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-xs text-slate-200 hover:bg-emerald-500/20 hover:text-emerald-200 transition cursor-pointer"
              >
                <span className="truncate">
                  <span className="text-slate-500 font-mono mr-1.5">{il.plaka}</span>
                  {il.il}
                </span>
                <Plus className="w-3 h-3 shrink-0 opacity-70" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
