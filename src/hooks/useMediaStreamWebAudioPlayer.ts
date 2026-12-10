import { useEffect, useRef } from 'react';

type SinkCapableAudioContext = AudioContext & {
  setSinkId?: (sinkId: string) => Promise<void>;
};

/**
 * Routes a remote WebRTC audio stream through Web Audio API using
 * `latencyHint: 'playback'` (Android STREAM_MUSIC / Bluetooth A2DP).
 *
 * Why this solves Bluetooth headphones + phone mic on Android:
 * Standard `<video>` WebRTC playback forces Android into MODE_IN_COMMUNICATION
 * (STREAM_VOICE_CALL), which refuses to play on Bluetooth A2DP when the HFP
 * "Calls" profile is disabled. Muting `<video>` and playing via a playback
 * AudioContext routes remote voice directly to A2DP headphones (e.g. Galaxy Buds 3)
 * while capturing from the phone's built-in microphone.
 */
export function useMediaStreamWebAudioPlayer(
  remoteStream: MediaStream | null,
  enabled: boolean,
  audioOutputId?: string,
) {
  const ctxRef = useRef<SinkCapableAudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const hiddenAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const cleanupNodes = () => {
      try {
        sourceRef.current?.disconnect();
      } catch {
        // ignore
      }
      sourceRef.current = null;

      try {
        gainRef.current?.disconnect();
      } catch {
        // ignore
      }
      gainRef.current = null;

      if (hiddenAudioRef.current) {
        hiddenAudioRef.current.srcObject = null;
      }
    };

    if (!enabled || !remoteStream) {
      cleanupNodes();
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        void ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    // Chrome bug workaround (#933677): a muted <audio> element bound to the remote stream
    // ensures Chromium keeps decoding incoming RTP audio packets for createMediaStreamSource.
    if (!hiddenAudioRef.current) {
      const a = document.createElement('audio');
      a.muted = true;
      a.autoplay = true;
      a.setAttribute('playsinline', '');
      hiddenAudioRef.current = a;
    }
    hiddenAudioRef.current.srcObject = remoteStream;
    void hiddenAudioRef.current.play().catch(() => {});

    const attachAudioGraph = () => {
      cleanupNodes();
      const audioTracks = remoteStream.getAudioTracks();
      if (audioTracks.length === 0) return;

      if (!ctxRef.current || ctxRef.current.state === 'closed') {
        ctxRef.current = new AudioCtx({ latencyHint: 'playback' }) as SinkCapableAudioContext;
      }
      const ctx = ctxRef.current;

      if (audioOutputId && typeof ctx.setSinkId === 'function') {
        void ctx.setSinkId(audioOutputId).catch(() => {});
      }

      const audioOnlyStream = new MediaStream(audioTracks);
      const source = ctx.createMediaStreamSource(audioOnlyStream);
      const gain = ctx.createGain();
      gain.gain.value = 1.0;

      source.connect(gain);
      gain.connect(ctx.destination);

      sourceRef.current = source;
      gainRef.current = gain;

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    };

    attachAudioGraph();

    const onTrackChange = () => attachAudioGraph();
    remoteStream.addEventListener('addtrack', onTrackChange);
    remoteStream.addEventListener('removetrack', onTrackChange);

    // Ensure AudioContext unlocks on the very next tap if mobile suspended it
    const resumeOnGesture = () => {
      if (ctxRef.current && ctxRef.current.state === 'suspended') {
        void ctxRef.current.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', resumeOnGesture, { passive: true });
    window.addEventListener('touchstart', resumeOnGesture, { passive: true });

    return () => {
      remoteStream.removeEventListener('addtrack', onTrackChange);
      remoteStream.removeEventListener('removetrack', onTrackChange);
      window.removeEventListener('pointerdown', resumeOnGesture);
      window.removeEventListener('touchstart', resumeOnGesture);
      cleanupNodes();
    };
  }, [remoteStream, enabled, audioOutputId]);

  useEffect(() => {
    return () => {
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        void ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };
  }, []);
}
