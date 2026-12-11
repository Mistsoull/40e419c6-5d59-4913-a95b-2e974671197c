import type { CameraGroup } from '../domain/mediaDevices';
import type { VideoQualityId } from '../domain/videoQuality';

export type Language = 'tr' | 'de';
export type ThemeMode = 'dark' | 'light';

export interface Translations {
  appTitle: string;
  pageTitle: string;
  subtitle: string;
  roomLabel: string;
  changeRoom: string;
  hideRoom: string;
  roomPlaceholder: string;
  pinPlaceholder: string;
  wrongPin: string;
  clear: string;
  deleteDigit: string;
  enterCall: string;
  themeDark: string;
  themeLight: string;
  themeLabel: string;
  languageLabel: string;

  // Notifications
  enableNotifications: string;
  notificationsEnabled: string;
  notificationsBlocked: string;
  notificationsUnsupported: string;
  notificationJoinedTitle: string;
  notificationJoinedBody: string;
  notificationNewMessageTitle: string;

  // Call status
  preparingCamera: string;
  waitingForPartner: string;
  connecting: string;
  reconnecting: string;
  partnerLeft: string;
  roomFull: string;
  mediaPermissionError: string;
  backToLogin: string;

  // Controls aria labels
  muteMic: string;
  unmuteMic: string;
  turnOffCamera: string;
  turnOnCamera: string;
  pickCamera: string;
  openChat: string;
  closeChat: string;
  enterPip: string;
  exitPip: string;
  openSettings: string;
  endCall: string;
  pipTooltip: string;

  // Camera picker
  cameraSheetTitle: string;
  refreshCameras: string;
  close: string;
  noCamerasFound: string;
  cameraSwitchError: string;
  cameraGroups: Record<CameraGroup, string>;

  // Quality & Settings
  settingsTitle: string;
  videoQualitySection: string;
  qualityLabels: Record<VideoQualityId, { label: string; description: string }>;
  fitContain: string;
  fitCover: string;
  mirrorSelfView: string;
  fullscreenEnter: string;
  fullscreenExit: string;
  liveStats: string;
  microphoneInputSection: string;
  speakerOutputSection: string;
  defaultSpeaker: string;
  pickSystemSpeaker: string;
  iosSpeakerHint: string;
  androidSpeakerHint: string;
  rawAudioOn: string;
  echoCancelOn: string;
  headphoneMicTitle: string;
  headphoneMicDesc: string;
  appearanceSection: string;

  // Chat
  chatTitle: string;
  chatEmpty: string;
  chatPlaceholder: string;
  sendMessage: string;
  locale: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  tr: {
    appTitle: 'Bizim Arama',
    pageTitle: 'Bizim Arama — HD Görüntülü Görüşme',
    subtitle: 'Maksimum 2 kişi • Doğrudan P2P HD Görüntü',
    roomLabel: 'Oda',
    changeRoom: 'Oda değiştir',
    hideRoom: 'Gizle',
    roomPlaceholder: 'Oda adı (örn. bizim-oda)',
    pinPlaceholder: 'Giriş şifresi (PIN)',
    wrongPin: 'Giriş şifresi hatalı.',
    clear: 'Temizle',
    deleteDigit: 'Sil',
    enterCall: 'Görüntülü Görüşmeye Gir',
    themeDark: 'Koyu',
    themeLight: 'Açık',
    themeLabel: 'Tema',
    languageLabel: 'Dil',

    enableNotifications: 'Bildirimleri Aç',
    notificationsEnabled: 'Bildirimler Açık',
    notificationsBlocked: 'Bildirimler Engelli',
    notificationsUnsupported: 'Desteklenmiyor',
    notificationJoinedTitle: 'Odaya Giriş Yapıldı',
    notificationJoinedBody: 'Karşı taraf odaya katıldı, görüşme başlıyor!',
    notificationNewMessageTitle: 'Yeni Mesaj',

    preparingCamera: 'Kamera hazırlanıyor...',
    waitingForPartner: 'Karşı taraf bekleniyor...',
    connecting: 'Bağlanıyor...',
    reconnecting: 'Bağlantı yenileniyor...',
    partnerLeft: 'Karşı taraf ayrıldı. Bekleniyor...',
    roomFull: 'Oda dolu (2/2). Başka biri çıkınca tekrar dene.',
    mediaPermissionError: 'Kamera veya mikrofon izni alınamadı. Tarayıcı izinlerini kontrol edin.',
    backToLogin: 'Giriş Ekranına Dön',

    muteMic: 'Mikrofonu sustur',
    unmuteMic: 'Mikrofonu aç',
    turnOffCamera: 'Kamerayı kapat',
    turnOnCamera: 'Kamerayı aç',
    pickCamera: 'Kamera ve lens seç',
    openChat: 'Sohbeti aç',
    closeChat: 'Sohbeti kapat',
    enterPip: 'Küçük ekran modu (PiP)',
    exitPip: 'Küçük ekrandan çık',
    openSettings: 'Kalite ve ayarlar',
    endCall: 'Görüşmeyi sonlandır',
    pipTooltip: 'Değiştirmek için dokun, köşe değiştirmek için çift dokun',

    cameraSheetTitle: 'Kamera & Lens Seç',
    refreshCameras: 'Kameraları yenile',
    close: 'Kapat',
    noCamerasFound: 'Kamera listesi alınamadı. Tarayıcı kamera iznini kontrol edin.',
    cameraSwitchError: 'Bu kamera açılamadı. Başka bir lens veya kamera seçin.',
    cameraGroups: {
      front: 'Ön Kameralar',
      back: 'Arka Kameralar & Lensler',
      external: 'Harici / Sanal Kameralar (Camo, OBS vb.)',
    },

    settingsTitle: 'Kalite & Ayarlar',
    videoQualitySection: 'Görüntü Kalitesi',
    qualityLabels: {
      fhd30: {
        label: 'Full HD Net (1080p • 30 fps) — Önerilen',
        description: 'Takılmasız cam gibi netlik, akıllı adaptif 5.5 Mbps tavan',
      },
      max: {
        label: 'Maksimum (4K / En Yüksek)',
        description: 'Cihaz kamerasının sunduğu en yüksek çözünürlük, 10 Mbps tavan',
      },
      fhd60: {
        label: 'Full HD Akıcı (1080p • 60 fps)',
        description: 'Ultra akıcı hareket, 8 Mbps tavan',
      },
      hd30: {
        label: 'Dengeli HD (720p • 30 fps)',
        description: 'Zayıf mobil internet bağlantıları için kararlı HD',
      },
    },
    fitContain: 'Videoyu Kırpmadan Sığdır',
    fitCover: 'Videoyu Ekrana Yay',
    mirrorSelfView: 'Kendi Görüntümü Ters Çevir',
    fullscreenEnter: 'Tam Ekran (Bildirim Çubuğunu Gizle)',
    fullscreenExit: 'Tam Ekrandan Çık',
    liveStats: 'Canlı Kalite Bilgisi',
    microphoneInputSection: 'Mikrofon (Giriş)',
    speakerOutputSection: 'Hoparlör (Çıkış)',
    defaultSpeaker: 'Varsayılan Hoparlör',
    pickSystemSpeaker: 'Ses çıkışı seç',
    iosSpeakerHint: 'iPhone Safari ses çıkışını iOS Kontrol Merkezi / AirPlay menüsünden yönetir.',
    androidSpeakerHint:
      'Android Chrome tarayıcıya yalnızca tek varsayılan çıkış verir. Kulaklık ↔ Telefon Hoparlörü geçişi için yukarıdan Bluetooth / Speakerphone seçebilir veya telefonun üst panelindeki Medya Çıkışı menüsünü kullanabilirsin.',
    rawAudioOn: 'Açık',
    echoCancelOn: 'Kapalı',
    headphoneMicTitle: 'Kulaklık (Medya) + Telefon Mikrofonu',
    headphoneMicDesc:
      'Sesi Bluetooth A2DP medya kanalından kulaklığa (Buds 3 vb.) verir, sesi telefon mikrofonundan alır. Buds 3 ayarında "Aramalar" kapalı, "Ses" açık olmalıdır.',
    appearanceSection: 'Tema, Dil & Bildirim',

    chatTitle: 'Canlı Sohbet',
    chatEmpty: 'Henüz mesaj yok. Yazdıkların anında karşı tarafa iletilir.',
    chatPlaceholder: 'Mesaj yaz...',
    sendMessage: 'Mesaj gönder',
    locale: 'tr-TR',
  },
  de: {
    appTitle: 'Unser Anruf',
    pageTitle: 'Unser Anruf — HD-Videoanruf',
    subtitle: 'Maximal 2 Personen • Direktes P2P-HD-Video',
    roomLabel: 'Raum',
    changeRoom: 'Raum ändern',
    hideRoom: 'Ausblenden',
    roomPlaceholder: 'Raumname (z. B. bizim-oda)',
    pinPlaceholder: 'Zugangscode (PIN)',
    wrongPin: 'Falscher Zugangscode.',
    clear: 'Löschen',
    deleteDigit: 'Zurück',
    enterCall: 'Videoanruf beitreten',
    themeDark: 'Dunkel',
    themeLight: 'Hell',
    themeLabel: 'Design',
    languageLabel: 'Sprache',

    enableNotifications: 'Mitteilungen aktivieren',
    notificationsEnabled: 'Mitteilungen an',
    notificationsBlocked: 'Blockiert',
    notificationsUnsupported: 'Nicht unterstützt',
    notificationJoinedTitle: 'Raum betreten',
    notificationJoinedBody: 'Dein Gegenüber ist dem Raum beigetreten!',
    notificationNewMessageTitle: 'Neue Nachricht',

    preparingCamera: 'Kamera wird vorbereitet...',
    waitingForPartner: 'Warte auf Gegenüber...',
    connecting: 'Verbinde...',
    reconnecting: 'Verbindung wird wiederhergestellt...',
    partnerLeft: 'Gegenüber hat verlassen. Warte...',
    roomFull: 'Raum ist voll (2/2). Bitte später erneut versuchen.',
    mediaPermissionError:
      'Kamera- oder Mikrofonzugriff fehlgeschlagen. Bitte Browser-Berechtigungen prüfen.',
    backToLogin: 'Zurück zum Login',

    muteMic: 'Mikrofon stummschalten',
    unmuteMic: 'Mikrofon aktivieren',
    turnOffCamera: 'Kamera ausschalten',
    turnOnCamera: 'Kamera einschalten',
    pickCamera: 'Kamera & Objektiv wählen',
    openChat: 'Chat öffnen',
    closeChat: 'Chat schließen',
    enterPip: 'Bild-in-Bild (PiP)',
    exitPip: 'Bild-in-Bild beenden',
    openSettings: 'Qualität & Einstellungen',
    endCall: 'Anruf beenden',
    pipTooltip: 'Tippen zum Tauschen, Doppeltippen für Ecke',

    cameraSheetTitle: 'Kamera & Objektiv wählen',
    refreshCameras: 'Kameras aktualisieren',
    close: 'Schließen',
    noCamerasFound: 'Keine Kameras gefunden. Bitte Kameraberechtigung prüfen.',
    cameraSwitchError:
      'Diese Kamera konnte nicht geöffnet werden. Bitte ein anderes Objektiv wählen.',
    cameraGroups: {
      front: 'Frontkameras',
      back: 'Rückkameras & Objektive',
      external: 'Externe / Virtuelle Kameras (Camo, OBS usw.)',
    },

    settingsTitle: 'Qualität & Einstellungen',
    videoQualitySection: 'Videoqualität',
    qualityLabels: {
      fhd30: {
        label: 'Full HD Scharf (1080p • 30 fps) — Empfohlen',
        description: 'Flüssige Schärfe ohne Ruckeln, adaptiv bis 5,5 Mbit/s',
      },
      max: {
        label: 'Maximum (4K / Höchste)',
        description: 'Höchste verfügbare Kameraauflösung, bis 10 Mbit/s',
      },
      fhd60: {
        label: 'Full HD Flüssig (1080p • 60 fps)',
        description: 'Besonders flüssige Bewegung, bis 8 Mbit/s',
      },
      hd30: {
        label: 'Stabil HD (720p • 30 fps)',
        description: 'Stabiles HD für schwächere Mobilverbindungen',
      },
    },
    fitContain: 'Video unbeschnitten',
    fitCover: 'Video füllen (Zoom)',
    mirrorSelfView: 'Eigenes Bild spiegeln',
    fullscreenEnter: 'Vollbild (Statusleiste ausblenden)',
    fullscreenExit: 'Vollbild beenden',
    liveStats: 'Live-Qualitätsdaten',
    microphoneInputSection: 'Mikrofon (Eingang)',
    speakerOutputSection: 'Lautsprecher (Ausgang)',
    defaultSpeaker: 'Standard-Lautsprecher',
    pickSystemSpeaker: 'Ausgang wählen',
    iosSpeakerHint: 'Auf dem iPhone erfolgt die Audioausgabe über das Kontrollzentrum / AirPlay.',
    androidSpeakerHint:
      'Android Chrome stellt dem Browser nur einen Standard-Ausgang bereit. Zum Wechseln zwischen Kopfhörer und Lautsprecher oben Bluetooth / Speakerphone wählen oder im Android-Schnellmenü „Medienausgabe“ nutzen.',
    rawAudioOn: 'Aktiv',
    echoCancelOn: 'Aus',
    headphoneMicTitle: 'Kopfhörer (Media) + Handy-Mikrofon',
    headphoneMicDesc:
      'Spielt Ton über Bluetooth-A2DP-Medienkanal ab und nutzt das Handy-Mikrofon. Bei Buds 3 in Bluetooth: „Anrufe“ aus, „Audio“ an.',
    appearanceSection: 'Design, Sprache & Mitteilungen',

    chatTitle: 'Live-Chat',
    chatEmpty: 'Noch keine Nachrichten. Alles wird sofort in Echtzeit gesendet.',
    chatPlaceholder: 'Nachricht schreiben...',
    sendMessage: 'Nachricht senden',
    locale: 'de-DE',
  },
};
