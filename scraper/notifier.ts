import nodemailer from 'nodemailer';
import type { KamuIlani } from '../src/types/kpss';

export interface NotificationPayload {
  yeniUygunIlanlar: KamuIlani[];
  acilSonTarihIlanlar: KamuIlani[];
  oncelikliIlIlanlari?: KamuIlani[];
  gunlukOzetBulgular?: string[];
  gunlukOzetMi: boolean;
  appUrl: string;
}

export function buildEmailHtml(payload: NotificationPayload): { subject: string; html: string } {
  const {
    yeniUygunIlanlar,
    acilSonTarihIlanlar,
    oncelikliIlIlanlari = [],
    gunlukOzetBulgular = [],
    gunlukOzetMi,
    appUrl,
  } = payload;

  const subjectParts: string[] = [];
  if (oncelikliIlIlanlari.length > 0) {
    subjectParts.push(`⭐ ${oncelikliIlIlanlari.length} Öncelikli İl İlanı`);
  }
  if (yeniUygunIlanlar.length > 0) {
    subjectParts.push(`${yeniUygunIlanlar.length} Yeni KPSS P94 İlanı`);
  }
  if (acilSonTarihIlanlar.length > 0) {
    subjectParts.push(`${acilSonTarihIlanlar.length} Acil Son Başvuru`);
  }
  const subject =
    subjectParts.length > 0
      ? `[KPSS Atanma Merkezi] ${subjectParts.join(' • ')}`
      : `[KPSS Atanma Merkezi] Günlük KPSS P94 (81,90) Özet Raporu`;

  const renderCard = (ilan: KamuIlani, badge: string, color: string) => `
    <div style="border:1px solid #e2e8f0;border-radius:12px;padding:16px;margin-bottom:12px;background:#ffffff;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span style="background:${color};color:#fff;font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;">${badge}</span>
        <span style="color:#64748b;font-size:12px;">Son Tarih: <strong>${ilan.sonBasvuruTarihi}</strong></span>
      </div>
      <h3 style="margin:6px 0;color:#0f172a;font-size:15px;">${ilan.baslik}</h3>
      <p style="margin:0 0 8px;color:#475569;font-size:13px;">
        <strong>${ilan.kurum}</strong> • ${ilan.sehirler.join(', ')} • ${ilan.istihdamTipi}
        ${ilan.minPuan ? ` • Baraj: ${ilan.minPuan}` : ''}
        ${ilan.mulakatDurumu === 'mulakatsiz' ? ' • ✅ Mülakatsız' : ''}
      </p>
      <a href="${ilan.basvuruUrl}" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:600;font-size:13px;padding:8px 14px;border-radius:8px;">Resmi Başvuru Ekranına Git →</a>
    </div>
  `;

  const html = `
  <div style="font-family:Inter,Arial,sans-serif;max-width:640px;margin:0 auto;background:#f8fafc;padding:24px;border-radius:16px;">
    <div style="background:#0f172a;color:#f8fafc;padding:20px;border-radius:12px;margin-bottom:20px;">
      <h2 style="margin:0;font-size:20px;">KPSS Atanma Merkezi (P94 — 81,90)</h2>
      <p style="margin:6px 0 0;color:#94a3b8;font-size:13px;">
        ${gunlukOzetMi ? 'Günlük Otomatik Kamu Alımları Özeti' : 'Anlık Yeni İlan & Son Başvuru Uyarısı'}
      </p>
    </div>

    ${
      oncelikliIlIlanlari.length > 0
        ? `<h3 style="color:#d97706;font-size:15px;margin-bottom:10px;">⭐ Öncelikli İllerinizdeki Aktif Alımlar</h3>
           ${oncelikliIlIlanlari.slice(0, 8).map((i) => renderCard(i, 'ÖNCELİKLİ İL', '#d97706')).join('')}`
        : ''
    }

    ${
      gunlukOzetBulgular.length > 0
        ? `<div style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:12px;padding:14px;margin-bottom:16px;">
             <div style="font-weight:700;color:#1e293b;font-size:13px;margin-bottom:6px;">📊 Günlük Derin Analiz Özeti</div>
             <ul style="margin:0;padding-left:18px;color:#334155;font-size:12px;line-height:1.6;">
               ${gunlukOzetBulgular.map((b) => `<li>${b}</li>`).join('')}
             </ul>
           </div>`
        : ''
    }

    ${
      acilSonTarihIlanlar.length > 0
        ? `<h3 style="color:#dc2626;font-size:15px;margin-bottom:10px;">⚠️ Son 48 Saat İçinde Kapanacak İlanlar</h3>
           ${acilSonTarihIlanlar.map((i) => renderCard(i, 'SON 48 SAAT', '#dc2626')).join('')}`
        : ''
    }

    ${
      yeniUygunIlanlar.length > 0
        ? `<h3 style="color:#059669;font-size:15px;margin:18px 0 10px;">🆕 Profilinize Uygun Yeni P94 / 2001 İlanları</h3>
           ${yeniUygunIlanlar.map((i) => renderCard(i, 'YENİ UYGUN', '#059669')).join('')}`
        : ''
    }

    <div style="text-align:center;margin-top:24px;">
      <a href="${appUrl}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;">Uygulamayı Aç (PC & Mobil)</a>
    </div>
    <p style="margin-top:16px;font-size:11px;color:#94a3b8;text-align:center;">
      Not: B Sınıfı Ehliyet (6506) şartlı ilanlar puan yakma koruması kapsamında Şubat 2027'ye kadar filtrelenmektedir.
    </p>
  </div>`;

  return { subject, html };
}

export async function sendNotificationEmail(
  payload: NotificationPayload,
  dryRun = false
): Promise<{ sent: boolean; provider: string; reason?: string }> {
  const { subject, html } = buildEmailHtml(payload);
  const toEmail = process.env.NOTIFY_EMAIL;

  if (dryRun) {
    console.log(`[DRY-RUN EMAIL] Subject: ${subject}`);
    return { sent: false, provider: 'dry-run', reason: 'Dry-run modunda gönderilmedi' };
  }

  if (!toEmail) {
    return { sent: false, provider: 'none', reason: 'NOTIFY_EMAIL ortam değişkeni tanımlı değil.' };
  }

  // 1. Öncelik: Resend API (ücretsiz 3.000 mail/ay)
  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM || 'KPSS Atanma Merkezi <onboarding@resend.dev>',
        to: [toEmail],
        subject,
        html,
      }),
    });
    if (!res.ok) {
      throw new Error(`Resend HTTP ${res.status}: ${await res.text()}`);
    }
    return { sent: true, provider: 'resend' };
  }

  // 2. Öncelik: Ücretsiz Gmail SMTP (App Password)
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 465),
      secure: true,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: `"KPSS Atanma Merkezi" <${process.env.SMTP_USER}>`,
      to: toEmail,
      subject,
      html,
    });
    return { sent: true, provider: 'smtp' };
  }

  return {
    sent: false,
    provider: 'none',
    reason: 'SMTP_USER/SMTP_PASS veya RESEND_API_KEY tanımlı değil.',
  };
}
