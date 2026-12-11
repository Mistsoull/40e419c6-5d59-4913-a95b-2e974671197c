import { buildRtcConfiguration } from '../domain/iceConfig';
import type { ChatMessage } from '../domain/chat';
import {
  applyAudioSenderQualityParameters,
  applySenderQualityParameters,
  buildAudioConstraints,
  buildVideoConstraints,
  DEFAULT_QUALITY_PROFILE,
  prioritizeVideoCodecs,
  tuneReceiverJitterBuffer,
  tuneSdpForHighQuality,
  VIDEO_QUALITY_PROFILES,
  type VideoQualityId,
} from '../domain/videoQuality';
import { isPolitePeer, type RoomParticipant } from '../domain/roomAuth';
import { getAppEnv } from '../config/env';
import {
  createSignalingTransport,
  type SignalEnvelope,
  type SignalingTransport,
} from './signaling';

export type CallConnectionState =
  | 'idle'
  | 'joining'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'room-full'
  | 'error';

export interface CallStatsSnapshot {
  outboundResolution: string;
  outboundFps: number;
  outboundBitrateMbps: number;
  outboundCodec: string;
  inboundResolution: string;
  inboundFps: number;
  inboundBitrateMbps: number;
  inboundCodec: string;
  rttMs: number;
}

export interface WebRtcEngineListeners {
  onLocalStream: (stream: MediaStream | null) => void;
  onRemoteStream: (stream: MediaStream | null) => void;
  onStateChange: (state: CallConnectionState, message?: string) => void;
  onSignalingMode: (mode: 'supabase' | 'local') => void;
  onStats: (stats: CallStatsSnapshot | null) => void;
  onChatMessage: (message: ChatMessage) => void;
  onPeerJoined?: (peerId: string) => void;
  onRemoteMediaSwitched?: (kind: 'video' | 'audio') => void;
}

export class WebRtcCallEngine {
  private pc: RTCPeerConnection | null = null;
  private videoSender: RTCRtpSender | null = null;
  private audioSender: RTCRtpSender | null = null;
  private signaling: SignalingTransport | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private mediaSwitchQueue: Promise<unknown> = Promise.resolve();

  private clientId = '';
  private remotePeerId: string | null = null;
  private polite = false;
  private makingOffer = false;
  private ignoreOffer = false;
  private isSettingRemoteAnswerPending = false;
  private pendingCandidates: RTCIceCandidateInit[] = [];

  private qualityProfile: VideoQualityId = DEFAULT_QUALITY_PROFILE;
  private activeVideoDeviceId: string | undefined;
  private activeAudioDeviceId: string | undefined;
  private micMuted = false;
  private cameraOff = false;
  private highFidelityRawAudio = false;

  private statsTimer: number | null = null;
  private prevOutBytes = 0;
  private prevOutTs = 0;
  private prevInBytes = 0;
  private prevInTs = 0;
  private iceRestartTimer: number | null = null;

  private listeners: WebRtcEngineListeners;

  constructor(listeners: WebRtcEngineListeners) {
    this.listeners = listeners;
  }

  getActiveVideoDeviceId(): string | undefined {
    return this.activeVideoDeviceId;
  }

  getActiveAudioDeviceId(): string | undefined {
    return this.activeAudioDeviceId;
  }

  getLocalStream(): MediaStream | null {
    return this.localStream;
  }

  async acquireLocalMedia(
    profileId: VideoQualityId,
    videoDeviceId?: string,
    audioDeviceId?: string,
    rawAudio = false,
  ): Promise<MediaStream> {
    this.qualityProfile = profileId;
    this.highFidelityRawAudio = rawAudio;

    const tryGetUserMedia = async (
      video: MediaTrackConstraints | boolean,
      audio: MediaTrackConstraints | boolean,
    ) => navigator.mediaDevices.getUserMedia({ video, audio });

    let stream: MediaStream;
    try {
      stream = await tryGetUserMedia(
        buildVideoConstraints(profileId, videoDeviceId),
        buildAudioConstraints(audioDeviceId, rawAudio),
      );
    } catch {
      // Fallback 1: 1080p30 with requested device
      try {
        stream = await tryGetUserMedia(
          buildVideoConstraints('fhd30', videoDeviceId),
          buildAudioConstraints(audioDeviceId, rawAudio),
        );
      } catch {
        // Fallback 2: relaxed constraints on requested device (or default)
        stream = await tryGetUserMedia(
          videoDeviceId ? { deviceId: { exact: videoDeviceId } } : true,
          audioDeviceId ? { deviceId: { exact: audioDeviceId } } : true,
        );
      }
    }

    const vTrack = stream.getVideoTracks()[0];
    const aTrack = stream.getAudioTracks()[0];
    if (vTrack) {
      this.activeVideoDeviceId = vTrack.getSettings().deviceId || videoDeviceId;
      vTrack.enabled = !this.cameraOff;
      if ('contentHint' in vTrack) {
        vTrack.contentHint = VIDEO_QUALITY_PROFILES[profileId].contentHint;
      }
    }
    if (aTrack) {
      this.activeAudioDeviceId = aTrack.getSettings().deviceId || audioDeviceId;
      aTrack.enabled = !this.micMuted;
    }

    this.stopLocalStream();
    this.localStream = stream;
    this.listeners.onLocalStream(stream);
    return stream;
  }

  async joinRoom(channelKey: string, clientId: string): Promise<void> {
    this.clientId = clientId;
    this.listeners.onStateChange('joining');

    if (!this.localStream) {
      await this.acquireLocalMedia(
        this.qualityProfile,
        this.activeVideoDeviceId,
        this.activeAudioDeviceId,
        this.highFidelityRawAudio,
      );
    }

    const transport = createSignalingTransport({
      onParticipantsChange: (participants) => this.handleParticipantsChange(participants),
      onSignal: (envelope) => {
        void this.handleSignal(envelope);
      },
      onRoomFull: () => {
        this.listeners.onStateChange('room-full', 'Oda dolu (2/2). Başka biri çıkınca tekrar dene.');
      },
      onStatusChange: (status, detail) => {
        if (status === 'error') {
          this.listeners.onStateChange('error', detail || 'Bağlantı hatası');
        }
      },
    });

    this.signaling = transport;
    this.listeners.onSignalingMode(transport.mode);

    const outcome = await transport.join(channelKey, clientId);
    if (outcome === 'room-full') {
      return;
    }

    if (!this.remotePeerId) {
      this.listeners.onStateChange('waiting', 'Karşı taraf bekleniyor...');
    }
  }

  private handleParticipantsChange(participants: RoomParticipant[]): void {
    const other = participants.find((p) => p.clientId !== this.clientId);

    if (!other) {
      if (this.remotePeerId) {
        this.remotePeerId = null;
        this.closePeerConnection();
        this.listeners.onRemoteStream(null);
      }
      this.listeners.onStateChange('waiting', 'Karşı taraf bekleniyor...');
      return;
    }

    if (this.remotePeerId === other.clientId && this.pc) {
      return;
    }

    this.remotePeerId = other.clientId;
    this.polite = isPolitePeer(this.clientId, other.clientId);
    this.listeners.onPeerJoined?.(other.clientId);
    this.setupPeerConnection();
    this.listeners.onStateChange('connecting', 'Bağlanıyor...');
  }

  private setupPeerConnection(): void {
    this.closePeerConnection();

    const env = getAppEnv();
    const rtcConfig = buildRtcConfiguration({
      turnUrls: env.turnUrls,
      turnUsername: env.turnUsername,
      turnCredential: env.turnCredential,
    });

    const pc = new RTCPeerConnection(rtcConfig);
    this.pc = pc;
    this.pendingCandidates = [];
    this.makingOffer = false;
    this.ignoreOffer = false;
    this.isSettingRemoteAnswerPending = false;

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        const sender = pc.addTrack(track, this.localStream);
        if (track.kind === 'video') this.videoSender = sender;
        if (track.kind === 'audio') this.audioSender = sender;
      }
    }

    // On iOS Safari PWA keep play-and-record active; skip if headphone media-playback mode is active
    if (!this.highFidelityRawAudio) {
      try {
        const nav = navigator as Navigator & { audioSession?: { type: string } };
        if (nav.audioSession) {
          nav.audioSession.type = 'play-and-record';
        }
      } catch {
        // Ignore if AudioSession API is unsupported
      }
    }

    // Apply preferred hardware codecs on video transceiver
    this.applyCodecPreferences(pc);

    pc.ontrack = (event) => {
      if (event.receiver) {
        tuneReceiverJitterBuffer(event.receiver);
      }
      const [stream] = event.streams;
      if (stream) {
        this.remoteStream = stream;
        this.listeners.onRemoteStream(new MediaStream(stream.getTracks()));
      } else {
        if (!this.remoteStream) {
          this.remoteStream = new MediaStream();
        }
        this.remoteStream.addTrack(event.track);
        this.listeners.onRemoteStream(new MediaStream(this.remoteStream.getTracks()));
      }
    };

    pc.onicecandidate = ({ candidate }) => {
      if (candidate && this.signaling && this.remotePeerId) {
        void this.signaling.send({ type: 'candidate', candidate: candidate.toJSON() }, this.remotePeerId);
      }
    };

    pc.onnegotiationneeded = async () => {
      if (!this.pc || !this.signaling || !this.remotePeerId) return;
      // Only impolite peer initiates the very first offer unless renegotiating an active connection
      if (this.polite && this.pc.signalingState === 'stable' && !this.pc.currentRemoteDescription) {
        return;
      }
      try {
        this.makingOffer = true;
        const offer = await pc.createOffer();
        if (pc.signalingState !== 'stable') return;
        const tunedOffer: RTCSessionDescriptionInit = {
          type: offer.type,
          sdp: offer.sdp ? tuneSdpForHighQuality(offer.sdp, this.qualityProfile) : offer.sdp,
        };
        await pc.setLocalDescription(tunedOffer);
        await this.signaling.send(
          { type: 'description', description: pc.localDescription!.toJSON() },
          this.remotePeerId,
        );
      } catch {
        // Handled by Perfect Negotiation retry
      } finally {
        this.makingOffer = false;
      }
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      if (state === 'connected') {
        this.clearIceRestartTimer();
        this.listeners.onStateChange('connected');
        void this.applyQualityToActiveSender();
        this.startStatsPolling();
      } else if (state === 'disconnected') {
        this.listeners.onStateChange('reconnecting', 'Bağlantı yenileniyor...');
        this.scheduleIceRestart();
      } else if (state === 'failed') {
        this.listeners.onStateChange('reconnecting', 'Yeniden bağlanıyor...');
        void this.triggerIceRestart();
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        this.clearIceRestartTimer();
        void this.applyQualityToActiveSender();
      } else if (pc.iceConnectionState === 'failed') {
        void this.triggerIceRestart();
      }
    };
  }

  private applyCodecPreferences(pc: RTCPeerConnection): void {
    if (typeof RTCRtpSender === 'undefined' || !RTCRtpSender.getCapabilities) return;
    const caps = RTCRtpSender.getCapabilities('video');
    if (!caps || !caps.codecs || caps.codecs.length === 0) return;

    const prioritized = prioritizeVideoCodecs(caps.codecs);
    for (const transceiver of pc.getTransceivers()) {
      if (transceiver.sender.track?.kind === 'video' && typeof transceiver.setCodecPreferences === 'function') {
        try {
          transceiver.setCodecPreferences(prioritized);
        } catch {
          // Ignore if browser restricts codec list
        }
      }
    }
  }

  private async handleSignal(envelope: SignalEnvelope): Promise<void> {
    if (envelope.payload.type === 'chat') {
      this.listeners.onChatMessage({
        id: envelope.payload.id,
        sender: 'remote',
        text: envelope.payload.text,
        sentAt: envelope.payload.sentAt,
      });
      return;
    }

    if (envelope.payload.type === 'media-switched') {
      this.listeners.onRemoteMediaSwitched?.(envelope.payload.kind);
      return;
    }

    if (!this.pc && envelope.payload.type !== 'bye') {
      this.remotePeerId = envelope.from;
      this.polite = isPolitePeer(this.clientId, envelope.from);
      this.setupPeerConnection();
    }

    const pc = this.pc;
    if (!pc) return;

    if (envelope.payload.type === 'bye') {
      this.remotePeerId = null;
      this.closePeerConnection();
      this.listeners.onRemoteStream(null);
      this.listeners.onStateChange('waiting', 'Karşı taraf ayrıldı. Bekleniyor...');
      return;
    }

    if (envelope.payload.type === 'description') {
      const description = envelope.payload.description;
      const readyForOffer =
        !this.makingOffer &&
        (pc.signalingState === 'stable' || this.isSettingRemoteAnswerPending);
      const offerCollision = description.type === 'offer' && !readyForOffer;

      this.ignoreOffer = !this.polite && offerCollision;
      if (this.ignoreOffer) return;

      try {
        this.isSettingRemoteAnswerPending = description.type === 'answer';
        const tunedRemote: RTCSessionDescriptionInit = {
          type: description.type,
          sdp: description.sdp
            ? tuneSdpForHighQuality(description.sdp, this.qualityProfile)
            : description.sdp,
        };
        await pc.setRemoteDescription(tunedRemote);
        this.isSettingRemoteAnswerPending = false;

        await this.flushPendingCandidates();

        if (description.type === 'offer') {
          const answer = await pc.createAnswer();
          const tunedAnswer: RTCSessionDescriptionInit = {
            type: answer.type,
            sdp: answer.sdp
              ? tuneSdpForHighQuality(answer.sdp, this.qualityProfile)
              : answer.sdp,
          };
          await pc.setLocalDescription(tunedAnswer);
          if (this.signaling && this.remotePeerId) {
            await this.signaling.send(
              { type: 'description', description: pc.localDescription!.toJSON() },
              this.remotePeerId,
            );
          }
        }
        void this.applyQualityToActiveSender();
      } catch {
        this.isSettingRemoteAnswerPending = false;
      }
      return;
    }

    if (envelope.payload.type === 'candidate') {
      const candidate = envelope.payload.candidate;
      if (!pc.remoteDescription) {
        this.pendingCandidates.push(candidate);
        return;
      }
      try {
        await pc.addIceCandidate(candidate);
      } catch {
        if (!this.ignoreOffer) {
          // Ignore stale ICE candidates
        }
      }
    }
  }

  private async flushPendingCandidates(): Promise<void> {
    if (!this.pc || !this.pc.remoteDescription) return;
    const queue = [...this.pendingCandidates];
    this.pendingCandidates = [];
    for (const c of queue) {
      try {
        await this.pc.addIceCandidate(c);
      } catch {
        // Ignore stale candidates
      }
    }
  }

  private scheduleIceRestart(): void {
    this.clearIceRestartTimer();
    this.iceRestartTimer = window.setTimeout(() => {
      void this.triggerIceRestart();
    }, 3500);
  }

  private clearIceRestartTimer(): void {
    if (this.iceRestartTimer !== null) {
      window.clearTimeout(this.iceRestartTimer);
      this.iceRestartTimer = null;
    }
  }

  private async triggerIceRestart(): Promise<void> {
    if (!this.pc || !this.signaling || !this.remotePeerId) return;
    if (this.polite) return; // Let impolite peer drive ICE restart to avoid collision
    try {
      this.makingOffer = true;
      const offer = await this.pc.createOffer({ iceRestart: true });
      const tunedOffer: RTCSessionDescriptionInit = {
        type: offer.type,
        sdp: offer.sdp ? tuneSdpForHighQuality(offer.sdp, this.qualityProfile) : offer.sdp,
      };
      await this.pc.setLocalDescription(tunedOffer);
      await this.signaling.send(
        { type: 'description', description: this.pc.localDescription!.toJSON() },
        this.remotePeerId,
      );
    } catch {
      // Ignore if connection was already closed
    } finally {
      this.makingOffer = false;
    }
  }

  private getVideoSender(): RTCRtpSender | null {
    if (this.videoSender) return this.videoSender;
    if (!this.pc) return null;
    const found =
      this.pc.getSenders().find((s) => s.track?.kind === 'video') ||
      this.pc.getTransceivers().find((t) => t.receiver.track?.kind === 'video')?.sender ||
      null;
    if (found) this.videoSender = found;
    return found;
  }

  private getAudioSender(): RTCRtpSender | null {
    if (this.audioSender) return this.audioSender;
    if (!this.pc) return null;
    const found =
      this.pc.getSenders().find((s) => s.track?.kind === 'audio') ||
      this.pc.getTransceivers().find((t) => t.receiver.track?.kind === 'audio')?.sender ||
      null;
    if (found) this.audioSender = found;
    return found;
  }

  private enqueueMediaSwitch<T>(task: () => Promise<T>): Promise<T> {
    const run = this.mediaSwitchQueue.then(task, task);
    this.mediaSwitchQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async applyQualityToActiveSender(): Promise<void> {
    if (!this.pc) return;
    const videoSender = this.getVideoSender();
    const audioSender = this.getAudioSender();
    if (audioSender) {
      await applyAudioSenderQualityParameters(audioSender);
    }
    if (videoSender) {
      await applySenderQualityParameters(videoSender, this.qualityProfile);
    }
  }

  async sendChatMessage(text: string): Promise<ChatMessage | null> {
    const trimmed = text.trim();
    if (!trimmed || !this.signaling) return null;
    const msg: ChatMessage = {
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sender: 'self',
      text: trimmed,
      sentAt: Date.now(),
    };
    await this.signaling.send({
      type: 'chat',
      id: msg.id,
      text: msg.text,
      sentAt: msg.sentAt,
    });
    return msg;
  }

  /**
   * Seamlessly switches camera / lens without dropping or freezing the WebRTC connection.
   * 1. Detaches sender cleanly via replaceTrack(null) BEFORE stopping the old hardware track.
   * 2. Stops old track so iOS/Android release the hardware camera lock.
   * 3. Acquires new track, attaches via replaceTrack(newTrack), nudges keyframe & notifies peer.
   */
  switchCamera(deviceId: string): Promise<void> {
    return this.enqueueMediaSwitch(async () => {
      const previousDeviceId = this.activeVideoDeviceId;
      const oldVideoTracks = this.localStream ? this.localStream.getVideoTracks() : [];
      const audioTracks = this.localStream ? this.localStream.getAudioTracks() : [];
      const videoSender = this.getVideoSender();

      // Detach sender first so stopping old track never leaves RTCRtpSender in an ended state
      if (videoSender) {
        try {
          await videoSender.replaceTrack(null);
        } catch {
          // ignore
        }
      }

      // Release hardware camera lock before opening the new lens/device
      for (const old of oldVideoTracks) {
        old.stop();
      }

      const acquireForDevice = async (targetId: string): Promise<MediaStream> => {
        const attempts: MediaTrackConstraints[] = [
          buildVideoConstraints(this.qualityProfile, targetId),
          ...(this.qualityProfile !== 'fhd30' ? [buildVideoConstraints('fhd30', targetId)] : []),
          { deviceId: { exact: targetId } },
          { deviceId: { ideal: targetId } },
        ];
        let lastError: unknown;
        for (const videoConstraint of attempts) {
          try {
            return await navigator.mediaDevices.getUserMedia({
              video: videoConstraint,
              audio: false,
            });
          } catch (err) {
            lastError = err;
          }
        }
        throw lastError ?? new Error('Seçilen kamera açılamadı.');
      };

      let newVideoStream: MediaStream;
      try {
        newVideoStream = await acquireForDevice(deviceId);
      } catch (primaryErr) {
        // Recover previous camera so the user is never stuck with a black screen
        if (previousDeviceId && previousDeviceId !== deviceId) {
          try {
            const recovered = await acquireForDevice(previousDeviceId);
            const recTrack = recovered.getVideoTracks()[0];
            if (recTrack) {
              recTrack.enabled = !this.cameraOff;
              if (videoSender) {
                await videoSender.replaceTrack(recTrack);
                await applySenderQualityParameters(videoSender, this.qualityProfile);
              }
              const restoredStream = new MediaStream([...audioTracks, recTrack]);
              this.localStream = restoredStream;
              this.listeners.onLocalStream(restoredStream);
            }
          } catch {
            // ignore recovery error
          }
        }
        throw primaryErr;
      }

      const newTrack = newVideoStream.getVideoTracks()[0];
      if (!newTrack) return;

      this.activeVideoDeviceId = newTrack.getSettings().deviceId || deviceId;
      newTrack.enabled = !this.cameraOff;
      if ('contentHint' in newTrack) {
        newTrack.contentHint = VIDEO_QUALITY_PROFILES[this.qualityProfile].contentHint;
      }

      const updatedStream = new MediaStream([...audioTracks, newTrack]);
      if (this.pc) {
        if (videoSender) {
          await videoSender.replaceTrack(newTrack);
          await applySenderQualityParameters(videoSender, this.qualityProfile);
        } else {
          this.videoSender = this.pc.addTrack(newTrack, updatedStream);
        }
      }

      this.localStream = updatedStream;
      this.listeners.onLocalStream(updatedStream);

      if (this.signaling && this.remotePeerId) {
        void this.signaling.send({ type: 'media-switched', kind: 'video' }, this.remotePeerId);
      }
    });
  }

  switchMicrophone(deviceId: string, rawAudio = this.highFidelityRawAudio): Promise<void> {
    return this.enqueueMediaSwitch(async () => {
      this.highFidelityRawAudio = rawAudio;
      const previousAudioId = this.activeAudioDeviceId;
      const oldAudioTracks = this.localStream ? this.localStream.getAudioTracks() : [];
      const videoTracks = this.localStream ? this.localStream.getVideoTracks() : [];
      const audioSender = this.getAudioSender();

      // Detach sender cleanly BEFORE stopping old audio track
      if (audioSender) {
        try {
          await audioSender.replaceTrack(null);
        } catch {
          // ignore
        }
      }

      // Stop old audio track first so Android AudioManager releases Bluetooth SCO / Speakerphone lock
      for (const old of oldAudioTracks) {
        old.stop();
      }

      const acquireMic = async (targetId: string): Promise<MediaStream> => {
        try {
          return await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: buildAudioConstraints(targetId, rawAudio),
          });
        } catch {
          return await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: { deviceId: { ideal: targetId } },
          });
        }
      };

      let newAudioStream: MediaStream;
      try {
        newAudioStream = await acquireMic(deviceId);
      } catch (primaryErr) {
        if (previousAudioId && previousAudioId !== deviceId) {
          try {
            const recovered = await acquireMic(previousAudioId);
            const recTrack = recovered.getAudioTracks()[0];
            if (recTrack) {
              recTrack.enabled = !this.micMuted;
              if (audioSender) {
                await audioSender.replaceTrack(recTrack);
                await applyAudioSenderQualityParameters(audioSender);
              }
              const restored = new MediaStream([recTrack, ...videoTracks]);
              this.localStream = restored;
              this.listeners.onLocalStream(restored);
            }
          } catch {
            // ignore recovery error
          }
        }
        throw primaryErr;
      }

      const newTrack = newAudioStream.getAudioTracks()[0];
      if (!newTrack) return;

      this.activeAudioDeviceId = newTrack.getSettings().deviceId || deviceId;
      newTrack.enabled = !this.micMuted;

      const updatedStream = new MediaStream([newTrack, ...videoTracks]);
      if (this.pc) {
        if (audioSender) {
          await audioSender.replaceTrack(newTrack);
          await applyAudioSenderQualityParameters(audioSender);
        } else {
          this.audioSender = this.pc.addTrack(newTrack, updatedStream);
        }
      }

      this.localStream = updatedStream;
      this.listeners.onLocalStream(updatedStream);

      if (this.signaling && this.remotePeerId) {
        void this.signaling.send({ type: 'media-switched', kind: 'audio' }, this.remotePeerId);
      }
    });
  }

  async setQualityProfile(profileId: VideoQualityId): Promise<void> {
    this.qualityProfile = profileId;
    if (this.activeVideoDeviceId) {
      await this.switchCamera(this.activeVideoDeviceId);
    } else {
      await this.applyQualityToActiveSender();
    }
  }

  setMicMuted(muted: boolean): void {
    this.micMuted = muted;
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = !muted;
      }
    }
  }

  setCameraOff(off: boolean): void {
    this.cameraOff = off;
    if (this.localStream) {
      for (const track of this.localStream.getVideoTracks()) {
        track.enabled = !off;
      }
    }
  }

  private startStatsPolling(): void {
    this.stopStatsPolling();
    this.prevOutBytes = 0;
    this.prevOutTs = 0;
    this.prevInBytes = 0;
    this.prevInTs = 0;

    this.statsTimer = window.setInterval(async () => {
      if (!this.pc || this.pc.connectionState !== 'connected') return;
      try {
        const stats = await this.pc.getStats();
        const codecs = new Map<string, string>();
        let outRes = '—';
        let outFps = 0;
        let outMbps = 0;
        let outCodec = '—';
        let inRes = '—';
        let inFps = 0;
        let inMbps = 0;
        let inCodec = '—';
        let rttMs = 0;

        stats.forEach((report) => {
          if (report.type === 'codec' && report.mimeType) {
            codecs.set(report.id, String(report.mimeType).replace('video/', '').toUpperCase());
          }
        });

        stats.forEach((report) => {
          if (report.type === 'outbound-rtp' && report.kind === 'video') {
            if (report.frameWidth && report.frameHeight) {
              outRes = `${report.frameWidth}×${report.frameHeight}`;
            }
            outFps = Math.round(report.framesPerSecond || 0);
            if (report.codecId && codecs.has(report.codecId)) {
              outCodec = codecs.get(report.codecId)!;
            }
            if (typeof report.bytesSent === 'number' && typeof report.timestamp === 'number') {
              if (this.prevOutTs > 0 && report.timestamp > this.prevOutTs) {
                const dt = (report.timestamp - this.prevOutTs) / 1000;
                const dBytes = report.bytesSent - this.prevOutBytes;
                outMbps = Math.max(0, (dBytes * 8) / (dt * 1_000_000));
              }
              this.prevOutBytes = report.bytesSent;
              this.prevOutTs = report.timestamp;
            }
          }

          if (report.type === 'inbound-rtp' && report.kind === 'video') {
            if (report.frameWidth && report.frameHeight) {
              inRes = `${report.frameWidth}×${report.frameHeight}`;
            }
            inFps = Math.round(report.framesPerSecond || 0);
            if (report.codecId && codecs.has(report.codecId)) {
              inCodec = codecs.get(report.codecId)!;
            }
            if (typeof report.bytesReceived === 'number' && typeof report.timestamp === 'number') {
              if (this.prevInTs > 0 && report.timestamp > this.prevInTs) {
                const dt = (report.timestamp - this.prevInTs) / 1000;
                const dBytes = report.bytesReceived - this.prevInBytes;
                inMbps = Math.max(0, (dBytes * 8) / (dt * 1_000_000));
              }
              this.prevInBytes = report.bytesReceived;
              this.prevInTs = report.timestamp;
            }
          }

          if (
            report.type === 'candidate-pair' &&
            report.state === 'succeeded' &&
            typeof report.currentRoundTripTime === 'number'
          ) {
            rttMs = Math.round(report.currentRoundTripTime * 1000);
          }
        });

        this.listeners.onStats({
          outboundResolution: outRes,
          outboundFps: outFps,
          outboundBitrateMbps: Number(outMbps.toFixed(2)),
          outboundCodec: outCodec,
          inboundResolution: inRes,
          inboundFps: inFps,
          inboundBitrateMbps: Number(inMbps.toFixed(2)),
          inboundCodec: inCodec,
          rttMs,
        });
      } catch {
        // Ignore transient getStats failures
      }
    }, 2000);
  }

  private stopStatsPolling(): void {
    if (this.statsTimer !== null) {
      window.clearInterval(this.statsTimer);
      this.statsTimer = null;
    }
    this.listeners.onStats(null);
  }

  private closePeerConnection(): void {
    this.clearIceRestartTimer();
    this.stopStatsPolling();
    if (this.pc) {
      this.pc.ontrack = null;
      this.pc.onicecandidate = null;
      this.pc.onnegotiationneeded = null;
      this.pc.onconnectionstatechange = null;
      this.pc.oniceconnectionstatechange = null;
      this.pc.close();
      this.pc = null;
    }
    this.videoSender = null;
    this.audioSender = null;
    this.remoteStream = null;
  }

  private stopLocalStream(): void {
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
  }

  async hangup(): Promise<void> {
    if (this.signaling && this.remotePeerId) {
      try {
        await this.signaling.send({ type: 'bye' }, this.remotePeerId);
      } catch {
        // ignore
      }
    }
    this.remotePeerId = null;
    this.closePeerConnection();
    if (this.signaling) {
      await this.signaling.leave();
      this.signaling = null;
    }
    this.stopLocalStream();
    this.listeners.onLocalStream(null);
    this.listeners.onRemoteStream(null);
    this.listeners.onStateChange('idle');
  }
}
