export interface TurnEnvConfig {
  turnUrls?: string;
  turnUsername?: string;
  turnCredential?: string;
}

const DEFAULT_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export function buildRtcConfiguration(env: TurnEnvConfig): RTCConfiguration {
  const iceServers: RTCIceServer[] = [...DEFAULT_STUN_SERVERS];

  const rawUrls = (env.turnUrls || '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  if (rawUrls.length > 0 && env.turnUsername && env.turnCredential) {
    iceServers.push({
      urls: rawUrls.length === 1 ? rawUrls[0] : rawUrls,
      username: env.turnUsername.trim(),
      credential: env.turnCredential.trim(),
    });
  }

  return {
    iceServers,
    iceCandidatePoolSize: 10,
    bundlePolicy: 'max-bundle',
    rtcpMuxPolicy: 'require',
  };
}
