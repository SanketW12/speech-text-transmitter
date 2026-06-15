import type { AgentState } from '@livekit/components-react';
import { AgentAudioVisualizerAura } from '@/components/agents-ui/agent-audio-visualizer-aura';
import { MeetControlBar } from '@/components/MeetControlBar';
import { MicStatusBar } from '@/components/MicStatusBar';
import { TranscriptPanel } from '@/components/TranscriptPanel';
import { hasOpenAIApiKey } from '@/config/env';
import { useMicrophone } from '@/hooks/useMicrophone';
import { useOpenAITranscription } from '@/hooks/useOpenAITranscription';
import { useSpeechTranscription } from '@/hooks/useSpeechTranscription';
import { useTranscriptSocket } from '@/hooks/useTranscriptSocket';

function App() {
  const {
    permissionStatus,
    micEnabled,
    devices,
    selectedDeviceId,
    selectedDeviceLabel,
    error,
    systemAudioStatus,
    audioTrack,
    mediaStream,
    toggleMic,
    toggleSystemAudio,
    selectDevice,
    requestPermission,
  } = useMicrophone({ autoRequest: true });

  const permissionGranted = permissionStatus === 'granted';

  const {
    interimTranscript: browserInterim,
    finalTranscript: browserFinal,
    listening: browserListening,
    browserSupportsSpeechRecognition,
  } = useSpeechTranscription(micEnabled, permissionGranted);

  const {
    interimTranscript: aiInterim,
    finalTranscript: aiFinal,
    isConnected: aiListening,
    error: aiError,
  } = useOpenAITranscription(mediaStream, micEnabled && permissionGranted);

  const { isConnected: socketConnected, error: socketError } = useTranscriptSocket({
    browserFinal,
    browserInterim,
    aiFinal,
    aiInterim,
    enabled: micEnabled && permissionGranted,
  });

  const agentState: AgentState =
    permissionStatus === 'requesting'
      ? 'connecting'
      : permissionStatus === 'denied' || permissionStatus === 'error'
        ? 'failed'
        : micEnabled && (browserInterim || aiInterim)
          ? 'speaking'
          : micEnabled && permissionGranted
            ? 'listening'
            : 'idle';

  return (
    <div className="relative flex min-h-svh flex-col bg-black">
      <MicStatusBar
        permissionStatus={permissionStatus}
        micEnabled={micEnabled}
        devices={devices}
        selectedDeviceId={selectedDeviceId}
        selectedDeviceLabel={selectedDeviceLabel}
        error={error}
        systemAudioStatus={systemAudioStatus}
        socketConnected={socketConnected}
        socketError={socketError}
        onSelectDevice={selectDevice}
        onRequestPermission={requestPermission}
      />

      <main className="flex flex-1 flex-col items-center justify-center gap-5 px-4 pt-28 pb-28">
        <AgentAudioVisualizerAura
          size="xl"
          state={agentState}
          color="#1FD5F9"
          colorShift={0.1}
          themeMode="dark"
          audioTrack={audioTrack ?? undefined}
        />

        <div className="flex w-full flex-col items-center gap-4">
          <TranscriptPanel
            title="Browser transcribe"
            finalTranscript={browserFinal}
            interimTranscript={browserInterim}
            isActive={browserListening}
            placeholder="Waiting for mic (browser API uses mic only)…"
            unsupportedMessage={
              browserSupportsSpeechRecognition
                ? undefined
                : 'Browser transcription requires Chrome or Web Speech API support.'
            }
          />

          <TranscriptPanel
            title="AI transcribe"
            finalTranscript={aiFinal}
            interimTranscript={aiInterim}
            isActive={aiListening}
            placeholder="Waiting for mic + system audio…"
            error={
              aiError ??
              (!hasOpenAIApiKey()
                ? 'Missing VITE_API_KEY in .env (repo root).'
                : null)
            }
          />
        </div>
      </main>

      <MeetControlBar
        micEnabled={micEnabled}
        systemAudioStatus={systemAudioStatus}
        onMicToggle={toggleMic}
        onSystemAudioToggle={toggleSystemAudio}
      />
    </div>
  );
}

export default App;
