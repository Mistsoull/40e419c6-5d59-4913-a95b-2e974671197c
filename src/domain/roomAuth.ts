export const MAX_ROOM_PARTICIPANTS = 2;

export function normalizeRoomName(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'bizim-oda';
}

export function verifyPin(inputPin: string, expectedPin: string): boolean {
  const a = inputPin.trim();
  const b = expectedPin.trim();
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Derives an opaque channel name from room + PIN using SHA-256 so nobody
 * without the PIN can subscribe to the same signaling channel.
 */
export async function deriveRoomChannelKey(roomName: string, pin: string): Promise<string> {
  const normalized = normalizeRoomName(roomName);
  const payload = `duo-call:v1:${normalized}:${pin.trim()}`;
  const data = new TextEncoder().encode(payload);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashHex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 24);
  return `call:${normalized}:${hashHex}`;
}

export interface RoomParticipant {
  clientId: string;
  joinedAt: number;
}

export function canJoinRoom(
  existingParticipants: RoomParticipant[],
  selfClientId: string,
  maxParticipants: number = MAX_ROOM_PARTICIPANTS,
): boolean {
  const uniqueOthers = new Set(
    existingParticipants
      .map((p) => p.clientId)
      .filter((id) => id && id !== selfClientId),
  );
  return uniqueOthers.size < maxParticipants;
}

/**
 * Deterministic WebRTC Perfect Negotiation role assignment:
 * The lexicographically smaller clientId is polite (yields on glare).
 */
export function isPolitePeer(selfClientId: string, remoteClientId: string): boolean {
  return selfClientId.localeCompare(remoteClientId) < 0;
}

export function generateClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `peer-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
