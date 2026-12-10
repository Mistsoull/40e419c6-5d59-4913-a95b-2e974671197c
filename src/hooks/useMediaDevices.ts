import { useCallback, useEffect, useState } from 'react';
import {
  categorizeAudioInputs,
  categorizeAudioOutputs,
  categorizeVideoDevices,
  supportsAudioOutputSelection,
  type AudioDeviceOption,
  type VideoDeviceOption,
} from '../domain/mediaDevices';

export function useMediaDevices() {
  const [videoDevices, setVideoDevices] = useState<VideoDeviceOption[]>([]);
  const [audioDevices, setAudioDevices] = useState<AudioDeviceOption[]>([]);
  const [audioOutputDevices, setAudioOutputDevices] = useState<AudioDeviceOption[]>([]);
  const canSelectAudioOutput = supportsAudioOutputSelection();

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      setVideoDevices(categorizeVideoDevices(all));
      setAudioDevices(categorizeAudioInputs(all));
      setAudioOutputDevices(categorizeAudioOutputs(all));
    } catch {
      // Ignore if mediaDevices is unavailable
    }
  }, []);

  const promptBrowserSpeakerPicker = useCallback(async (): Promise<string | null> => {
    const md = navigator.mediaDevices as MediaDevices & {
      selectAudioOutput?: () => Promise<MediaDeviceInfo>;
    };
    if (typeof md?.selectAudioOutput !== 'function') return null;
    try {
      const selected = await md.selectAudioOutput();
      await refreshDevices();
      return selected.deviceId || null;
    } catch {
      return null;
    }
  }, [refreshDevices]);

  useEffect(() => {
    void refreshDevices();
    const md = navigator.mediaDevices;
    if (!md?.addEventListener) return;
    const onChange = () => {
      void refreshDevices();
    };
    md.addEventListener('devicechange', onChange);
    return () => {
      md.removeEventListener('devicechange', onChange);
    };
  }, [refreshDevices]);

  return {
    videoDevices,
    audioDevices,
    audioOutputDevices,
    canSelectAudioOutput,
    promptBrowserSpeakerPicker,
    refreshDevices,
  };
}
