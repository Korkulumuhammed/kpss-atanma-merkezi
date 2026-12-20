# KPSS Atanma Merkezi — 0 TL Bulut, Telefon ve E-posta Kurulum Rehberi

Bu uygulama **aylık 0 TL (tamamen ücretsiz)** maliyetle hem bilgisayarınızdan hem telefonunuzdan 7/24 çalışacak, bilgisayarınız kapalıyken bile kamu ilanlarını tarayıp telefonunuza e-posta gönderecek şekilde tasarlanmıştır.

---

## 1. Hemen Bugün Kullanım (KPSS-2026/2 Son Gün: 24 Aralık 2026!)

Hiçbir hesap açmadan hemen kullanmak için:
1. Proje klasöründeki **`Baslat.bat`** dosyasına çift tıklayın.
2. Tarayıcınızda `http://localhost:5173` otomatik açılır.
3. **Aynı Wi-Fi'daki telefonunuzdan erişmek için:** Siyah terminal penceresinde görünen `Network: http://192.168.x.x:5173` adresini telefon tarayıcınıza yazın.
4. **ÖSYM KPSS-2026/2 Tablo-1 Yükleme:**
   - [osym.gov.tr](https://www.osym.gov.tr) üzerinden KPSS-2026/2 Ortaöğretim **Tablo-1** Excel/CSV dosyasını indirin.
   - Uygulamada **Merkezi Atama (2026/2)** → **"Tablo-1 Excel/CSV Yükle"** butonuna tıklayıp seçin.
   - Uygulama `2001` kodlu tüm kadroları ayırır, elinizde henüz olmayan **`6506` (B Ehliyet)** kadrolarını **Puan Yakma Koruması** ile kilitler ve 81,90 puan için en gerçekçi kadroları en üstte sıralar.
   - 30 tercihinizi sepete ekleyip **"ÖSYM AİS Kodlarını Kopyala"** ile [ais.osym.gov.tr](https://ais.osym.gov.tr) ekranına hatasız girin.

---

## 2. 0 TL ile 7/24 Telefondan Erişim (GitHub Pages Kurulumu — 5 Dakika)

Bilgisayarınız kapalıyken bile telefondan normal bir uygulama gibi girmek için:

1. Ücretsiz bir [GitHub](https://github.com) hesabı açın.
2. Sağ üstten **New repository** deyin, adını `kpss-atanma-merkezi` yapın (**Public** seçerseniz GitHub Pages ve Actions limitsiz ücretsizdir).
3. Proje klasöründe terminal açıp şu komutları çalıştırın:
   ```powershell
   git init
   git add .
   git commit -m "KPSS Atanma Merkezi ilk kurulum"
   git branch -M main
   git remote add origin https://github.com/KULLANICI_ADINIZ/kpss-atanma-merkezi.git
   git push -u origin main
   ```
4. GitHub deponuzda **Settings → Pages → Source** bölümünden **GitHub Actions** seçeneğini seçin.
5. 2 dakika sonra uygulamanız `https://KULLANICI_ADINIZ.github.io/kpss-atanma-merkezi/` adresinde 7/24 yayında olur!
6. **Telefonunuza Uygulama Gibi Kurma (PWA):**
   - **Android (Chrome):** Adresi açın → Sağ üst `⋮` → **"Ana ekrana ekle / Uygulamayı yükle"**.
   - **iPhone (Safari):** Adresi açın → Alt ortadaki Paylaş simgesi → **"Ana Ekrana Ekle"**.

---

## 3. Bilgisayar Kapalıyken Telefona Otomatik E-posta Bildirimi (0 TL — Gmail)

GitHub Actions her **3 saatte bir** kamu ilanlarını tarar ve yeni P94 ilanı veya son 48 saat uyarısı olduğunda telefonunuza mail atar:

1. Google hesabınızda **Güvenlik → 2 Adımlı Doğrulama** açık olsun.
2. [Google Uygulama Şifreleri](https://myaccount.google.com/apppasswords) sayfasından `KPSS Atanma` adıyla 16 haneli bir **Uygulama Şifresi** oluşturun.
3. GitHub deponuzda **Settings → Secrets and variables → Actions → New repository secret** kısmına şu 4 bilgiyi ekleyin:
   - `SMTP_USER`: Gmail adresiniz (örn: `adiniz@gmail.com`)
   - `SMTP_PASS`: Az önce aldığınız 16 haneli uygulama şifresi
   - `NOTIFY_EMAIL`: Bildirim almak istediğiniz e-posta (aynı Gmail adresiniz olabilir)
   - `APP_PUBLIC_URL`: `https://KULLANICI_ADINIZ.github.io/kpss-atanma-merkezi/`
4. **Actions** sekmesinden **"Kamu Alımları Otomatik Tarama & E-posta Bildirimi"** iş akışına girip **Run workflow** diyerek ilk testi hemen yapabilirsiniz!

---

## 4. Öncelikli İl Bildirimleri & Ocak–Şubat 2027 B Ehliyet Aktivasyonu

1. **Öncelikli İlleriniz İçin Otomatik E-posta:** GitHub deponuzda **Settings → Secrets and variables → Actions → Variables** sekmesinde `ONCELIKLI_ILLER` değişkenini oluşturup virgülle ayırarak yazın (ör: `Ankara,İzmir,Kars`). Her günlük analiz mailinde öncelikli illerinizdeki aktif ilanlar en üstte yıldızla vurgulanır.
2. **B Sınıfı Ehliyet Çıkınca:** Uygulamada **Profil & Bildirim** sekmesinden **"Ehliyetim Çıktı → Aktif Et"** butonuna tıklayın (Nüfus’tan barkodlu Geçici Sürücü Belgenizi aldığınız gün aktif edebilirsiniz). GitHub tarafında da `B_EHLIYET_AKTIF` değişkenini `true` yapın.
