import { useCallback, useEffect, useState } from 'react';
import type {
  AdayProfili,
  AppState,
  BasvuruAsamasi,
  BasvuruKaydi,
  BelgeItem,
  GistSyncConfig,
  KamuIlani,
  MerkeziAtamaVerisi,
} from '../types/kpss';

const STORAGE_KEY = 'kpss_atanma_merkezi_state_v1';

export const DEFAULT_BELGELER: BelgeItem[] = [
  {
    id: 'belge-kpss',
    ad: '2026 KPSS Ortaöğretim (P94) Sonuç Belgesi',
    aciklama: 'ÖSYM AİS üzerinden doğrulama kodlu PDF indirip saklayın (81,90 puan).',
    kaynak: 'https://ais.osym.gov.tr',
    hazir: false,
    zorunlu: true,
  },
  {
    id: 'belge-mezuniyet',
    ad: 'Lise Mezuniyet Belgesi (Barkodlu e-Devlet PDF)',
    aciklama: 'Açık Öğretim Lisesi mezuniyet belgenizin e-Devlet/MEB sisteminde güncel olduğunu doğrulayın.',
    kaynak: 'https://www.turkiye.gov.tr/milli-egitim-lise-mezuniyet-belgesi-sorgulama',
    hazir: false,
    zorunlu: true,
  },
  {
    id: 'belge-adli-sicil',
    ad: 'Adli Sicil Kaydı (Resmi Kurum İçin)',
    aciklama: 'Kariyer Kapısı 4/B başvurularında sık istenir; son 30 gün içinde alınmış olmalıdır.',
    kaynak: 'https://www.turkiye.gov.tr/adli-sicil-kaydi',
    hazir: false,
    gecerlilikGun: 30,
    zorunlu: true,
  },
  {
    id: 'belge-ikametgah',
    ad: 'Yerleşim Yeri (İkametgah) Belgesi',
    aciklama: 'e-Devlet barkodlu PDF; bazı kurumlar il/bölge bazlı ikamet şartı arayabilir.',
    kaynak: 'https://www.turkiye.gov.tr/nvi-yerlesim-yeri-ve-diger-adres-belgesi-sorgulama',
    hazir: false,
    gecerlilikGun: 30,
    zorunlu: true,
  },
  {
    id: 'belge-foto',
    ad: 'Biyometrik Vesikalık Fotoğraf (Dijital + Basılı)',
    aciklama: 'ÖSYM AİS profil fotoğrafınızın güncel olması ve Kariyer Kapısı için dijital kopya.',
    kaynak: 'https://ais.osym.gov.tr',
    hazir: false,
    zorunlu: true,
  },
  {
    id: 'belge-sgk',
    ad: 'SGK Tescil ve Hizmet Dökümü (Barkodlu)',
    aciklama: 'Bazı 4/B destek personeli ilanlarında çalışma geçmişi kontrolü için istenir.',
    kaynak: 'https://www.turkiye.gov.tr/sgk-tescil-ve-hizmet-dokumu',
    hazir: false,
    zorunlu: false,
  },
  {
    id: 'belge-askerlik',
    ad: 'Askerlik Durum Belgesi (Erkek Adaylar İçin)',
    aciklama: 'Terhis, muaf veya tecilli durumunu gösteren barkodlu e-Devlet belgesi.',
    kaynak: 'https://www.turkiye.gov.tr/mill-savunma-askerlik-durum-belgesi-sorgulama',
    hazir: false,
    zorunlu: false,
  },
  {
    id: 'belge-ehliyet-b',
    ad: 'B Sınıfı Sürücü Belgesi (Kod: 6506) — Planlanan',
    aciklama:
      'Ocak 2027 direksiyon sınavı sonrası Ocak–Şubat 2027’de çıkacak. Belge elinize geçince Profil ekranından 6506 kodunu aktif edin!',
    kaynak: 'https://www.turkiye.gov.tr/nvi-surucu-belgesi-bilgileri-sorgulama',
    hazir: false,
    planlananTarih: '2027-02-01',
    zorunlu: false,
  },
];

export const DEFAULT_PROFIL: AdayProfili = {
  adSoyad: 'KPSS Adayı',
  puanTuru: 'KPSSP94',
  puan: 81.9,
  mezuniyetKodu: '2001',
  cinsiyet: 'belirtilmedi',
  dogumYili: null,
  aktifNitelikKodlari: ['2001'],
  planlananNitelikler: [
    {
      kod: '6506',
      ad: 'B Sınıfı Sürücü Belgesi',
      tahminiTarih: '2027-02-01',
      aktifEdildi: false,
    },
  ],
  kabulEdilenCalismaKosullari: {
    vardiya: true,
    temizlikDestek: true,
    tehlikeliIs: false,
  },
  tercihEdilenIller: [],
  oncelikliIlSabitle: true,
  kiraTipiTercihi: '1+1',
  ekAylikGider: 0,
  mulakatsizOncelik: true,
  bildirimEmail: '',
};

export const DEFAULT_STATE: AppState = {
  profil: DEFAULT_PROFIL,
  tercihSepeti: [],
  onaylananKosulKadrolari: [],
  basvurular: [
    {
      id: 'basvuru-kpss-2026-2',
      ilanId: 'osym-kpss-2026-2',
      baslik: 'KPSS-2026/2 Merkezi Yerleştirme (30 Tercih)',
      kurum: 'ÖSYM AİS',
      basvuruUrl: 'https://ais.osym.gov.tr',
      sonBasvuruTarihi: '2026-12-24',
      asama: 'belge_hazirlaniyor',
      takipNo: '',
      notlar: 'ÖSYM Tablo-1’i indirip uygulamaya yükle, 2001 kadrolarını filtrele, 6506 (B ehliyet) olanları kesinlikle çıkarma!',
      eklenmeTarihi: '2026-12-20',
      guncellenmeTarihi: '2026-12-20',
    },
  ],
  belgeler: DEFAULT_BELGELER,
  manuelIlanlar: [],
  ozelMerkeziVeri: null,
  gistSync: {
    token: '',
    gistId: '',
  },
  bildirimIzni: false,
};

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      profil: {
        ...DEFAULT_PROFIL,
        ...(parsed.profil ?? {}),
        kabulEdilenCalismaKosullari: {
          ...DEFAULT_PROFIL.kabulEdilenCalismaKosullari,
          ...(parsed.profil?.kabulEdilenCalismaKosullari ?? {}),
        },
        planlananNitelikler:
          parsed.profil?.planlananNitelikler && parsed.profil.planlananNitelikler.length > 0
            ? parsed.profil.planlananNitelikler
            : DEFAULT_PROFIL.planlananNitelikler,
      },
      belgeler:
        parsed.belgeler && parsed.belgeler.length > 0 ? parsed.belgeler : DEFAULT_BELGELER,
      gistSync: {
        ...DEFAULT_STATE.gistSync,
        ...(parsed.gistSync ?? {}),
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useAppState() {
  const [state, setState] = useState<AppState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Depolama kotası aşılırsa sessizce geç
    }
  }, [state]);

  const updateProfil = useCallback((patch: Partial<AdayProfili>) => {
    setState((prev) => ({
      ...prev,
      profil: { ...prev.profil, ...patch },
    }));
  }, []);

  const toggleBEhliyetAktif = useCallback((aktif: boolean) => {
    setState((prev) => ({
      ...prev,
      profil: {
        ...prev.profil,
        planlananNitelikler: prev.profil.planlananNitelikler.map((p) =>
          p.kod === '6506' ? { ...p, aktifEdildi: aktif } : p
        ),
      },
      belgeler: prev.belgeler.map((b) =>
        b.id === 'belge-ehliyet-b'
          ? { ...b, hazir: aktif, sonGuncelleme: aktif ? new Date().toISOString().slice(0, 10) : b.sonGuncelleme }
          : b
      ),
    }));
  }, []);

  const toggleTercihSepeti = useCallback((kadroKodu: string) => {
    setState((prev) => {
      const exists = prev.tercihSepeti.includes(kadroKodu);
      if (exists) {
        return {
          ...prev,
          tercihSepeti: prev.tercihSepeti.filter((k) => k !== kadroKodu),
        };
      }
      if (prev.tercihSepeti.length >= 30) {
        return prev;
      }
      return {
        ...prev,
        tercihSepeti: [...prev.tercihSepeti, kadroKodu],
      };
    });
  }, []);

  const moveTercih = useCallback((kadroKodu: string, direction: 'up' | 'down') => {
    setState((prev) => {
      const list = [...prev.tercihSepeti];
      const idx = list.indexOf(kadroKodu);
      if (idx === -1) return prev;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, tercihSepeti: list };
    });
  }, []);

  const clearTercihSepeti = useCallback(() => {
    setState((prev) => ({ ...prev, tercihSepeti: [] }));
  }, []);

  const addOrUpdateBasvuru = useCallback((ilan: KamuIlani, asama: BasvuruAsamasi = 'incelenecek') => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => {
      const existing = prev.basvurular.find((b) => b.ilanId === ilan.id);
      if (existing) {
        return {
          ...prev,
          basvurular: prev.basvurular.map((b) =>
            b.ilanId === ilan.id ? { ...b, asama, guncellenmeTarihi: today } : b
          ),
        };
      }
      const yeni: BasvuruKaydi = {
        id: `basvuru-${Date.now()}`,
        ilanId: ilan.id,
        baslik: ilan.baslik,
        kurum: ilan.kurum,
        basvuruUrl: ilan.basvuruUrl,
        sonBasvuruTarihi: ilan.sonBasvuruTarihi,
        asama,
        takipNo: '',
        notlar: '',
        eklenmeTarihi: today,
        guncellenmeTarihi: today,
      };
      return { ...prev, basvurular: [yeni, ...prev.basvurular] };
    });
  }, []);

  const updateBasvuru = useCallback((id: string, patch: Partial<BasvuruKaydi>) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      basvurular: prev.basvurular.map((b) =>
        b.id === id ? { ...b, ...patch, guncellenmeTarihi: today } : b
      ),
    }));
  }, []);

  const removeBasvuru = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      basvurular: prev.basvurular.filter((b) => b.id !== id),
    }));
  }, []);

  const toggleBelge = useCallback((id: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      belgeler: prev.belgeler.map((b) =>
        b.id === id
          ? { ...b, hazir: !b.hazir, sonGuncelleme: !b.hazir ? today : b.sonGuncelleme }
          : b
      ),
    }));
  }, []);

  const addManuelIlan = useCallback((ilan: KamuIlani) => {
    setState((prev) => ({
      ...prev,
      manuelIlanlar: [ilan, ...prev.manuelIlanlar],
    }));
  }, []);

  const removeManuelIlan = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      manuelIlanlar: prev.manuelIlanlar.filter((i) => i.id !== id),
    }));
  }, []);

  const setOzelMerkeziVeri = useCallback((veri: MerkeziAtamaVerisi | null) => {
    setState((prev) => ({ ...prev, ozelMerkeziVeri: veri }));
  }, []);

  const updateGistSync = useCallback((patch: Partial<GistSyncConfig>) => {
    setState((prev) => ({
      ...prev,
      gistSync: { ...prev.gistSync, ...patch },
    }));
  }, []);

  const replaceImportedState = useCallback((imported: Partial<AppState>) => {
    setState((prev) => ({
      ...prev,
      ...imported,
      gistSync: prev.gistSync, // Yerel token bilgisini koru
    }));
  }, []);

  return {
    state,
    updateProfil,
    toggleBEhliyetAktif,
    toggleTercihSepeti,
    moveTercih,
    clearTercihSepeti,
    addOrUpdateBasvuru,
    updateBasvuru,
    removeBasvuru,
    toggleBelge,
    addManuelIlan,
    removeManuelIlan,
    setOzelMerkeziVeri,
    updateGistSync,
    replaceImportedState,
  };
}
