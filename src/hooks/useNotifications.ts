import { useCallback, useEffect, useState } from 'react';
import type { BasvuruKaydi, KamuIlani } from '../types/kpss';

export interface InAppAlert {
  id: string;
  tip: 'acil' | 'bilgi' | 'basari';
  baslik: string;
  mesaj: string;
}

export function useNotifications(ilanlar: KamuIlani[], basvurular: BasvuruKaydi[]) {
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'denied'
  );
  const [alerts, setAlerts] = useState<InAppAlert[]>([]);

  useEffect(() => {
    const now = Date.now();
    const list: InAppAlert[] = [];

    // KPSS-2026/2 acil uyarı
    const kpssEnd = new Date('2026-12-24T23:59:00+03:00').getTime();
    const kpssHoursLeft = (kpssEnd - now) / 3600_000;
    if (kpssHoursLeft > 0 && kpssHoursLeft <= 120) {
      const gun = Math.floor(kpssHoursLeft / 24);
      const saat = Math.floor(kpssHoursLeft % 24);
      list.push({
        id: 'alert-kpss-2026-2',
        tip: 'acil',
        baslik: `KPSS-2026/2 Merkezi Atama: ${gun} gün ${saat} saat kaldı!`,
        mesaj: 'Tercihler 24 Aralık 2026 23:59’da kapanıyor. 6506 (B Ehliyet) kodlu kadroları kesinlikle listenize eklemeyin.',
      });
    }

    // Takibe alınmış ama henüz başvurulmamış son 48 saat ilanları
    for (const b of basvurular) {
      if (b.asama === 'basvuruldu' || b.asama === 'sonuc_bekleniyor' || b.asama === 'atandi_kapandi') {
        continue;
      }
      const deadline = new Date(`${b.sonBasvuruTarihi}T23:59:00+03:00`).getTime();
      const hours = (deadline - now) / 3600_000;
      if (hours > 0 && hours <= 48) {
        list.push({
          id: `alert-basvuru-${b.id}`,
          tip: 'acil',
          baslik: `Son ${Math.ceil(hours)} saat: ${b.baslik}`,
          mesaj: `${b.kurum} başvurunuz henüz "Başvuruldu" olarak işaretlenmemiş.`,
        });
      }
    }

    // Canlı yeni ilan özeti
    const canliSayi = ilanlar.filter((i) => !i.ornekVeri).length;
    if (canliSayi > 0) {
      list.push({
        id: 'alert-canli-sayisi',
        tip: 'basari',
        baslik: `${canliSayi} güncel resmi duyuru/ilan senkronize`,
        mesaj: 'Kamu Alımları sekmesinden P94 uyum skoruna göre filtreleyebilirsiniz.',
      });
    }

    setAlerts(list);
  }, [ilanlar, basvurular]);

  const requestDesktopPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    const res = await Notification.requestPermission();
    setPermission(res);
    if (res === 'granted') {
      new Notification('KPSS Atanma Merkezi Bildirimleri Açıldı', {
        body: 'Yeni uygun P94 ilanları ve son başvuru uyarıları masaüstünüzde görünecek.',
        icon: './icon.svg',
      });
      return true;
    }
    return false;
  }, []);

  const sendTestDesktopNotification = useCallback(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      new Notification('KPSS-2026/2 Hatırlatması (81,90 P94)', {
        body: 'Masaüstü bildirimleri sorunsuz çalışıyor! Son gün: 24 Aralık 2026 23:59.',
        icon: './icon.svg',
      });
    }
  }, []);

  return {
    permission,
    alerts,
    requestDesktopPermission,
    sendTestDesktopNotification,
  };
}
