import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  GunlukAnalizRaporu,
  IlYasamBilgisi,
  KamuIlani,
  MerkeziAtamaVerisi,
  MeslekBilgisi,
  TaramaMeta,
} from './types/kpss';
import {
  degerlendirKamuIlani,
  degerlendirMerkeziKadro,
  type NitelikSozlugu,
} from './engine/eligibility';
import { isOncelikliIl } from './engine/lifestyle';
import { useAppState } from './hooks/useAppState';
import { useNotifications } from './hooks/useNotifications';
import { Layout, type ActiveTab } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { MerkeziAtamaModule } from './components/MerkeziAtamaModule';
import { KamuAlimlariModule } from './components/KamuAlimlariModule';
import { MeslekIlRehberiModule } from './components/MeslekIlRehberiModule';
import { BasvuruTakipModule } from './components/BasvuruTakipModule';
import { ProfilAyarlarModule } from './components/ProfilAyarlarModule';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [sozluk, setSozluk] = useState<NitelikSozlugu>({});
  const [ornekMerkezi, setOrnekMerkezi] = useState<MerkeziAtamaVerisi>({
    donem: 'KPSS-2026/2',
    sonBasvuruTarihi: '2026-12-24T23:59:00+03:00',
    ornekVeri: true,
    kadrolar: [],
  });
  const [remoteIlanlar, setRemoteIlanlar] = useState<KamuIlani[]>([]);
  const [meta, setMeta] = useState<TaramaMeta | null>(null);
  const [meslekler, setMeslekler] = useState<MeslekBilgisi[]>([]);
  const [iller, setIller] = useState<IlYasamBilgisi[]>([]);
  const [gunlukAnaliz, setGunlukAnaliz] = useState<GunlukAnalizRaporu | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const {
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
  } = useAppState();

  const loadDataFiles = useCallback(async () => {
    setRefreshing(true);
    try {
      const bust = `?t=${Date.now()}`;
      const [sozlukRes, merkeziRes, ilanRes, metaRes, meslekRes, illerRes, analizRes] =
        await Promise.all([
          fetch(`./data/nitelik-kodlari.json${bust}`),
          fetch(`./data/kpss-2026-2-ornek.json${bust}`),
          fetch(`./data/ilanlar.json${bust}`),
          fetch(`./data/meta.json${bust}`),
          fetch(`./data/meslekler.json${bust}`),
          fetch(`./data/iller-yasam.json${bust}`),
          fetch(`./data/gunluk-analiz.json${bust}`),
        ]);

      if (sozlukRes.ok) setSozluk((await sozlukRes.json()) as NitelikSozlugu);
      if (merkeziRes.ok) setOrnekMerkezi((await merkeziRes.json()) as MerkeziAtamaVerisi);
      if (ilanRes.ok) setRemoteIlanlar((await ilanRes.json()) as KamuIlani[]);
      if (metaRes.ok) setMeta((await metaRes.json()) as TaramaMeta);
      if (meslekRes.ok) setMeslekler((await meslekRes.json()) as MeslekBilgisi[]);
      if (illerRes.ok) setIller((await illerRes.json()) as IlYasamBilgisi[]);
      if (analizRes.ok) setGunlukAnaliz((await analizRes.json()) as GunlukAnalizRaporu);
    } catch {
      // Offline modda PWA önbelleği devreye girer
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDataFiles();
  }, [loadDataFiles]);

  const aktifMerkeziVeri = state.ozelMerkeziVeri ?? ornekMerkezi;

  const tumIlanlar = useMemo(() => {
    return [...state.manuelIlanlar, ...remoteIlanlar];
  }, [state.manuelIlanlar, remoteIlanlar]);

  const { permission, alerts, requestDesktopPermission, sendTestDesktopNotification } =
    useNotifications(tumIlanlar, state.basvurular);

  const merkeziOzet = useMemo(() => {
    let uygun = 0;
    let ehliyetle = 0;
    for (const k of aktifMerkeziVeri.kadrolar) {
      const res = degerlendirMerkeziKadro(
        k,
        state.profil,
        sozluk,
        aktifMerkeziVeri.sonBasvuruTarihi
      );
      if (res.durum === 'uygun' || res.durum === 'kosullu_kontrol') uygun++;
      else if (res.durum === 'gelecekte_uygun') ehliyetle++;
    }
    return { uygun, ehliyetle };
  }, [aktifMerkeziVeri, state.profil, sozluk]);

  const kamuOzet = useMemo(() => {
    const scored = tumIlanlar.map((ilan) => ({
      ilan,
      sonuc: degerlendirKamuIlani(ilan, state.profil, sozluk),
      oncelikli: isOncelikliIl(ilan.sehirler, state.profil.tercihEdilenIller),
    }));
    const uygunlar = scored
      .filter((x) => x.sonuc.durum === 'uygun' || x.sonuc.durum === 'kosullu_kontrol')
      .sort((a, b) => {
        if (state.profil.oncelikliIlSabitle && a.oncelikli !== b.oncelikli) {
          return a.oncelikli ? -1 : 1;
        }
        return b.sonuc.uyumSkoru - a.sonuc.uyumSkoru;
      });
    const ehliyetle = scored.filter((x) => x.sonuc.durum === 'gelecekte_uygun').length;
    const oncelikliSayisi = uygunlar.filter((x) => x.oncelikli).length;
    return {
      uygunSayisi: uygunlar.length,
      oncelikliSayisi,
      ehliyetle,
      enIyiler: uygunlar.map((x) => ({ ilan: x.ilan, skor: x.sonuc.uyumSkoru })),
    };
  }, [tumIlanlar, state.profil, sozluk]);

  const bEhliyetAktif = Boolean(
    state.profil.planlananNitelikler.find((p) => p.kod === '6506')?.aktifEdildi
  );

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      tercihSayisi={state.tercihSepeti.length}
      uygunIlanSayisi={kamuOzet.uygunSayisi}
      acilUyariSayisi={alerts.filter((a) => a.tip === 'acil').length}
      bEhliyetAktif={bEhliyetAktif}
    >
      {activeTab === 'dashboard' && (
        <Dashboard
          profil={state.profil}
          tercihSayisi={state.tercihSepeti.length}
          uygunMerkeziSayisi={merkeziOzet.uygun}
          ehliyetleAcilacakSayisi={merkeziOzet.ehliyetle + kamuOzet.ehliyetle}
          uygunKamuSayisi={kamuOzet.uygunSayisi}
          oncelikliIlIlanSayisi={kamuOzet.oncelikliSayisi}
          gunlukAnaliz={gunlukAnaliz}
          basvurular={state.basvurular}
          belgeler={state.belgeler}
          alerts={alerts}
          enIyiIlanlar={kamuOzet.enIyiler}
          onNavigate={setActiveTab}
          onRequestNotifications={requestDesktopPermission}
          notificationPermission={permission}
        />
      )}

      {activeTab === 'merkezi' && (
        <MerkeziAtamaModule
          veri={aktifMerkeziVeri}
          isOzelVeri={Boolean(state.ozelMerkeziVeri)}
          profil={state.profil}
          sozluk={sozluk}
          meslekler={meslekler}
          iller={iller}
          tercihSepeti={state.tercihSepeti}
          onToggleTercih={toggleTercihSepeti}
          onMoveTercih={moveTercih}
          onClearTercih={clearTercihSepeti}
          onImportVeri={setOzelMerkeziVeri}
          onUpdateProfil={updateProfil}
        />
      )}

      {activeTab === 'kamu' && (
        <KamuAlimlariModule
          ilanlar={tumIlanlar}
          meta={meta}
          gunlukAnaliz={gunlukAnaliz}
          profil={state.profil}
          sozluk={sozluk}
          meslekler={meslekler}
          iller={iller}
          basvurular={state.basvurular}
          onTrackIlan={(ilan) => addOrUpdateBasvuru(ilan, 'incelenecek')}
          onAddManuelIlan={addManuelIlan}
          onRemoveManuelIlan={removeManuelIlan}
          onRefreshData={loadDataFiles}
          onUpdateProfil={updateProfil}
          refreshing={refreshing}
        />
      )}

      {activeTab === 'rehber' && (
        <MeslekIlRehberiModule
          meslekler={meslekler}
          iller={iller}
          profil={state.profil}
          onUpdateProfil={updateProfil}
        />
      )}

      {activeTab === 'basvuru' && (
        <BasvuruTakipModule
          basvurular={state.basvurular}
          belgeler={state.belgeler}
          onUpdateBasvuru={updateBasvuru}
          onRemoveBasvuru={removeBasvuru}
          onToggleBelge={toggleBelge}
        />
      )}

      {activeTab === 'profil' && (
        <ProfilAyarlarModule
          state={state}
          iller={iller}
          onUpdateProfil={updateProfil}
          onToggleBEhliyet={toggleBEhliyetAktif}
          onUpdateGist={updateGistSync}
          onImportState={replaceImportedState}
          notificationPermission={permission}
          onRequestNotifications={requestDesktopPermission}
          onTestNotification={sendTestDesktopNotification}
        />
      )}
    </Layout>
  );
}
