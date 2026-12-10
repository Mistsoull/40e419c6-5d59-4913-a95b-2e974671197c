import { describe, expect, it } from 'vitest';
import {
  canJoinRoom,
  deriveRoomChannelKey,
  isPolitePeer,
  normalizeRoomName,
  verifyPin,
} from '../domain/roomAuth';
import {
  buildAudioConstraints,
  buildVideoConstraints,
  prioritizeVideoCodecs,
  tuneSdpForHighQuality,
} from '../domain/videoQuality';
import {
  categorizeAudioInputs,
  categorizeAudioOutputs,
  categorizeVideoDevices,
  findBuiltInPhoneMic,
  shouldMirrorCamera,
} from '../domain/mediaDevices';
import { buildRtcConfiguration } from '../domain/iceConfig';
import { appendChatMessage, sanitizeChatText, type ChatMessage } from '../domain/chat';

describe('roomAuth', () => {
  it('verifies PIN strictly and normalizes room names', () => {
    expect(verifyPin('4829', '4829')).toBe(true);
    expect(verifyPin('4820', '4829')).toBe(false);
    expect(verifyPin('', '4829')).toBe(false);
    expect(normalizeRoomName('  Bizim Oda!! ')).toBe('bizim-oda');
  });

  it('derives distinct channel keys for different PINs', async () => {
    const k1 = await deriveRoomChannelKey('bizim-oda', '1234');
    const k2 = await deriveRoomChannelKey('bizim-oda', '5678');
    expect(k1).not.toBe(k2);
    expect(k1.startsWith('call:bizim-oda:')).toBe(true);
  });

  it('enforces max 2 participants per room', () => {
    const onePeer = [{ clientId: 'a', joinedAt: 1 }];
    const twoPeers = [
      { clientId: 'a', joinedAt: 1 },
      { clientId: 'b', joinedAt: 2 },
    ];
    expect(canJoinRoom(onePeer, 'b')).toBe(true);
    expect(canJoinRoom(twoPeers, 'c')).toBe(false);
    expect(canJoinRoom(twoPeers, 'a')).toBe(true);
  });

  it('assigns deterministic opposite polite roles', () => {
    expect(isPolitePeer('aaa', 'zzz')).toBe(true);
    expect(isPolitePeer('zzz', 'aaa')).toBe(false);
  });
});

describe('videoQuality', () => {
  it('builds high-res constraints with exact deviceId when provided', () => {
    const c = buildVideoConstraints('max', 'cam-123');
    expect(c.deviceId).toEqual({ exact: 'cam-123' });
    expect(c.width).toEqual({ ideal: 3840, max: 3840 });
    expect(c.height).toEqual({ ideal: 2160, max: 2160 });
  });

  it('prioritizes H.264 High > H.264 Baseline > AV1 > VP9 > VP8 > RTX', () => {
    const sorted = prioritizeVideoCodecs([
      { mimeType: 'video/VP8' },
      { mimeType: 'video/rtx' },
      { mimeType: 'video/VP9' },
      { mimeType: 'video/AV1' },
      { mimeType: 'video/H264', sdpFmtpLine: 'profile-level-id=42e01f' },
      { mimeType: 'video/H264', sdpFmtpLine: 'profile-level-id=640c1f' },
    ]);
    expect(sorted.map((c) => c.mimeType)).toEqual([
      'video/H264',
      'video/H264',
      'video/AV1',
      'video/VP9',
      'video/VP8',
      'video/rtx',
    ]);
    expect(sorted[0].sdpFmtpLine).toContain('640c1f');
  });

  it('raises video and Opus audio bitrates in SDP', () => {
    const sampleSdp = [
      'v=0',
      'm=audio 9 UDP/TLS/RTP/SAVPF 111',
      'c=IN IP4 0.0.0.0',
      'a=rtpmap:111 opus/48000/2',
      'a=fmtp:111 minptime=10;useinbandfec=1',
      'm=video 9 UDP/TLS/RTP/SAVPF 96',
      'c=IN IP4 0.0.0.0',
      'a=rtpmap:96 H264/90000',
      'a=fmtp:96 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=640c1f',
    ].join('\r\n');

    const tuned = tuneSdpForHighQuality(sampleSdp, 'max');
    expect(tuned).toContain('b=AS:10000');
    expect(tuned).toContain('x-google-max-bitrate=10000');
    expect(tuned).toContain('x-google-start-bitrate=2500');
    expect(tuned).toContain('x-google-min-bitrate=350');
    expect(tuned).toContain('maxaveragebitrate=96000');
    expect(tuned).toContain('usedtx=0');
  });

  it('disables AEC/NS/AGC in headphonePhoneMicMode to keep Android A2DP Media audio active', () => {
    const normal = buildAudioConstraints({ headphonePhoneMicMode: false });
    expect(normal.echoCancellation).toBe(true);
    expect(normal.noiseSuppression).toBe(true);
    expect(normal.autoGainControl).toBe(true);

    const hpMode = buildAudioConstraints({ deviceId: 'phone-mic', headphonePhoneMicMode: true });
    expect(hpMode.echoCancellation).toBe(false);
    expect(hpMode.noiseSuppression).toBe(false);
    expect(hpMode.autoGainControl).toBe(false);
    expect(hpMode.deviceId).toEqual({ exact: 'phone-mic' });
  });
});

describe('mediaDevices', () => {
  it('lists multiple front, back, and virtual cameras separately', () => {
    const list = categorizeVideoDevices([
      { deviceId: '1', kind: 'videoinput', label: 'Back Ultra Wide Camera' },
      { deviceId: '2', kind: 'videoinput', label: 'Front TrueDepth Camera' },
      { deviceId: '3', kind: 'videoinput', label: 'Camo Studio Camera' },
      { deviceId: '4', kind: 'videoinput', label: 'Front Desk View Camera' },
      { deviceId: '5', kind: 'videoinput', label: 'Back Telephoto Camera' },
      { deviceId: '6', kind: 'audioinput', label: 'Built-in Mic' },
    ]);

    expect(list).toHaveLength(5);
    expect(list.filter((d) => d.group === 'front')).toHaveLength(2);
    expect(list.filter((d) => d.group === 'back')).toHaveLength(2);
    expect(list.filter((d) => d.group === 'external')).toHaveLength(1);
    expect(shouldMirrorCamera(list.find((d) => d.deviceId === '2'))).toBe(true);
    expect(shouldMirrorCamera(list.find((d) => d.deviceId === '1'))).toBe(false);
    expect(shouldMirrorCamera(list.find((d) => d.deviceId === '3'))).toBe(false);
  });

  it('separates audio input (mic) and audio output (speaker) devices', () => {
    const raw = [
      { deviceId: 'mic-1', kind: 'audioinput' as const, label: 'AirPods Mic' },
      { deviceId: 'spk-1', kind: 'audiooutput' as const, label: 'AirPods Speaker' },
      { deviceId: 'spk-2', kind: 'audiooutput' as const, label: 'Phone Speaker' },
    ];
    expect(categorizeAudioInputs(raw)).toHaveLength(1);
    expect(categorizeAudioOutputs(raw)).toHaveLength(2);

    const builtIn = findBuiltInPhoneMic([
      { deviceId: 'default', displayName: 'Default' },
      { deviceId: 'bt', displayName: 'Bluetooth headset' },
      { deviceId: 'phone', displayName: 'Speakerphone' },
    ]);
    expect(builtIn?.deviceId).toBe('phone');

    const germanCams = categorizeVideoDevices([
      { deviceId: 'de-1', kind: 'videoinput', label: 'Frontkamera' },
      { deviceId: 'de-2', kind: 'videoinput', label: 'Rückkamera Ultraweitwinkel' },
    ]);
    expect(germanCams.find((d) => d.deviceId === 'de-1')?.group).toBe('front');
    expect(germanCams.find((d) => d.deviceId === 'de-2')?.group).toBe('back');
    expect(shouldMirrorCamera(germanCams.find((d) => d.deviceId === 'de-1'))).toBe(true);
  });
});

describe('iceConfig', () => {
  it('includes STUN by default and appends TURN when env is configured', () => {
    const stunOnly = buildRtcConfiguration({});
    expect(stunOnly.iceServers?.length).toBeGreaterThanOrEqual(2);

    const withTurn = buildRtcConfiguration({
      turnUrls: 'turn:relay.example.com:80,turn:relay.example.com:443?transport=tcp',
      turnUsername: 'user',
      turnCredential: 'pass',
    });
    expect(withTurn.iceServers?.length).toBe((stunOnly.iceServers?.length || 0) + 1);
  });
});

describe('chat', () => {
  it('sanitizes text, deduplicates by id, and caps history length', () => {
    expect(sanitizeChatText('  merhaba\r\ndünya  ')).toBe('merhaba\ndünya');
    expect(sanitizeChatText('   ')).toBe('');

    const m1: ChatMessage = { id: '1', sender: 'self', text: 'selam', sentAt: 100 };
    const m2: ChatMessage = { id: '2', sender: 'remote', text: 'naber', sentAt: 200 };
    const m3: ChatMessage = { id: '3', sender: 'self', text: 'iyi', sentAt: 300 };

    let list: ChatMessage[] = [];
    list = appendChatMessage(list, m1, 2);
    list = appendChatMessage(list, m1, 2); // duplicate ignored
    expect(list).toHaveLength(1);
    list = appendChatMessage(list, m2, 2);
    list = appendChatMessage(list, m3, 2);
    expect(list.map((m) => m.id)).toEqual(['2', '3']);
  });
});
