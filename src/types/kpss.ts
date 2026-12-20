export type NitelikKategorisi =
  | 'mezuniyet'
  | 'cinsiyet'
  | 'ehliyet'
  | 'sertifika'
  | 'calisma_kosulu'
  | 'ozel_sart';

export interface NitelikKoduBilgisi {
  kod: string;
  kategori: NitelikKategorisi;
  baslik: string;
  aciklama: string;
}

export interface PlanlananNitelik {
  kod: string;
  ad: string;
  tahminiTarih: string; // YYYY-MM-DD
  aktifEdildi: boolean;
}

export interface AdayProfili {
  adSoyad: string;
  puanTuru: 'KPSSP94';
  puan: number;
  mezuniyetKodu: string; // Varsayılan "2001"
  cinsiyet: 'belirtilmedi' | 'erkek' | 'kadin';
  dogumYili: number | null;
  aktifNitelikKodlari: string[];
  planlananNitelikler: PlanlananNitelik[];
  kabulEdilenCalismaKosullari: {
    vardiya: boolean;        // 7248, 7300
    temizlikDestek: boolean; // 6262
    tehlikeliIs: boolean;    // 7247
  };
  tercihEdilenIller: string[];
  oncelikliIlSabitle: boolean;
  kiraTipiTercihi: '1+1' | '2+1';
  ekAylikGider: number;
  mulakatsizOncelik: boolean;
  bildirimEmail: string;
}

export interface MeslekBilgisi {
  id: string;
  ad: string;
  statu: string;
  eslesmeAnahtarlari: string[];
  netMaasMin: number;
  netMaasMax: number;
  ortalamaNetMaas: number;
  gunlukGorevler: string[];
  avantajlar: string[];
  zorluklar: string[];
  tayinNakilHakki: string;
  yukselmeImkani: string;
  calismaDuzeni: string;
  kpss8190Notu: string;
  kaynakNotu: string;
}

export type YasamMaliyetiSeviyesi = 'dusuk' | 'orta' | 'yuksek' | 'cok_yuksek';

export interface IlYasamBilgisi {
  plaka: string;
  il: string;
  bolge: string;
  kira1Arti1Min: number;
  kira1Arti1Max: number;
  kiraOrtalama2Arti1: number;
  temelYasamGideri: number;
  yasamMaliyetiSeviyesi: YasamMaliyetiSeviyesi;
  yasamKalitesiPuani: number;
  iklim: string;
  ulasimNotu: string;
  lojmanMisafirhane: string;
  sosyalImkan: string;
  memurIcinOzet: string;
}

export interface GecimHesabi {
  tahminiMaas: number;
  tahminiKira: number;
  temelYasamGideri: number;
  ekGider: number;
  toplamGider: number;
  netKalan: number;
  kiraOraniYuzde: number;
  gecimDurumu: 'rahat_birikim' | 'dengeli' | 'sikisik';
}

export interface IlanDetayAnaliz {
  kadroDagilimi: string[];
  basvuruSekli: string;
  gerekliBelgeler: string[];
  yasSarti?: string;
  ikametSarti?: string;
  ozelSartlar: string[];
  analizTarihi: string;
}

export interface GunlukAnalizRaporu {
  tarih: string;
  saat: string;
  toplamAktifIlan: number;
  ortaogretimIlanSayisi: number;
  mulakatsizSayisi: number;
  ehliyetliSayisi: number;
  yeniIlanSayisi: number;
  oncelikliIller: string[];
  oncelikliIlIlanSayisi: number;
  enCokKontenjanliKurumlar: { baslik: string; kontenjan: number; sonTarih: string; sehir: string }[];
  bulgular: string[];
}

export type UygunlukDurumu =
  | 'uygun'
  | 'kosullu_kontrol'
  | 'gelecekte_uygun'
  | 'uygun_degil';

export interface UygunlukSonucu {
  durum: UygunlukDurumu;
  puanYakmaRiski: boolean;
  nedenler: string[];
  uyarilar: string[];
  eksikKodlar: string[];
  planlananEksikKodlar: PlanlananNitelik[];
  kontrolEdilecekKodlar: string[];
  uyumSkoru: number; // 0 - 100
}

export interface MerkeziKadro {
  kadroKodu: string;
  kurum: string;
  unvan: string;
  il: string;
  ilce?: string;
  teskilat?: string;
  kontenjan: number;
  nitelikKodlari: string[];
  gecmisTabanPuan?: number | null;
  kadroTipi?: string;
  ozelNot?: string;
}

export interface MerkeziAtamaVerisi {
  donem: string;
  sonBasvuruTarihi: string;
  ornekVeri: boolean;
  aciklama?: string;
  kadrolar: MerkeziKadro[];
}

export type AtanmaOlasiligi = 'yuksek' | 'orta' | 'dusuk' | 'belirsiz';

export interface StratejiAnalizi {
  olasilik: AtanmaOlasiligi;
  stratejiPuani: number; // 0 - 100
  puanFarki: number | null; // adayPuan - gecmisTabanPuan
  etiket: string;
  tavsiye: string;
}

export type IlanKaynagi = 'osym' | 'kamuilan' | 'kariyerkapisi' | 'ilangov' | 'manuel';

export interface KamuIlani {
  id: string;
  baslik: string;
  kurum: string;
  kaynak: IlanKaynagi;
  kaynakAdi: string;
  basvuruUrl: string;
  ilanUrl: string;
  yayinTarihi: string;       // YYYY-MM-DD
  sonBasvuruTarihi: string;  // YYYY-MM-DD
  sehirler: string[];
  egitimDuzeyi: 'ortaogretim' | 'onlisans' | 'lisans' | 'karma';
  puanTuru: 'KPSSP94' | 'KPSS' | 'diger';
  minPuan: number | null;
  mulakatDurumu: 'mulakatsiz' | 'mulakatli' | 'belirsiz';
  kontenjan: number | null;
  istihdamTipi: string;
  gerekliKodlar: string[];
  ozet: string;
  detayAnaliz?: IlanDetayAnaliz;
  ornekVeri?: boolean;
}

export interface KaynakDurumu {
  id: string;
  ad: string;
  durum: 'basarili' | 'hata' | 'bekliyor';
  bulunan: number;
  url: string;
  hataMesaji?: string;
}

export interface TaramaMeta {
  sonTarama: string;
  durum: string;
  kaynaklar: KaynakDurumu[];
}

export type BasvuruAsamasi =
  | 'incelenecek'
  | 'belge_hazirlaniyor'
  | 'basvuruldu'
  | 'sonuc_bekleniyor'
  | 'atandi_kapandi';

export interface BasvuruKaydi {
  id: string;
  ilanId: string;
  baslik: string;
  kurum: string;
  basvuruUrl: string;
  sonBasvuruTarihi: string;
  asama: BasvuruAsamasi;
  takipNo: string;
  notlar: string;
  eklenmeTarihi: string;
  guncellenmeTarihi: string;
}

export interface BelgeItem {
  id: string;
  ad: string;
  aciklama: string;
  kaynak: string;
  hazir: boolean;
  gecerlilikGun?: number;
  sonGuncelleme?: string;
  planlananTarih?: string; // Örn: B Ehliyet için 2027-02-01
  zorunlu: boolean;
}

export interface GistSyncConfig {
  token: string;
  gistId: string;
  sonEsitleme?: string;
}

export interface AppState {
  profil: AdayProfili;
  tercihSepeti: string[]; // En fazla 30 kadroKodu
  onaylananKosulKadrolari: string[];
  basvurular: BasvuruKaydi[];
  belgeler: BelgeItem[];
  manuelIlanlar: KamuIlani[];
  ozelMerkeziVeri: MerkeziAtamaVerisi | null;
  gistSync: GistSyncConfig;
  bildirimIzni: boolean;
}
