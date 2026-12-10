export type CameraGroup = 'front' | 'back' | 'external';

export interface VideoDeviceOption {
  deviceId: string;
  rawLabel: string;
  displayName: string;
  badge: string;
  group: CameraGroup;
}

export interface AudioDeviceOption {
  deviceId: string;
  displayName: string;
}

const FRONT_PATTERNS = [
  /front/i,
  /vorder/i,
  /\buser\b/i,
  /selfie/i,
  /facetime/i,
  /\bön\b/i,
  /truedepth/i,
  /desk view/i,
  /integrated/i,
  /webcam/i,
];

const BACK_PATTERNS = [
  /back/i,
  /rear/i,
  /rück/i,
  /hauptkamera/i,
  /environment/i,
  /arka/i,
  /\bworld\b/i,
  /triple/i,
  /\bdual\b/i,
  /telephoto|teleobjektiv/i,
  /ultra\s*wide|ultraweit/i,
  /weitwinkel/i,
  /macro|makro/i,
];

const EXTERNAL_PATTERNS = [
  /\bcamo\b/i,
  /\bobs\b/i,
  /\bvirtual\b/i,
  /\bcontinuity\b/i,
  /\biphone\b/i,
  /\bipad\b/i,
  /\busb\b/i,
  /\belgato\b/i,
  /\blogitech\b/i,
  /\bsony\b/i,
  /\bcanon\b/i,
  /\bndi\b/i,
  /\bhdmi\b/i,
];

function detectCameraGroup(label: string): CameraGroup {
  if (EXTERNAL_PATTERNS.some((re) => re.test(label))) return 'external';
  if (BACK_PATTERNS.some((re) => re.test(label))) return 'back';
  if (FRONT_PATTERNS.some((re) => re.test(label))) return 'front';
  return 'external';
}

function detectLensBadge(label: string, group: CameraGroup): string {
  if (/ultra\s*wide|ultraweit|0\.5x/i.test(label)) return 'Ultra Geniş';
  if (/telephoto|teleobjektiv|tele|3x|5x|2x/i.test(label)) return 'Telefoto';
  if (/triple|dreifach/i.test(label)) return 'Üçlü Lens';
  if (/dual|zweifach/i.test(label)) return 'Çift Lens';
  if (/wide|weitwinkel/i.test(label)) return 'Geniş';
  if (/desk view/i.test(label)) return 'Masa Görünümü';
  if (/camo/i.test(label)) return 'Camo';
  if (/obs|virtual/i.test(label)) return 'Sanal';
  if (group === 'front') return 'Ön';
  if (group === 'back') return 'Arka';
  return 'Harici';
}

function cleanDeviceLabel(raw: string, fallbackIndex: number, group: CameraGroup): string {
  const trimmed = raw
    .replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '')
    .trim();
  if (trimmed) return trimmed;
  if (group === 'front') return `Ön Kamera ${fallbackIndex}`;
  if (group === 'back') return `Arka Kamera ${fallbackIndex}`;
  return `Kamera ${fallbackIndex}`;
}

/**
 * Classifies ALL videoinput devices returned by enumerateDevices() so multiple
 * front/back lenses (e.g. Ultra Wide, Wide, Telephoto, Dual/Front 1 & 2, Camo)
 * are each exposed individually.
 */
export function categorizeVideoDevices(
  devices: Pick<MediaDeviceInfo, 'deviceId' | 'kind' | 'label'>[],
): VideoDeviceOption[] {
  const videoInputs = devices.filter((d) => d.kind === 'videoinput' && d.deviceId);
  const groupCounts: Record<CameraGroup, number> = { front: 0, back: 0, external: 0 };

  const mapped = videoInputs.map((d, idx) => {
    const group = detectCameraGroup(d.label || '');
    groupCounts[group] += 1;
    const displayName = cleanDeviceLabel(d.label || '', idx + 1, group);
    const badge = detectLensBadge(d.label || '', group);
    return {
      deviceId: d.deviceId,
      rawLabel: d.label || '',
      displayName,
      badge,
      group,
    };
  });

  // Sort: front first, then back, then external/virtual — preserving OS order within each group
  const order: Record<CameraGroup, number> = { front: 0, back: 1, external: 2 };
  return mapped.sort((a, b) => order[a.group] - order[b.group]);
}

export function categorizeAudioInputs(
  devices: Pick<MediaDeviceInfo, 'deviceId' | 'kind' | 'label'>[],
): AudioDeviceOption[] {
  return devices
    .filter((d) => d.kind === 'audioinput' && d.deviceId)
    .map((d, idx) => ({
      deviceId: d.deviceId,
      displayName:
        (d.label || '').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').trim() ||
        `Mikrofon ${idx + 1}`,
    }));
}

export function categorizeAudioOutputs(
  devices: Pick<MediaDeviceInfo, 'deviceId' | 'kind' | 'label'>[],
): AudioDeviceOption[] {
  return devices
    .filter((d) => d.kind === 'audiooutput' && d.deviceId)
    .map((d, idx) => ({
      deviceId: d.deviceId,
      displayName:
        (d.label || '').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').trim() ||
        `Hoparlör ${idx + 1}`,
    }));
}

export function supportsAudioOutputSelection(): boolean {
  if (typeof HTMLMediaElement === 'undefined') return false;
  return typeof (HTMLMediaElement.prototype as HTMLMediaElement & { setSinkId?: unknown }).setSinkId === 'function';
}

export function isAndroidBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent || '');
}

const BLUETOOTH_MIC_PATTERN = /\b(bluetooth|buds|airpods|hands[- ]?free|headset)\b/i;

/**
 * Picks the best built-in phone/device microphone (avoiding Bluetooth headset mics)
 * when the user wants headphone playback + phone microphone capture.
 */
export function findBuiltInPhoneMic(devices: AudioDeviceOption[]): AudioDeviceOption | undefined {
  const nonBluetooth = devices.filter(
    (d) =>
      d.deviceId !== 'default' &&
      d.deviceId !== 'communications' &&
      !BLUETOOTH_MIC_PATTERN.test(d.displayName),
  );
  // Prefer Speakerphone / Built-in / Internal mic if listed
  return (
    nonBluetooth.find((d) => /\b(speakerphone|built[- ]?in|internal|phone|bottom|mic)\b/i.test(d.displayName)) ||
    nonBluetooth[0]
  );
}

export function shouldMirrorCamera(device: VideoDeviceOption | undefined): boolean {
  if (!device) return true;
  return device.group === 'front';
}
