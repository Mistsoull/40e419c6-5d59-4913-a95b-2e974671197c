export type VideoQualityId = 'max' | 'fhd30' | 'fhd60' | 'hd30';

export interface VideoQualityProfile {
  id: VideoQualityId;
  label: string;
  shortLabel: string;
  description: string;
  idealWidth: number;
  idealHeight: number;
  maxWidth: number;
  maxHeight: number;
  idealFps: number;
  maxFps: number;
  /** Target maximum video bitrate in bits per second */
  maxBitrateBps: number;
  /** Start/min bitrate hints for SDP in kbps (low min prevents bufferbloat freeze-ups) */
  startBitrateKbps: number;
  minBitrateKbps: number;
  maxBitrateKbps: number;
  degradationPreference: RTCDegradationPreference;
  contentHint: 'detail' | 'motion';
}

/**
 * Default profile is 'fhd30' (1080p @ 30fps, balanced adaptation):
 * - Visually crisp on phones & desktops without massive 4K keyframe spikes
 * - Low minBitrateKbps allows WebRTC GCC to breathe smoothly on Wi-Fi / 4G/5G dips
 *   instead of causing bufferbloat freeze -> fast-forward catch-up bursts.
 */
export const DEFAULT_QUALITY_PROFILE: VideoQualityId = 'fhd30';

export const VIDEO_QUALITY_PROFILES: Record<VideoQualityId, VideoQualityProfile> = {
  max: {
    id: 'max',
    label: 'Maksimum (4K / En Yüksek)',
    shortLabel: 'MAX',
    description: 'Cihaz kamerasının sunduğu en yüksek çözünürlük, 10 Mbps tavan',
    idealWidth: 3840,
    idealHeight: 2160,
    maxWidth: 3840,
    maxHeight: 2160,
    idealFps: 30,
    maxFps: 30,
    maxBitrateBps: 10_000_000,
    startBitrateKbps: 2_500,
    minBitrateKbps: 350,
    maxBitrateKbps: 10_000,
    degradationPreference: 'balanced',
    contentHint: 'detail',
  },
  fhd30: {
    id: 'fhd30',
    label: 'Full HD Net (1080p • 30 fps)',
    shortLabel: '1080p',
    description: 'Takılmasız cam gibi netlik, akıllı adaptif 5.5 Mbps tavan',
    idealWidth: 1920,
    idealHeight: 1080,
    maxWidth: 1920,
    maxHeight: 1080,
    idealFps: 30,
    maxFps: 30,
    maxBitrateBps: 5_500_000,
    startBitrateKbps: 1_800,
    minBitrateKbps: 250,
    maxBitrateKbps: 5_500,
    degradationPreference: 'balanced',
    contentHint: 'motion',
  },
  fhd60: {
    id: 'fhd60',
    label: 'Full HD Akıcı (1080p • 60 fps)',
    shortLabel: '1080p60',
    description: 'Ultra akıcı hareket, 8 Mbps tavan',
    idealWidth: 1920,
    idealHeight: 1080,
    maxWidth: 1920,
    maxHeight: 1080,
    idealFps: 60,
    maxFps: 60,
    maxBitrateBps: 8_000_000,
    startBitrateKbps: 2_200,
    minBitrateKbps: 300,
    maxBitrateKbps: 8_000,
    degradationPreference: 'balanced',
    contentHint: 'motion',
  },
  hd30: {
    id: 'hd30',
    label: 'Dengeli HD (720p • 30 fps)',
    shortLabel: '720p',
    description: 'Zayıf mobil internet bağlantıları için kararlı HD',
    idealWidth: 1280,
    idealHeight: 720,
    maxWidth: 1280,
    maxHeight: 720,
    idealFps: 30,
    maxFps: 30,
    maxBitrateBps: 2_500_000,
    startBitrateKbps: 1_000,
    minBitrateKbps: 180,
    maxBitrateKbps: 2_500,
    degradationPreference: 'maintain-framerate',
    contentHint: 'motion',
  },
};

export const QUALITY_PROFILE_ORDER: VideoQualityId[] = ['fhd30', 'max', 'fhd60', 'hd30'];

export function buildVideoConstraints(
  profileId: VideoQualityId,
  deviceId?: string,
): MediaTrackConstraints {
  const p = VIDEO_QUALITY_PROFILES[profileId];
  const constraints: MediaTrackConstraints = {
    width: { ideal: p.idealWidth, max: p.maxWidth },
    height: { ideal: p.idealHeight, max: p.maxHeight },
    frameRate: { ideal: p.idealFps, max: p.maxFps },
  };
  if (deviceId) {
    constraints.deviceId = { exact: deviceId };
  } else {
    constraints.facingMode = { ideal: 'user' };
  }
  return constraints;
}

export interface AudioConstraintOptions {
  deviceId?: string;
  /**
   * Disables ALL hardware voice-communication DSP (AEC/NS/AGC) so Android Chrome
   * stays out of MODE_IN_COMMUNICATION (HFP/SCO) and lets Bluetooth headphones
   * stay on A2DP Media Audio while capturing from the built-in phone mic.
   */
  headphonePhoneMicMode?: boolean;
}

export function buildAudioConstraints(
  deviceIdOrOptions?: string | AudioConstraintOptions,
  headphonePhoneMicModeLegacy = false,
): MediaTrackConstraints {
  const opts: AudioConstraintOptions =
    typeof deviceIdOrOptions === 'string' || deviceIdOrOptions === undefined
      ? { deviceId: deviceIdOrOptions, headphonePhoneMicMode: headphonePhoneMicModeLegacy }
      : deviceIdOrOptions;

  const hpMode = Boolean(opts.headphonePhoneMicMode);
  const constraints: MediaTrackConstraints & Record<string, unknown> = {
    echoCancellation: !hpMode,
    noiseSuppression: !hpMode,
    autoGainControl: !hpMode,
    sampleRate: { ideal: 48000 },
    channelCount: { ideal: 1 },
  };
  if (hpMode) {
    // Legacy Chromium Android hints to guarantee AudioSource.MIC (not VOICE_COMMUNICATION)
    constraints.googEchoCancellation = false;
    constraints.googAutoGainControl = false;
    constraints.googNoiseSuppression = false;
    constraints.googHighpassFilter = false;
  }
  if (opts.deviceId) {
    constraints.deviceId = { exact: opts.deviceId };
  }
  return constraints;
}

export interface SimpleCodecCapability {
  mimeType: string;
  sdpFmtpLine?: string;
  clockRate?: number;
  channels?: number;
}

/**
 * Ranks video codecs to favor hardware-accelerated low-latency encoding on iOS/Android & Desktop:
 * 1. H.264 High / Constrained Baseline (hardware on iPhone & Galaxy, crisp & zero thermal stalls)
 * 2. AV1
 * 3. VP9
 * 4. VP8
 * Preserves RTX / RED / ULPFEC packet-loss recovery codecs right after video codecs.
 */
export function prioritizeVideoCodecs<T extends SimpleCodecCapability>(codecs: T[]): T[] {
  const score = (codec: T): number => {
    const mime = codec.mimeType.toLowerCase();
    const fmtp = (codec.sdpFmtpLine || '').toLowerCase();
    if (mime === 'video/h264') {
      if (fmtp.includes('profile-level-id=640c') || fmtp.includes('profile-level-id=6400')) {
        return 100;
      }
      if (fmtp.includes('profile-level-id=42e0')) {
        return 95;
      }
      return 90;
    }
    if (mime === 'video/av1') return 85;
    if (mime === 'video/vp9') return 80;
    if (mime === 'video/vp8') return 60;
    if (mime === 'video/rtx' || mime === 'video/red' || mime === 'video/ulpfec') return 50;
    return 10;
  };

  return [...codecs].sort((a, b) => score(b) - score(a));
}

/**
 * Tunes SDP with adaptive start/max bitrate ceilings (keeping min-bitrate low so
 * congestion control can gracefully adapt without router bufferbloat stalls) and
 * resilient Opus audio (96 kbps, in-band FEC enabled, DTX disabled for zero speech clipping).
 */
export function tuneSdpForHighQuality(sdp: string, profileId: VideoQualityId): string {
  const p = VIDEO_QUALITY_PROFILES[profileId];
  const lines = sdp.split('\r\n');
  const result: string[] = [];

  let inVideoSection = false;
  let inAudioSection = false;
  let videoBAsInserted = false;
  const videoPayloadTypes = new Set<string>();
  let opusPayloadType: string | null = null;

  for (const line of lines) {
    if (line.startsWith('m=video')) {
      inVideoSection = true;
      inAudioSection = false;
    } else if (line.startsWith('m=audio')) {
      inVideoSection = false;
      inAudioSection = true;
    } else if (line.startsWith('m=')) {
      inVideoSection = false;
      inAudioSection = false;
    }

    if (inVideoSection && line.startsWith('a=rtpmap:')) {
      const match = /^a=rtpmap:(\d+)\s+(H264|VP9|AV1|VP8)\//i.exec(line);
      if (match) videoPayloadTypes.add(match[1]);
    }
    if (inAudioSection && line.startsWith('a=rtpmap:')) {
      const match = /^a=rtpmap:(\d+)\s+opus\//i.exec(line);
      if (match) opusPayloadType = match[1];
    }
  }

  inVideoSection = false;
  inAudioSection = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (line.startsWith('m=video')) {
      inVideoSection = true;
      inAudioSection = false;
      videoBAsInserted = false;
      result.push(line);
      continue;
    }
    if (line.startsWith('m=audio')) {
      inVideoSection = false;
      inAudioSection = true;
      result.push(line);
      continue;
    }
    if (line.startsWith('m=')) {
      inVideoSection = false;
      inAudioSection = false;
      result.push(line);
      continue;
    }

    if (inVideoSection) {
      if (line.startsWith('b=AS:') || line.startsWith('b=TIAS:')) {
        continue;
      }
      result.push(line);
      if (line.startsWith('c=IN') && !videoBAsInserted) {
        result.push(`b=AS:${p.maxBitrateKbps}`);
        result.push(`b=TIAS:${p.maxBitrateBps}`);
        videoBAsInserted = true;
      }

      if (line.startsWith('a=fmtp:')) {
        const match = /^a=fmtp:(\d+)\s+(.*)$/.exec(line);
        if (match && videoPayloadTypes.has(match[1])) {
          const pt = match[1];
          const cleaned = match[2]
            .replace(/;?x-google-(min|max|start)-bitrate=\d+/g, '')
            .replace(/^;+|;+$/g, '');
          const extra = `x-google-min-bitrate=${p.minBitrateKbps};x-google-start-bitrate=${p.startBitrateKbps};x-google-max-bitrate=${p.maxBitrateKbps}`;
          result[result.length - 1] = `a=fmtp:${pt} ${cleaned ? `${cleaned};${extra}` : extra}`;
        }
      }
      continue;
    }

    if (inAudioSection && opusPayloadType && line.startsWith(`a=fmtp:${opusPayloadType} `)) {
      const cleaned = line
        .replace(/;?maxaveragebitrate=\d+/g, '')
        .replace(/;?useinbandfec=\d+/g, '')
        .replace(/;?usedtx=\d+/g, '');
      result.push(`${cleaned};maxaveragebitrate=96000;useinbandfec=1;usedtx=0`);
      continue;
    }

    result.push(line);
  }

  return result.join('\r\n');
}

/**
 * Applies adaptive high-bitrate parameters to the active video RTCRtpSender.
 * Video uses 'medium' networkPriority so audio packets always win on congested links.
 */
export async function applySenderQualityParameters(
  sender: RTCRtpSender,
  profileId: VideoQualityId,
): Promise<void> {
  const p = VIDEO_QUALITY_PROFILES[profileId];
  try {
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    params.encodings = params.encodings.map((enc) => ({
      ...enc,
      maxBitrate: p.maxBitrateBps,
      maxFramerate: p.maxFps,
      scaleResolutionDownBy: 1.0,
      priority: 'medium',
      networkPriority: 'medium',
    }));
    params.degradationPreference = p.degradationPreference;
    await sender.setParameters(params);
  } catch {
    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      params.encodings[0] = {
        ...params.encodings[0],
        maxBitrate: p.maxBitrateBps,
        maxFramerate: p.maxFps,
        scaleResolutionDownBy: 1.0,
      };
      await sender.setParameters(params);
    } catch {
      // Ignore if browser locks sender parameters before negotiation completes
    }
  }
}

/**
 * Gives the audio RTCRtpSender highest DSCP / transport priority so voice never freezes
 * or speeds up even when video packets encounter momentary mobile/Wi-Fi congestion.
 */
export async function applyAudioSenderQualityParameters(sender: RTCRtpSender): Promise<void> {
  try {
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    params.encodings = params.encodings.map((enc) => ({
      ...enc,
      maxBitrate: 96_000,
      priority: 'high',
      networkPriority: 'high',
    }));
    await sender.setParameters(params);
  } catch {
    // Ignore on browsers that don't expose audio sender encodings
  }
}

/**
 * Caps inbound jitter buffer buildup so momentary packet delays don't accumulate
 * into multi-second freeze -> fast-forward catch-up bursts.
 */
export function tuneReceiverJitterBuffer(receiver: RTCRtpReceiver): void {
  const targetMs = receiver.track?.kind === 'audio' ? 60 : 80;
  const rec = receiver as unknown as {
    jitterBufferTarget?: number | null;
    playoutDelayHint?: number | null;
  };
  try {
    if ('jitterBufferTarget' in rec) {
      rec.jitterBufferTarget = targetMs;
    } else if ('playoutDelayHint' in rec) {
      rec.playoutDelayHint = targetMs / 1000;
    }
  } catch {
    // Ignore if browser disallows setting jitter buffer hint
  }
}
