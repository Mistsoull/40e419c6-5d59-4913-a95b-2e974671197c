# Bizim Arama — 2 Kişilik Yüksek Kaliteli Görüntülü Görüşme (PWA)

GitHub Pages üzerinde çalışan, **maksimum 2 kişilik**, PIN korumalı, çoklu kamera/lens seçicili ve uygulama tarafında **en yüksek görüntü kalitesini** hedefleyen doğrudan P2P WebRTC görüntülü görüşme uygulaması.

## Özellikler

- **Maksimum 2 Kişi & PIN Koruması:** Giriş şifresi (PIN) ve oda adından SHA-256 kanal anahtarı üretilir; Supabase Realtime Presence ile odada 2 kişi varken 3. kişi engellenir.
- **Uygulama Tarafında Maksimum Görüntü Kalitesi:**
  - Doğrudan P2P WebRTC (ortada videoyu sıkıştıran sunucu yok).
  - **Maksimum (4K / 15 Mbps)**, **1080p 30fps (8 Mbps)**, **1080p 60fps (12 Mbps)** ve **720p** profilleri.
  - `degradationPreference: 'maintain-resolution'`, H.264 High / AV1 / VP9 donanım codec önceliklendirmesi ve SDP başlangıç/tavan bitrate yükseltmesi.
  - 48 kHz / 96 kbps Opus ses (isteğe bağlı ham ses modu).
- **Çoklu Kamera & Lens Seçici (Camo Studio Tarzı):**
  - `enumerateDevices()` ile tarayıcının sunduğu **tüm** ön kameralar, arka lensler (Ultra Geniş, Geniş, Telefoto) ve harici/sanal kameralar (Camo, OBS, Continuity) ayrı ayrı listelenir.
  - `RTCRtpSender.replaceTrack()` ile kamera değiştirirken görüşme kopmaz.
- **Minimalist Dokunmatik Arayüz (Tap-to-Toggle):**
  - Ekrana tek dokunuşla alttaki ikon çubuğu açılır, tekrar dokununca tamamen kaybolur.
  - Köşedeki kendi görüntüne dokunarak büyük ekranla yer değiştirebilir, çift dokunarak köşesini değiştirebilirsin.

## Kurulum & Çalıştırma

```bash
npm install
npm run generate:icons
cp .env.example .env
npm run dev
```

> **Not:** `.env` dosyasında Supabase bilgileri yoksa uygulama otomatik olarak **Yerel Sekme Test Modu**nda (`BroadcastChannel`) açılır; aynı tarayıcıda 2 sekme açarak hemen test edebilirsin.

## GitHub Pages ile Yayınlama

1. Yeni bir GitHub reposu oluştur ve bu klasörü (`c:\ucan\video-call`) `main` dalına gönder.
2. **Supabase** (ücretsiz hesap) üzerinden bir proje aç (veya mevcut projenin URL + `anon` anahtarını kullan — **hiçbir SQL tablosu gerekmez**, sadece Realtime kullanılır).
3. GitHub repo ayarlarında **Settings → Secrets and variables → Actions** bölümüne şu secret'ları ekle:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_ROOM_PIN` (örn. `4829`)
   - `VITE_DEFAULT_ROOM` *(isteğe bağlı, varsayılan `bizim-oda`)*
   - *(Opsiyonel 4G/5G garantisi için)* `VITE_TURN_URLS`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL` (ör. Metered.ca veya Cloudflare Calls ücretsiz TURN)
4. **Settings → Pages → Build and deployment → Source** olarak **GitHub Actions** seç. Push sonrası otomatik yayınlanır.
