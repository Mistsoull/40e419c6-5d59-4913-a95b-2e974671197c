import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { canJoinRoom, MAX_ROOM_PARTICIPANTS, type RoomParticipant } from '../domain/roomAuth';
import { getAppEnv } from '../config/env';

export type SignalPayload =
  | { type: 'description'; description: RTCSessionDescriptionInit }
  | { type: 'candidate'; candidate: RTCIceCandidateInit }
  | { type: 'renegotiate' }
  | { type: 'media-switched'; kind: 'video' | 'audio' }
  | { type: 'chat'; id: string; text: string; sentAt: number }
  | { type: 'bye' };

export interface SignalEnvelope {
  from: string;
  to?: string;
  payload: SignalPayload;
}

export interface SignalingCallbacks {
  onParticipantsChange: (participants: RoomParticipant[]) => void;
  onSignal: (envelope: SignalEnvelope) => void;
  onRoomFull: () => void;
  onStatusChange: (status: 'connecting' | 'connected' | 'disconnected' | 'error', detail?: string) => void;
}

export interface SignalingTransport {
  mode: 'supabase' | 'local';
  join(channelKey: string, clientId: string): Promise<'joined' | 'room-full'>;
  send(payload: SignalPayload, to?: string): Promise<void>;
  leave(): Promise<void>;
}

let cachedSupabase: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient | null {
  const env = getAppEnv();
  if (!env.hasSupabase) return null;
  if (!cachedSupabase) {
    cachedSupabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { params: { eventsPerSecond: 20 } },
    });
  }
  return cachedSupabase;
}

class SupabaseSignaling implements SignalingTransport {
  readonly mode = 'supabase' as const;
  private channel: RealtimeChannel | null = null;
  private clientId = '';
  private callbacks: SignalingCallbacks;
  private client: SupabaseClient;

  constructor(client: SupabaseClient, callbacks: SignalingCallbacks) {
    this.client = client;
    this.callbacks = callbacks;
  }

  private extractParticipants(): RoomParticipant[] {
    if (!this.channel) return [];
    const state = this.channel.presenceState<{ clientId?: string; joinedAt?: number }>();
    const map = new Map<string, RoomParticipant>();
    for (const [key, entries] of Object.entries(state)) {
      for (const entry of entries) {
        const id = entry.clientId || key;
        if (!id) continue;
        const existing = map.get(id);
        const joinedAt = entry.joinedAt || Date.now();
        if (!existing || joinedAt < existing.joinedAt) {
          map.set(id, { clientId: id, joinedAt });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.joinedAt - b.joinedAt);
  }

  async join(channelKey: string, clientId: string): Promise<'joined' | 'room-full'> {
    await this.leave();
    this.clientId = clientId;
    this.callbacks.onStatusChange('connecting');

    return new Promise<'joined' | 'room-full'>((resolve, reject) => {
      let settled = false;
      const ch = this.client.channel(channelKey, {
        config: {
          broadcast: { self: false, ack: false },
          presence: { key: clientId },
        },
      });
      this.channel = ch;

      ch.on('broadcast', { event: 'signal' }, ({ payload }) => {
        const env = payload as SignalEnvelope;
        if (!env || env.from === this.clientId) return;
        if (env.to && env.to !== this.clientId) return;
        this.callbacks.onSignal(env);
      });

      ch.on('presence', { event: 'sync' }, () => {
        const participants = this.extractParticipants();
        this.callbacks.onParticipantsChange(participants);
      });

      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          // Wait briefly for initial presence sync to detect existing participants
          await new Promise((r) => setTimeout(r, 350));
          const current = this.extractParticipants();
          if (!canJoinRoom(current, this.clientId, MAX_ROOM_PARTICIPANTS)) {
            await this.leave();
            this.callbacks.onRoomFull();
            if (!settled) {
              settled = true;
              resolve('room-full');
            }
            return;
          }

          const trackRes = await ch.track({
            clientId: this.clientId,
            joinedAt: Date.now(),
          });

          if (trackRes !== 'ok') {
            this.callbacks.onStatusChange('error', 'Oda kaydı başarısız oldu.');
            if (!settled) {
              settled = true;
              reject(new Error('Presence track failed'));
            }
            return;
          }

          // Re-verify after track in case two peers joined at the exact same millisecond
          await new Promise((r) => setTimeout(r, 250));
          const afterTrack = this.extractParticipants();
          const myIndex = afterTrack.findIndex((p) => p.clientId === this.clientId);
          if (afterTrack.length > MAX_ROOM_PARTICIPANTS && myIndex >= MAX_ROOM_PARTICIPANTS) {
            await this.leave();
            this.callbacks.onRoomFull();
            if (!settled) {
              settled = true;
              resolve('room-full');
            }
            return;
          }

          this.callbacks.onStatusChange('connected');
          this.callbacks.onParticipantsChange(afterTrack);
          if (!settled) {
            settled = true;
            resolve('joined');
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          this.callbacks.onStatusChange('error', 'Sinyalizasyon bağlantısı kurulamadı.');
          if (!settled) {
            settled = true;
            reject(new Error(`Supabase channel status: ${status}`));
          }
        } else if (status === 'CLOSED') {
          this.callbacks.onStatusChange('disconnected');
        }
      });
    });
  }

  async send(payload: SignalPayload, to?: string): Promise<void> {
    if (!this.channel) return;
    await this.channel.send({
      type: 'broadcast',
      event: 'signal',
      payload: { from: this.clientId, to, payload } satisfies SignalEnvelope,
    });
  }

  async leave(): Promise<void> {
    if (!this.channel) return;
    const ch = this.channel;
    this.channel = null;
    try {
      await ch.untrack();
    } catch {
      // ignore
    }
    try {
      await this.client.removeChannel(ch);
    } catch {
      // ignore
    }
  }
}

/**
 * Local same-browser tab fallback using BroadcastChannel so the app can be tested
 * across two tabs on localhost even before Supabase credentials are configured.
 */
class LocalBroadcastSignaling implements SignalingTransport {
  readonly mode = 'local' as const;
  private bc: BroadcastChannel | null = null;
  private clientId = '';
  private joinedAt = 0;
  private peers = new Map<string, RoomParticipant>();
  private heartbeatTimer: number | null = null;
  private callbacks: SignalingCallbacks;

  constructor(callbacks: SignalingCallbacks) {
    this.callbacks = callbacks;
  }

  private emitParticipants(): void {
    const list = Array.from(this.peers.values()).sort((a, b) => a.joinedAt - b.joinedAt);
    this.callbacks.onParticipantsChange(list);
  }

  async join(channelKey: string, clientId: string): Promise<'joined' | 'room-full'> {
    await this.leave();
    this.clientId = clientId;
    this.joinedAt = Date.now();
    this.peers.clear();
    this.callbacks.onStatusChange('connecting');

    const bc = new BroadcastChannel(`duo-call:${channelKey}`);
    this.bc = bc;

    bc.onmessage = (event) => {
      const msg = event.data as
        | { kind: 'ping' | 'pong'; clientId: string; joinedAt: number }
        | { kind: 'leave'; clientId: string }
        | { kind: 'signal'; envelope: SignalEnvelope };

      if (!msg) return;
      if (msg.kind === 'ping' || msg.kind === 'pong') {
        if (msg.clientId === this.clientId) return;
        this.peers.set(msg.clientId, { clientId: msg.clientId, joinedAt: msg.joinedAt });
        if (msg.kind === 'ping') {
          bc.postMessage({ kind: 'pong', clientId: this.clientId, joinedAt: this.joinedAt });
        }
        this.emitParticipants();
      } else if (msg.kind === 'leave') {
        if (this.peers.delete(msg.clientId)) {
          this.emitParticipants();
        }
      } else if (msg.kind === 'signal') {
        if (msg.envelope.from === this.clientId) return;
        if (msg.envelope.to && msg.envelope.to !== this.clientId) return;
        this.callbacks.onSignal(msg.envelope);
      }
    };

    bc.postMessage({ kind: 'ping', clientId: this.clientId, joinedAt: this.joinedAt });
    await new Promise((r) => setTimeout(r, 250));

    if (!canJoinRoom(Array.from(this.peers.values()), this.clientId, MAX_ROOM_PARTICIPANTS)) {
      await this.leave();
      this.callbacks.onRoomFull();
      return 'room-full';
    }

    this.peers.set(this.clientId, { clientId: this.clientId, joinedAt: this.joinedAt });
    this.callbacks.onStatusChange('connected');
    this.emitParticipants();

    this.heartbeatTimer = window.setInterval(() => {
      bc.postMessage({ kind: 'pong', clientId: this.clientId, joinedAt: this.joinedAt });
    }, 3000);

    return 'joined';
  }

  async send(payload: SignalPayload, to?: string): Promise<void> {
    if (!this.bc) return;
    this.bc.postMessage({
      kind: 'signal',
      envelope: { from: this.clientId, to, payload } satisfies SignalEnvelope,
    });
  }

  async leave(): Promise<void> {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.bc) {
      try {
        this.bc.postMessage({ kind: 'leave', clientId: this.clientId });
        this.bc.close();
      } catch {
        // ignore
      }
      this.bc = null;
    }
    this.peers.clear();
  }
}

export function createSignalingTransport(callbacks: SignalingCallbacks): SignalingTransport {
  const client = getSupabaseClient();
  if (client) {
    return new SupabaseSignaling(client, callbacks);
  }
  return new LocalBroadcastSignaling(callbacks);
}
