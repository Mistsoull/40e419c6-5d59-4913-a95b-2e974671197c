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
  liveStats: string;
  microphoneSection: string;
  rawAudioOn: string;
  echoCancelOn: string;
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
      max: {
        label: 'Maksimum (4K / En Yüksek)',
        description: 'Cihaz kamerasının sunduğu en yüksek çözünürlük, 15 Mbps tavan',
      },
      fhd30: {
        label: 'Full HD Net (1080p • 30 fps)',
        description: 'En dengeli cam gibi netlik, düşük ısınma, 8 Mbps tavan',
      },
      fhd60: {
        label: 'Full HD Akıcı (1080p • 60 fps)',
        description: 'Ultra akıcı hareket, 12 Mbps tavan',
      },
      hd30: {
        label: 'Dengeli HD (720p • 30 fps)',
        description: 'Zayıf mobil internet bağlantıları için kararlı HD',
      },
    },
    fitContain: 'Sığdır (Kırpmasız)',
    fitCover: 'Tam Ekran Doldur',
    liveStats: 'Canlı Kalite Bilgisi',
    microphoneSection: 'Mikrofon',
    rawAudioOn: 'Ham Ses: Açık',
    echoCancelOn: 'Yankı Önleme: Açık',
    appearanceSection: 'Tema & Dil',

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
    openSettings: 'Qualität & Einstellungen',
    endCall: 'Anruf beenden',
    pipTooltip: 'Tippen zum Tauschen, Doppeltippen für Ecke',

    cameraSheetTitle: 'Kamera & Objektiv wählen',
    refreshCameras: 'Kameras aktualisieren',
    close: 'Schließen',
    noCamerasFound: 'Keine Kameras gefunden. Bitte Kameraberechtigung prüfen.',
    cameraSwitchError: 'Diese Kamera konnte nicht geöffnet werden. Bitte ein anderes Objektiv wählen.',
    cameraGroups: {
      front: 'Frontkameras',
      back: 'Rückkameras & Objektive',
      external: 'Externe / Virtuelle Kameras (Camo, OBS usw.)',
    },

    settingsTitle: 'Qualität & Einstellungen',
    videoQualitySection: 'Videoqualität',
    qualityLabels: {
      max: {
        label: 'Maximum (4K / Höchste)',
        description: 'Höchste verfügbare Kameraauflösung, bis 15 Mbit/s',
      },
      fhd30: {
        label: 'Full HD Scharf (1080p • 30 fps)',
        description: 'Ausgewogene Schärfe, geringe Wärme, bis 8 Mbit/s',
      },
      fhd60: {
        label: 'Full HD Flüssig (1080p • 60 fps)',
        description: 'Besonders flüssige Bewegung, bis 12 Mbit/s',
      },
      hd30: {
        label: 'Stabil HD (720p • 30 fps)',
        description: 'Stabiles HD für schwächere Mobilverbindungen',
      },
    },
    fitContain: 'Einpassen (ohne Beschnitt)',
    fitCover: 'Vollbild füllen',
    liveStats: 'Live-Qualitätsdaten',
    microphoneSection: 'Mikrofon',
    rawAudioOn: 'Roh-Audio: An',
    echoCancelOn: 'Echounterdrückung: An',
    appearanceSection: 'Design & Sprache',

    chatTitle: 'Live-Chat',
    chatEmpty: 'Noch keine Nachrichten. Alles wird sofort in Echtzeit gesendet.',
    chatPlaceholder: 'Nachricht schreiben...',
    sendMessage: 'Nachricht senden',
    locale: 'de-DE',
  },
};
