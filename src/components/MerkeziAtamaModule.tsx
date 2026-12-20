import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Car,
  Check,
  ClipboardCopy,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AdayProfili,
  IlYasamBilgisi,
  MerkeziAtamaVerisi,
  MerkeziKadro,
  MeslekBilgisi,
  UygunlukDurumu,
} from '../types/kpss';
import { degerlendirMerkeziKadro, type NitelikSozlugu } from '../engine/eligibility';
import {
  findIlYasam,
  formatTL,
  hesaplaGecimAnalizi,
  isOncelikliIl,
  matchMeslek,
} from '../engine/lifestyle';
import { hesaplaMerkeziStrateji } from '../engine/scoring';
import { parseExcelOrCsvFile, parsePastedText, parsePdfFile } from '../engine/tableParser';
import { IlSecici } from './IlSecici';

const OFFICIAL_OSYM_GUIDE_URL =
  'https://osym.gov.tr/kpss-20262-bazi-kamu-kurum-ve-kuruluslarinin-kadro-ve-pozisyonlarina-yerlestirme-yapmak-icin-tercih-kilavuzu-ve-tablolar';
const OFFICIAL_TABLO1_PDF_URL =
  'https://dokuman.osym.gov.tr/web/2026/12/tablo-1ortaogretim-mezunlarinin-tercihleri-arasinda-gosterebilecegi-kadro-ve-pozisyonlar-wc0ydr-16151005.pdf';
const OFFICIAL_OZEL_KOSULLAR_URL =
  'https://dokuman.osym.gov.tr/web/2026/12/ozel-kosullar-5mwc6p-16151653.pdf';
const OFFICIAL_NITELIK_URL =
  'https://dokuman.osym.gov.tr/web/2026/12/ortaogretim-mezunlari-cin-nitelik-kodlari-0a88qq-16151653.pdf';

interface MerkeziAtamaModuleProps {
  veri: MerkeziAtamaVerisi;
  isOzelVeri: boolean;
  profil: AdayProfili;
  sozluk: NitelikSozlugu;
  meslekler: MeslekBilgisi[];
  iller: IlYasamBilgisi[];
  tercihSepeti: string[];
  onToggleTercih: (kadroKodu: string) => void;
  onMoveTercih: (kadroKodu: string, dir: 'up' | 'down') => void;
  onClearTercih: () => void;
  onImportVeri: (veri: MerkeziAtamaVerisi | null) => void;
  onUpdateProfil: (patch: Partial<AdayProfili>) => void;
}

type FilterMode =
  | 'uygun_ve_kosullu'
  | 'oncelikli_il'
  | 'uygun'
  | 'gelecekte_uygun'
  | 'uygun_degil'
  | 'tumu';
type SortMode = 'strateji' | 'birikim' | 'kontenjan' | 'taban';

export function MerkeziAtamaModule({
  veri,
  isOzelVeri,
  profil,
  sozluk,
  meslekler,
  iller,
  tercihSepeti,
  onToggleTercih,
  onMoveTercih,
  onClearTercih,
  onImportVeri,
  onUpdateProfil,
}: MerkeziAtamaModuleProps) {
  const [filterMode, setFilterMode] = useState<FilterMode>('uygun_ve_kosullu');
  const [sortMode, setSortMode] = useState<SortMode>('strateji');
  const [search, setSearch] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const enriched = useMemo(() => {
    return veri.kadrolar.map((kadro) => {
      const uygunluk = degerlendirMerkeziKadro(kadro, profil, sozluk, veri.sonBasvuruTarihi);
      const strateji = hesaplaMerkeziStrateji(kadro, profil, uygunluk);
      const meslek = matchMeslek(kadro.unvan, kadro.kadroTipi, kadro.kurum, meslekler);
      const ilBilgi = findIlYasam(kadro.il, iller);
      const gecim =
        meslek && ilBilgi
          ? hesaplaGecimAnalizi(meslek, ilBilgi, profil.kiraTipiTercihi, profil.ekAylikGider)
          : null;
      const oncelikli = isOncelikliIl([kadro.il], profil.tercihEdilenIller);
      return { kadro, uygunluk, strateji, meslek, ilBilgi, gecim, oncelikli };
    });
  }, [veri, profil, sozluk, meslekler, iller]);

  const counts = useMemo(() => {
    const c: Record<UygunlukDurumu, number> = {
      uygun: 0,
      kosullu_kontrol: 0,
      gelecekte_uygun: 0,
      uygun_degil: 0,
    };
    let oncelikliUygun = 0;
    for (const item of enriched) {
      c[item.uygunluk.durum]++;
      if (
        item.oncelikli &&
        (item.uygunluk.durum === 'uygun' || item.uygunluk.durum === 'kosullu_kontrol')
      ) {
        oncelikliUygun++;
      }
    }
    return { ...c, oncelikliUygun };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return enriched
      .filter(({ kadro, uygunluk, oncelikli }) => {
        if (filterMode === 'uygun_ve_kosullu') {
          if (uygunluk.durum !== 'uygun' && uygunluk.durum !== 'kosullu_kontrol') return false;
        } else if (filterMode === 'oncelikli_il') {
          if (!oncelikli) return false;
        } else if (filterMode !== 'tumu' && uygunluk.durum !== filterMode) {
          return false;
        }
        if (!q) return true;
        return (
          kadro.kurum.toLocaleLowerCase('tr-TR').includes(q) ||
          kadro.unvan.toLocaleLowerCase('tr-TR').includes(q) ||
          kadro.il.toLocaleLowerCase('tr-TR').includes(q) ||
          kadro.kadroKodu.includes(q) ||
          kadro.nitelikKodlari.some((k) => k.includes(q))
        );
      })
      .sort((a, b) => {
        if (profil.oncelikliIlSabitle && a.oncelikli !== b.oncelikli) {
          return a.oncelikli ? -1 : 1;
        }
        if (sortMode === 'birikim') return (b.gecim?.netKalan ?? -999999) - (a.gecim?.netKalan ?? -999999);
        if (sortMode === 'kontenjan') return b.kadro.kontenjan - a.kadro.kontenjan;
        if (sortMode === 'taban') {
          return (a.kadro.gecmisTabanPuan ?? 999) - (b.kadro.gecmisTabanPuan ?? 999);
        }
        return b.strateji.stratejiPuani - a.strateji.stratejiPuani;
      });
  }, [enriched, filterMode, search, sortMode, profil.oncelikliIlSabitle]);

  const sepetDetaylari = useMemo(() => {
    const map = new Map<string, (typeof enriched)[number]>();
    for (const item of enriched) map.set(item.kadro.kadroKodu, item);
    return tercihSepeti
      .map((kod) => map.get(kod))
      .filter((x): x is (typeof enriched)[number] => Boolean(x));
  }, [enriched, tercihSepeti]);

  const handleFileUpload = async (file: File) => {
    try {
      const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
      setImportStatus(
        isPdf
          ? 'Resmi PDF okunuyor (tüm sayfalar ayrıştırılıyor, birkaç saniye sürebilir)...'
          : 'Dosya ayrıştırılıyor...'
      );
      const res = isPdf ? await parsePdfFile(file) : await parseExcelOrCsvFile(file);
      if (res.kadrolar.length === 0) {
        setImportStatus(res.uyarilar.join(' '));
        return;
      }
      const toplamKontenjan = res.kadrolar.reduce((acc, k) => acc + k.kontenjan, 0);
      onImportVeri({
        donem: `${veri.donem.replace(/\s*\(.*\)$/, '')} (${file.name})`,
        sonBasvuruTarihi: veri.sonBasvuruTarihi,
        ornekVeri: false,
        aciklama: `${file.name} dosyasından ${res.kadrolar.length} kadro satırı (${toplamKontenjan} kontenjan) yüklendi.`,
        kadrolar: res.kadrolar,
      });
      setImportStatus(
        `Başarılı! ${res.kadrolar.length} kadro satırı (${toplamKontenjan} kontenjan) yüklendi ve 2001/6506 kurallarıyla filtrelendi.`
      );
    } catch (err) {
      setImportStatus(`Dosya okuma hatası: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handlePasteImport = () => {
    const res = parsePastedText(pasteText);
    if (res.kadrolar.length === 0) {
      setImportStatus(res.uyarilar.join(' '));
      return;
    }
    onImportVeri({
      donem: `${veri.donem} (Yapıştırılan Tablo)`,
      sonBasvuruTarihi: veri.sonBasvuruTarihi,
      ornekVeri: false,
      aciklama: `Metinden ${res.kadrolar.length} kadro ayrıştırıldı.`,
      kadrolar: res.kadrolar,
    });
    setImportStatus(`Başarılı! ${res.kadrolar.length} kadro içe aktarıldı.`);
    setShowPasteBox(false);
    setPasteText('');
  };

  const handleCopyCodes = async () => {
    const lines = sepetDetaylari.map(
      (item, idx) =>
        `${idx + 1}. ${item.kadro.kadroKodu} — ${item.kadro.kurum} / ${item.kadro.unvan} (${item.kadro.il})`
    );
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const renderBadge = (kadro: MerkeziKadro, durum: UygunlukDurumu) => {
    if (durum === 'uygun') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
          ✓ Kesin Uygun
        </span>
      );
    }
    if (durum === 'kosullu_kontrol') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
          ! Şartı Kontrol Et
        </span>
      );
    }
    if (durum === 'gelecekte_uygun') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30 flex items-center gap-1">
          <Car className="w-3 h-3" /> Şubat 2027 (B Ehliyet)
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
        ✕ Başvurulamaz ({kadro.nitelikKodlari.join(', ')})
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Üst Başlık ve ÖSYM Tablo-1 Yükleme Alanı */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFileUpload(f);
        }}
        className={`no-print rounded-2xl bg-slate-900/90 border p-5 space-y-4 transition ${
          isDragging ? 'border-emerald-400 bg-emerald-950/20' : 'border-slate-800'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-extrabold text-white">{veri.donem} Merkezi Atama Robotu</h2>
              {veri.ornekVeri ? (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  ⚠ Örnek Simülasyon ({veri.kadrolar.length} kadro — Resmi Tablo-1 Değil)
                </span>
              ) : (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  ✓ Resmi Tablo-1 Yüklü ({veri.kadrolar.length} kadro •{' '}
                  {veri.kadrolar.reduce((acc, k) => acc + k.kontenjan, 0)} kontenjan)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1">
              ÖSYM’nin resmi <strong>KPSS-2026/2 Ortaöğretim Tablo-1 (.pdf / .xlsx / .csv)</strong>{' '}
              dosyasını buraya sürükleyip bırakın veya butonla seçin; sistem 2001 dışı kodları ve
              6506 B ehliyet kadrolarını otomatik ayıklasın.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
                e.target.value = '';
              }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Tablo-1 PDF / Excel / CSV Yükle
            </button>
            <button
              onClick={() => setShowPasteBox((v) => !v)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Metin Yapıştır
            </button>
            {isOzelVeri && (
              <button
                onClick={() => {
                  onImportVeri(null);
                  setImportStatus('Varsayılan KPSS-2026/2 örnek setine dönüldü.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Örneğe Dön
              </button>
            )}
          </div>
        </div>

        {/* Resmi ÖSYM Kılavuz & Ehliyet Yasal Tarih Rehberi */}
        {veri.ornekVeri && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-2.5 text-xs text-amber-100">
            <div className="font-bold text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Önemli: Şu an yalnızca {veri.kadrolar.length} simülasyon kadrosu gösteriliyor (resmi 568 kontenjanın tamamı değil).
            </div>
            <p className="text-slate-200 leading-relaxed">
              ÖSYM’nin <code>dokuman.osym.gov.tr</code> güvenlik duvarı otomatik indirmeyi engellediği
              için aşağıdaki resmi linke kendi tarayıcınızdan tıklayıp <strong>TABLO-1 PDF</strong>{' '}
              dosyasını indirin, sonra <strong>bu kutuya sürükleyip bırakın</strong> (tamamı
              saniyeler içinde yüklenir):
            </p>
            <div className="flex flex-wrap gap-2 pt-0.5">
              <a
                href={OFFICIAL_TABLO1_PDF_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition"
              >
                1. TABLO-1 Ortaöğretim PDF İndir
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={OFFICIAL_OSYM_GUIDE_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold border border-slate-700 transition"
              >
                Resmi Kılavuz Sayfası
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={OFFICIAL_NITELIK_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
              >
                Nitelik Kodları PDF
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={OFFICIAL_OZEL_KOSULLAR_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
              >
                Özel Koşullar PDF
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        )}

        <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 p-3.5 text-xs text-sky-100 flex items-start gap-2.5">
          <Car className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <strong>Ehliyet (6506) Yasal Tarih Kuralı:</strong> ÖSYM kılavuzuna göre sürücü belgesi{' '}
            <strong>tercih işlemlerinin son günü itibarıyla (24 Aralık 2026 23:59)</strong> tescil
            edilmiş olmalıdır; evraklar aylar sonra istense bile veriliş tarihi 25 Aralık veya
            sonrası ise atama iptal olur ve puan yanar. <em>(Kursun verdiği Sürücü Sertifikası
            geçersizdir; ancak Ocak 2027’de Nüfus’tan alınacak barkodlu Geçici Sürücü Belgesi tescil
            gününden itibaren geçerlidir.)</em>
          </div>
        </div>

        {showPasteBox && (
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3">
            <div className="text-xs text-slate-300 font-medium">
              ÖSYM kılavuz tablosundan veya Excel’den kopyaladığınız satırları aşağıya yapıştırın:
            </div>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={5}
              placeholder="Kadro Kodu&#9;Kurum&#9;Unvan&#9;İl&#9;Adet&#9;Nitelikler&#10;390110042&#9;MEB&#9;HİZMETLİ&#9;ŞIRNAK&#9;8&#9;2001 6262"
              className="w-full rounded-xl bg-slate-900 border border-slate-700 p-3 text-xs text-slate-100 font-mono focus:outline-none focus:border-emerald-500"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowPasteBox(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer"
              >
                İptal
              </button>
              <button
                onClick={handlePasteImport}
                className="px-4 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Satırları Ayrıştır
              </button>
            </div>
          </div>
        )}

        {importStatus && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs text-emerald-200">
            {importStatus}
          </div>
        )}
      </section>

      {/* Öncelikli İl Seçici */}
      <div className="no-print">
        <IlSecici
          iller={iller}
          seciliIller={profil.tercihEdilenIller}
          onChangeIller={(next) => onUpdateProfil({ tercihEdilenIller: next })}
          oncelikliIlSabitle={profil.oncelikliIlSabitle}
          onToggleSabitle={(val) => onUpdateProfil({ oncelikliIlSabitle: val })}
          compact
        />
      </div>

      {/* Ana Grid: Sol Kadro Listesi + Sağ 30 Tercih Sepeti */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Sol: Filtreler ve Kadrolar */}
        <div className="no-print xl:col-span-2 space-y-4">
          {/* Durum Sekmeleri */}
          <div className="flex flex-wrap gap-2">
            {[
              {
                id: 'uygun_ve_kosullu' as const,
                label: `Başvurabileceklerim (${counts.uygun + counts.kosullu_kontrol})`,
              },
              ...(profil.tercihEdilenIller.length > 0
                ? [
                    {
                      id: 'oncelikli_il' as const,
                      label: `⭐ Öncelikli İllerim (${counts.oncelikliUygun})`,
                    },
                  ]
                : []),
              { id: 'uygun' as const, label: `Kesin Uygun (${counts.uygun})` },
              {
                id: 'gelecekte_uygun' as const,
                label: `Şubat Sonrası B Ehliyet (${counts.gelecekte_uygun})`,
              },
              { id: 'uygun_degil' as const, label: `Elendi / Yasak (${counts.uygun_degil})` },
              { id: 'tumu' as const, label: `Tümü (${enriched.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterMode(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  filterMode === tab.id
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Arama & Sıralama */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Kurum, şehir, unvan, kadro kodu veya 2001/6262 ara..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3">
              <Filter className="w-4 h-4 text-slate-400 shrink-0" />
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="bg-transparent py-2.5 text-xs font-medium text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="strateji" className="bg-slate-900">
                  81,90 Atanma Şansına Göre
                </option>
                <option value="birikim" className="bg-slate-900">
                  Net Birikim (Maaş − Kira)
                </option>
                <option value="kontenjan" className="bg-slate-900">
                  Kontenjan (En Yüksek)
                </option>
                <option value="taban" className="bg-slate-900">
                  Geçmiş Taban (En Düşük)
                </option>
              </select>
            </div>
          </div>

          {/* Kadro Kartları */}
          <div className="space-y-3">
            {filtered.length === 0 ? (
              <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-8 text-center text-sm text-slate-400">
                Seçilen filtrede kadro bulunamadı.
              </div>
            ) : (
              filtered.map(({ kadro, uygunluk, strateji, meslek, ilBilgi, gecim, oncelikli }) => {
                const secili = tercihSepeti.includes(kadro.kadroKodu);
                const kilitli =
                  uygunluk.durum === 'uygun_degil' || uygunluk.durum === 'gelecekte_uygun';
                const acik = expandedCode === kadro.kadroKodu;

                return (
                  <article
                    key={kadro.kadroKodu}
                    className={`rounded-2xl border p-4 sm:p-5 transition ${
                      secili
                        ? 'bg-emerald-950/25 border-emerald-500/50'
                        : oncelikli
                        ? 'bg-amber-950/15 border-amber-500/40'
                        : kilitli
                        ? 'bg-slate-900/50 border-slate-800/80 opacity-90'
                        : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-200">
                            {kadro.kadroKodu}
                          </span>
                          {oncelikli && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              ⭐ Öncelikli İl
                            </span>
                          )}
                          {renderBadge(kadro, uygunluk.durum)}
                          {kadro.kadroTipi && (
                            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800/80 text-slate-300">
                              {kadro.kadroTipi}
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-sm sm:text-base text-white">{kadro.kurum}</h3>
                        <div className="text-xs text-slate-300 font-medium flex flex-wrap gap-x-3 gap-y-1">
                          <span>Unvan: {kadro.unvan}</span>
                          <span>
                            Konum: {kadro.il}
                            {kadro.ilce ? ` / ${kadro.ilce}` : ''}
                          </span>
                          <span className="text-emerald-400 font-bold">
                            Kontenjan: {kadro.kontenjan} kişi
                          </span>
                          {typeof kadro.gecmisTabanPuan === 'number' && (
                            <span
                              className={
                                profil.puan >= kadro.gecmisTabanPuan
                                  ? 'text-emerald-300 font-semibold'
                                  : 'text-amber-300'
                              }
                            >
                              Ref. Taban: {kadro.gecmisTabanPuan.toFixed(1)} (
                              {profil.puan - kadro.gecmisTabanPuan >= 0 ? '+' : ''}
                              {(profil.puan - kadro.gecmisTabanPuan).toFixed(1)})
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 flex sm:flex-col items-end gap-2">
                        {!kilitli && (
                          <div
                            className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                              strateji.olasilik === 'yuksek'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : strateji.olasilik === 'orta'
                                ? 'bg-sky-500/20 text-sky-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {strateji.etiket} • {strateji.stratejiPuani}/100
                          </div>
                        )}

                        {kilitli ? (
                          <button
                            disabled
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 text-rose-300 border border-rose-500/20 text-xs font-semibold cursor-not-allowed"
                            title="Puan yakma koruması aktif"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            Korumalı (Eklenemez)
                          </button>
                        ) : (
                          <button
                            onClick={() => onToggleTercih(kadro.kadroKodu)}
                            disabled={!secili && tercihSepeti.length >= 30}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                              secili
                                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                                : 'bg-slate-800 text-white hover:bg-emerald-500 hover:text-slate-950'
                            }`}
                          >
                            {secili ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Sepette (#{tercihSepeti.indexOf(kadro.kadroKodu) + 1})
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                Tercihe Ekle
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Nitelik Kodları Açıklamalı Rozetler */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {kadro.nitelikKodlari.map((kod) => {
                        const info = sozluk[kod];
                        const isRisk =
                          uygunluk.eksikKodlar.includes(kod) ||
                          uygunluk.planlananEksikKodlar.some((p) => p.kod === kod);
                        return (
                          <span
                            key={kod}
                            title={info?.aciklama || 'ÖSYM kılavuzundan kontrol ediniz.'}
                            className={`text-[11px] px-2 py-1 rounded-lg border ${
                              isRisk
                                ? 'bg-rose-500/15 border-rose-500/40 text-rose-200 font-semibold'
                                : 'bg-slate-950 border-slate-800 text-slate-300'
                            }`}
                          >
                            <strong>{kod}</strong>
                            {info ? ` · ${info.baslik}` : ''}
                          </span>
                        );
                      })}
                    </div>

                    {/* 2026 Maaş / İl Kirası / Net Birikim Mini Şeridi */}
                    {(meslek || ilBilgi) && (
                      <div className="mt-3 rounded-xl bg-slate-950/75 border border-slate-800/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-slate-300">
                          {meslek && (
                            <span>
                              💰 Maaş: <strong className="text-emerald-300">{formatTL(meslek.ortalamaNetMaas)}</strong>
                            </span>
                          )}
                          {gecim && ilBilgi && (
                            <>
                              <span>
                                🏠 {profil.kiraTipiTercihi} Kira: <strong className="text-amber-300">{formatTL(gecim.tahminiKira)}</strong>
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
                              <span className="text-slate-400">
                                Kalite: {ilBilgi.yasamKalitesiPuani}/100
                              </span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setExpandedCode(acik ? null : kadro.kadroKodu)}
                          className="text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
                        >
                          {acik ? 'Detayı Gizle ▲' : 'Meslek & İl Detayı ▼'}
                        </button>
                      </div>
                    )}

                    {/* Açılır Meslek Görevleri & İl Yaşam Detayı */}
                    {acik && (meslek || ilBilgi) && (
                      <div className="mt-2.5 rounded-xl bg-slate-950 border border-slate-800 p-3.5 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                        {meslek && (
                          <div className="space-y-1.5">
                            <div className="font-bold text-emerald-300">{meslek.ad}</div>
                            <div className="text-slate-400">{meslek.calismaDuzeni}</div>
                            <ul className="list-disc pl-4 space-y-0.5 text-slate-300">
                              {meslek.gunlukGorevler.slice(0, 3).map((g, i) => (
                                <li key={i}>{g}</li>
                              ))}
                            </ul>
                            <div className="text-slate-400 pt-1">
                              <strong className="text-slate-200">Tayin:</strong> {meslek.tayinNakilHakki}
                            </div>
                          </div>
                        )}
                        {ilBilgi && (
                          <div className="space-y-1.5">
                            <div className="font-bold text-amber-300">
                              {ilBilgi.il} ({ilBilgi.bolge}) — Yaşam Kalitesi {ilBilgi.yasamKalitesiPuani}/100
                            </div>
                            <div className="text-slate-300">{ilBilgi.memurIcinOzet}</div>
                            <div className="text-slate-400">
                              <strong className="text-slate-200">İklim:</strong> {ilBilgi.iklim}
                            </div>
                            <div className="text-slate-400">
                              <strong className="text-slate-200">Ulaşım:</strong> {ilBilgi.ulasimNotu}
                            </div>
                            <div className="text-slate-400">
                              <strong className="text-slate-200">Lojman:</strong> {ilBilgi.lojmanMisafirhane}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Uyarılar & Strateji Notu */}
                    {(uygunluk.puanYakmaRiski || uygunluk.uyarilar.length > 0 || kadro.ozelNot) && (
                      <div className="mt-3 pt-3 border-t border-slate-800/80 space-y-1.5 text-xs">
                        {uygunluk.puanYakmaRiski &&
                          uygunluk.nedenler.map((n, i) => (
                            <div key={i} className="flex items-start gap-1.5 text-rose-300 font-medium">
                              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                              <span>{n}</span>
                            </div>
                          ))}
                        {uygunluk.uyarilar.map((u, i) => (
                          <div key={i} className="flex items-start gap-1.5 text-amber-300">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{u}</span>
                          </div>
                        ))}
                        {kadro.ozelNot && <p className="text-slate-400">{kadro.ozelNot}</p>}
                        {!kilitli && <p className="text-emerald-400/90 font-medium">{strateji.tavsiye}</p>}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>

        {/* Sağ: 30 Tercih Sepeti ve ÖSYM AİS Çıktısı */}
        <aside className="rounded-2xl bg-slate-900/95 border border-slate-800 p-5 space-y-4 xl:sticky xl:top-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-base text-white">30 Tercih Listem</h3>
              <p className="text-xs text-slate-400">
                {sepetDetaylari.length}/30 kadro • Toplam{' '}
                {sepetDetaylari.reduce((acc, i) => acc + i.kadro.kontenjan, 0)} kontenjan
              </p>
            </div>
            {sepetDetaylari.length > 0 && (
              <button
                onClick={onClearTercih}
                className="no-print text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Temizle
              </button>
            )}
          </div>

          {sepetDetaylari.length === 0 ? (
            <div className="rounded-xl bg-slate-950/70 border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400 space-y-2">
              <p>Henüz tercih eklemediniz.</p>
              <p>
                Sol taraftan <strong>“Tercihe Ekle”</strong> diyerek en fazla 30 tercihinizi
                sıralayıp ÖSYM AİS’e tek tıkla aktarabilirsiniz.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {sepetDetaylari.map(({ kadro, strateji }, idx) => (
                  <div
                    key={kadro.kadroKodu}
                    className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 flex items-center gap-2.5"
                  >
                    <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[11px] font-bold text-emerald-300">
                        {kadro.kadroKodu}
                      </div>
                      <div className="text-xs font-semibold text-white truncate">{kadro.kurum}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {kadro.unvan} • {kadro.il} ({kadro.kontenjan} kişi • {strateji.etiket})
                      </div>
                    </div>
                    <div className="no-print flex flex-col gap-0.5 shrink-0">
                      <button
                        onClick={() => onMoveTercih(kadro.kadroKodu, 'up')}
                        disabled={idx === 0}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                        aria-label="Yukarı taşı"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => onMoveTercih(kadro.kadroKodu, 'down')}
                        disabled={idx === sepetDetaylari.length - 1}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-30 cursor-pointer"
                        aria-label="Aşağı taşı"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="no-print space-y-2 pt-2 border-t border-slate-800">
                <button
                  onClick={handleCopyCodes}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition cursor-pointer"
                >
                  <ClipboardCopy className="w-4 h-4" />
                  {copied ? 'Kadro Kodları Kopyalandı!' : 'ÖSYM AİS Kodlarını Kopyala'}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    PDF / Yazdır
                  </button>
                  <a
                    href="https://ais.osym.gov.tr"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 font-semibold text-xs border border-sky-500/30 transition"
                  >
                    ÖSYM AİS
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
