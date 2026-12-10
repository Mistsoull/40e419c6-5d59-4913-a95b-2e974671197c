import { useCallback, useEffect, useState } from 'react';
import {
  categorizeAudioInputs,
  categorizeVideoDevices,
  type AudioDeviceOption,
  type VideoDeviceOption,
} from '../domain/mediaDevices';

export function useMediaDevices() {
  const [videoDevices, setVideoDevices] = useState<VideoDeviceOption[]>([]);
  const [audioDevices, setAudioDevices] = useState<AudioDeviceOption[]>([]);

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      setVideoDevices(categorizeVideoDevices(all));
      setAudioDevices(categorizeAudioInputs(all));
    } catch {
      // Ignore if mediaDevices is unavailable
    }
  }, []);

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

  return { videoDevices, audioDevices, refreshDevices };
}
