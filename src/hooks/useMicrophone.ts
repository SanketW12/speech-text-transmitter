import { useCallback, useEffect, useRef, useState } from 'react';
import { LocalAudioTrack } from 'livekit-client';
import { AudioStreamMixer } from '@/lib/mixAudioStreams';
import { captureSystemAudio } from '@/lib/captureSystemAudio';

export type MicPermissionStatus =
  | 'idle'
  | 'requesting'
  | 'granted'
  | 'denied'
  | 'error';

export type SystemAudioStatus =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'denied'
  | 'unsupported';

interface UseMicrophoneOptions {
  autoRequest?: boolean;
}

export function useMicrophone({ autoRequest = true }: UseMicrophoneOptions = {}) {
  const micStreamRef = useRef<MediaStream | null>(null);
  const systemStreamRef = useRef<MediaStream | null>(null);
  const mixerRef = useRef(new AudioStreamMixer());
  const audioTrackRef = useRef<LocalAudioTrack | null>(null);

  const [permissionStatus, setPermissionStatus] =
    useState<MicPermissionStatus>('idle');
  const [systemAudioStatus, setSystemAudioStatus] =
    useState<SystemAudioStatus>('idle');
  const [micEnabled, setMicEnabled] = useState(false);
  const [audioTrack, setAudioTrack] = useState<LocalAudioTrack | null>(null);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const allDevices = await navigator.mediaDevices.enumerateDevices();
    const audioInputs = allDevices.filter((device) => device.kind === 'audioinput');
    setDevices(audioInputs);
    return audioInputs;
  }, []);

  const rebuildMixedStream = useCallback(() => {
    const streams = [micStreamRef.current, systemStreamRef.current].filter(
      (stream): stream is MediaStream => stream !== null,
    );

    if (streams.length === 0) {
      audioTrackRef.current?.stop();
      audioTrackRef.current = null;
      setMediaStream(null);
      setAudioTrack(null);
      return;
    }

    const mixed = mixerRef.current.mix(streams);
    setMediaStream(mixed);

    const mixedTrack = mixed.getAudioTracks()[0];
    if (mixedTrack) {
      audioTrackRef.current?.stop();
      const localTrack = new LocalAudioTrack(mixedTrack, undefined, true);
      audioTrackRef.current = localTrack;
      setAudioTrack(localTrack);
    } else {
      audioTrackRef.current = null;
      setAudioTrack(null);
    }
  }, []);

  const handleSystemAudioEnded = useCallback(() => {
    systemStreamRef.current?.getTracks().forEach((track) => track.stop());
    systemStreamRef.current = null;
    setSystemAudioStatus('idle');
    rebuildMixedStream();
  }, [rebuildMixedStream]);

  const startSystemAudio = useCallback(async (): Promise<boolean> => {
    if (systemStreamRef.current?.getAudioTracks().some((track) => track.readyState === 'live')) {
      setSystemAudioStatus('active');
      return true;
    }

    setSystemAudioStatus('requesting');
    setError(null);

    try {
      const stream = await captureSystemAudio();

      stream.getVideoTracks().forEach((track) => {
        track.enabled = false;
        track.onended = handleSystemAudioEnded;
      });

      const systemTrack = stream.getAudioTracks()[0];
      if (!systemTrack) {
        stream.getTracks().forEach((track) => track.stop());
        setSystemAudioStatus('unsupported');
        setError('No system audio track received.');
        return false;
      }

      systemTrack.onended = handleSystemAudioEnded;
      systemTrack.enabled = micEnabled;
      systemStreamRef.current = stream;
      setSystemAudioStatus('active');
      rebuildMixedStream();
      return true;
    } catch (err) {
      const domError = err as DOMException;
      if (domError.name === 'NotAllowedError') {
        setSystemAudioStatus('denied');
      } else {
        setSystemAudioStatus('idle');
        setError(err instanceof Error ? err.message : 'Failed to capture system audio.');
      }
      return false;
    }
  }, [handleSystemAudioEnded, rebuildMixedStream, micEnabled]);

  const stopSystemAudio = useCallback(() => {
    systemStreamRef.current?.getTracks().forEach((track) => track.stop());
    systemStreamRef.current = null;
    setSystemAudioStatus('idle');
    rebuildMixedStream();
  }, [rebuildMixedStream]);

  const toggleSystemAudio = useCallback(async () => {
    if (systemAudioStatus === 'active') {
      stopSystemAudio();
      return;
    }
    await startSystemAudio();
  }, [systemAudioStatus, startSystemAudio, stopSystemAudio]);

  const attachMicStream = useCallback(
    async (stream: MediaStream) => {
      micStreamRef.current?.getTracks().forEach((track) => track.stop());

      const mediaTrack = stream.getAudioTracks()[0];
      if (!mediaTrack) {
        setPermissionStatus('error');
        setError('No microphone audio track found.');
        return;
      }

      mediaTrack.enabled = false;
      micStreamRef.current = stream;

      const deviceId = mediaTrack.getSettings().deviceId ?? '';
      if (deviceId) setSelectedDeviceId(deviceId);

      await refreshDevices();
      setPermissionStatus('granted');
      setMicEnabled(false);
      setError(null);
      rebuildMixedStream();
    },
    [refreshDevices, rebuildMixedStream],
  );

  const startMic = useCallback(
    async (deviceId?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setPermissionStatus('error');
        setError('Microphone is not supported in this browser.');
        return;
      }

      setPermissionStatus('requesting');
      setError(null);

      try {
        const audioConstraints: MediaTrackConstraints = deviceId
          ? { deviceId: { exact: deviceId } }
          : {};

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
        });
        await attachMicStream(stream);
      } catch (err) {
        const domError = err as DOMException;
        if (domError.name === 'NotAllowedError' || domError.name === 'PermissionDeniedError') {
          setPermissionStatus('denied');
          setError('Microphone permission denied. Allow access in browser settings.');
        } else if (domError.name === 'NotFoundError') {
          setPermissionStatus('error');
          setError('No microphone found on this device.');
        } else {
          setPermissionStatus('error');
          setError(domError.message || 'Failed to access microphone.');
        }
        setMicEnabled(false);
      }
    },
    [attachMicStream],
  );

  const stopAll = useCallback(() => {
    micStreamRef.current?.getTracks().forEach((track) => track.stop());
    systemStreamRef.current?.getTracks().forEach((track) => track.stop());
    micStreamRef.current = null;
    systemStreamRef.current = null;
    audioTrackRef.current?.stop();
    audioTrackRef.current = null;
    mixerRef.current.close();
    mixerRef.current = new AudioStreamMixer();
    setMediaStream(null);
    setAudioTrack(null);
    setMicEnabled(false);
    setSystemAudioStatus('idle');
  }, []);

  const setListeningEnabled = useCallback(
    (enabled: boolean) => {
      micStreamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = enabled;
      });
      systemStreamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = enabled;
      });
      setMicEnabled(enabled);
    },
    [],
  );

  const toggleMic = useCallback(async () => {
    const micTrack = micStreamRef.current?.getAudioTracks()[0];

    if (micTrack && permissionStatus === 'granted') {
      if (micEnabled) {
        setListeningEnabled(false);
        return;
      }

      setListeningEnabled(true);
      rebuildMixedStream();
      return;
    }

    await startMic(selectedDeviceId || undefined);
  }, [
    micEnabled,
    permissionStatus,
    selectedDeviceId,
    startMic,
    setListeningEnabled,
    rebuildMixedStream,
  ]);

  const selectDevice = useCallback(
    async (deviceId: string) => {
      setSelectedDeviceId(deviceId);
      const wasListening = micEnabled;
      await startMic(deviceId);
      if (wasListening) {
        setListeningEnabled(true);
        rebuildMixedStream();
      }
    },
    [micEnabled, startMic, setListeningEnabled, rebuildMixedStream],
  );

  const requestPermission = useCallback(async () => {
    await startMic(selectedDeviceId || undefined);
  }, [selectedDeviceId, startMic]);

  const hasAutoRequested = useRef(false);

  useEffect(() => {
    if (!autoRequest || hasAutoRequested.current) return;
    hasAutoRequested.current = true;
    void startMic();
  }, [autoRequest, startMic]);

  useEffect(() => {
    const handleDeviceChange = () => {
      void refreshDevices();
    };

    navigator.mediaDevices?.addEventListener('devicechange', handleDeviceChange);
    return () => {
      navigator.mediaDevices?.removeEventListener('devicechange', handleDeviceChange);
      stopAll();
    };
  }, [refreshDevices, stopAll]);

  const selectedDevice =
    devices.find((device) => device.deviceId === selectedDeviceId) ?? devices[0];

  return {
    permissionStatus,
    systemAudioStatus,
    micEnabled,
    devices,
    selectedDeviceId: selectedDevice?.deviceId ?? selectedDeviceId,
    selectedDeviceLabel: selectedDevice?.label || 'Default microphone',
    error,
    audioTrack,
    mediaStream,
    toggleMic,
    selectDevice,
    requestPermission,
    stopMic: stopAll,
    startSystemAudio,
    stopSystemAudio,
    toggleSystemAudio,
  };
}
