# Sohbet Dünyası

Koyu temalı, mobil uyumlu, gerçek kullanıcı hesapları ve Supabase Realtime ile ortak sohbet odaları sunan React + Vite uygulaması.

## İçerik
- E-posta/şifre ile kayıt ve giriş
- Beş genel sohbet odası
- Supabase Realtime üzerinden diğer kullanıcıların mesajlarını canlı alma
- Mesaj uzunluğu sınırı ve veritabanı tarafında 2 saniyelik gönderim limiti
- Mesaj şikâyet etme altyapısı
- Mobil uyumlu arayüz
- Supabase Row Level Security politikaları

## 1. Supabase kurulumu
1. https://supabase.com adresinden bir proje oluştur.
2. Dashboard > SQL Editor bölümüne git.
3. `supabase/schema.sql` dosyasının tamamını çalıştır.
4. Project Settings > API bölümünden Project URL ve `anon` / publishable key değerini al.
5. Authentication > Providers > Email bölümünde e-posta sağlayıcısını etkin tut. E-posta doğrulamasını açık bırakman önerilir.
6. Authentication > URL Configuration bölümüne yerel geliştirme için `http://localhost:5173` ekle. Canlıya alırken kendi alan adını da ekle.

## 2. Yerel çalıştırma
Node.js 20 veya üzerini kur. Proje klasöründe:
```bash
cp .env.example .env
```
`.env` dosyasına Supabase bilgilerini gir:
```env
VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```
Sonra:
```bash
npm install
npm run dev
```
Tarayıcıda Vite'ın verdiği adresi aç (genellikle http://localhost:5173).

## 3. Canlı yayın
- Projeyi GitHub'a aktar.
- Vercel veya Netlify'da yeni proje olarak içe aktar.
- Build komutu: `npm run build`
- Çıktı klasörü: `dist`
- Ortam değişkenlerine `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` ekle.
- Supabase Authentication URL Configuration'a canlı alan adını ekle.

## Güvenlik ve moderasyon
- Tarayıcıya yalnızca Supabase public anon/publishable key konur. `service_role` anahtarını ASLA istemciye koyma.
- RLS politikaları profilleri ve mesajları korur; mesaj gönderimi yalnızca doğrulanmış RPC üzerinden yapılır.
- Şikâyet kayıtları `public.reports` tablosuna düşer. Bu başlangıç sürümünde yönetici moderasyon paneli yoktur; raporları Supabase Dashboard > Table Editor > reports bölümünden yetkili proje yöneticisi incelemelidir.
- Canlı yayından önce Supabase Auth e-posta şablonlarını, CAPTCHA/bot korumasını, yedeklemeyi ve kötüye kullanım izlemeyi yapılandır.
- Topluluk kuralları ve gizlilik metni ekle; çocukların güvenliği için kişisel bilgi paylaşımını engelleyen moderasyon ve raporlara hızlı yanıt süreci kur.
- Mesajlar herkese açık odalarda görünür. Özel mesajlaşma bu sürümde yoktur.
- Kullanıcıların e-posta adresleri ve şifreleri diğer kullanıcılara gösterilmez.

## Bilinen sınırlamalar
Bu paket kendi başına internette barındırılmış bir site değildir. Gerçek kullanıcıların aynı sohbeti kullanabilmesi için Supabase projesi ve Vercel/Netlify gibi bir yayın hesabı üzerinde kurulum gerekir. Bu hesapları senin adına açamam veya gizli anahtarlarını alamam.
