/**
 * Capture system / tab audio in the browser.
 * Tries audio-only first (no video track). Falls back to a minimal disabled
 * video track when the browser requires one — video is never used or shown.
 */
export async function captureSystemAudio(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error('System audio capture is not supported in this browser.');
  }

  const audioConstraints: MediaTrackConstraints = {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
  };

  try {
    const audioOnly = await navigator.mediaDevices.getDisplayMedia({
      audio: audioConstraints,
      video: false,
    });

    if (audioOnly.getAudioTracks().length > 0) {
      return audioOnly;
    }

    audioOnly.getTracks().forEach((track) => track.stop());
  } catch {
    // Browser may require a video track in the constraint object.
  }

  const stream = await navigator.mediaDevices.getDisplayMedia({
    audio: audioConstraints,
    video: {
      width: { max: 1 },
      height: { max: 1 },
      frameRate: { max: 1 },
    },
  });

  stream.getVideoTracks().forEach((track) => {
    track.enabled = false;
  });

  if (stream.getAudioTracks().length === 0) {
    stream.getTracks().forEach((track) => track.stop());
    throw new Error(
      'No audio in share. Pick a Chrome tab with audio, or entire screen with "Share system audio".',
    );
  }

  return stream;
}
