import { useCallback, useEffect, useRef, useState } from 'react';
import {
  env,
  getOpenAIApiKey,
  getOpenAIRealtimeSubprotocols,
  getOpenAIRealtimeWsUrl,
} from '@/config/env';
import { float32ToPcm16Base64, OPENAI_TRANSCRIBE_SAMPLE_RATE } from '@/lib/pcmAudio';

interface RealtimeEvent {
  type: string;
  delta?: string;
  transcript?: string;
  error?: { message?: string };
}

/**
 * OpenAI realtime speech-to-text — same pattern as src/hooks/useLiveTranscription.ts
 * in the main myGPT app, with model/language driven from env.
 */
export function useOpenAITranscription(
  mediaStream: MediaStream | null,
  enabled: boolean,
) {
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const itemInterimRef = useRef('');

  const cleanupAudio = useCallback(() => {
    processorRef.current?.disconnect();
    sourceRef.current?.disconnect();
    processorRef.current = null;
    sourceRef.current = null;

    if (audioContextRef.current) {
      void audioContextRef.current.close();
      audioContextRef.current = null;
    }
  }, []);

  const cleanupSocket = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
  }, []);

  const startAudioPipeline = useCallback((stream: MediaStream, ws: WebSocket) => {
    const audioContext = new AudioContext({ sampleRate: OPENAI_TRANSCRIBE_SAMPLE_RATE });
    audioContextRef.current = audioContext;

    const source = audioContext.createMediaStreamSource(stream);
    const processor = audioContext.createScriptProcessor(4096, 1, 1);

    processor.onaudioprocess = (event) => {
      if (ws.readyState !== WebSocket.OPEN) return;

      const channelData = event.inputBuffer.getChannelData(0);
      const audio = float32ToPcm16Base64(channelData);
      ws.send(
        JSON.stringify({
          type: 'input_audio_buffer.append',
          audio,
        }),
      );
    };

    source.connect(processor);
    processor.connect(audioContext.destination);

    sourceRef.current = source;
    processorRef.current = processor;
  }, []);

  const sendSessionConfig = useCallback((ws: WebSocket) => {
    ws.send(
      JSON.stringify({
        type: 'session.update',
        session: {
          type: 'realtime',
          instructions: 'You are a helpful assistant that transcribes audio.',
          output_modalities: ['text'],
          audio: {
            input: {
              format: { type: 'audio/pcm', rate: 24000 },
              transcription: {
                model: env.openaiTranscribeModel,
                language: env.openaiTranscribeLanguage,
                prompt: env.openaiTranscribePrompt,
              },
              turn_detection: {
                type: 'server_vad',
                threshold: 0.45,
                prefix_padding_ms: 0,
                silence_duration_ms: 500,
              },
            },
          },
        },
      }),
    );
  }, []);

  useEffect(() => {
    if (!enabled || !mediaStream) {
      cleanupAudio();
      cleanupSocket();
      return;
    }

    let cancelled = false;

    const connect = () => {
      try {
        const apiKey = getOpenAIApiKey();
        setError(null);
        itemInterimRef.current = '';
        setInterimTranscript('');

        const ws = new WebSocket(
          getOpenAIRealtimeWsUrl(),
          getOpenAIRealtimeSubprotocols(apiKey),
        );

        wsRef.current = ws;

        ws.onopen = () => {
          if (cancelled) return;
          setIsConnected(true);
          sendSessionConfig(ws);
          startAudioPipeline(mediaStream, ws);
        };

        ws.onmessage = (message) => {
          const event = JSON.parse(message.data as string) as RealtimeEvent;

          if (event.type === 'conversation.item.input_audio_transcription.delta') {
            itemInterimRef.current += event.delta ?? '';
            setInterimTranscript(itemInterimRef.current);
            return;
          }

          if (event.type === 'conversation.item.input_audio_transcription.completed') {
            const text = (event.transcript ?? '').trim();
            if (text) {
              setFinalTranscript((prev) => (prev ? `${prev} ${text}` : text));
            }
            itemInterimRef.current = '';
            setInterimTranscript('');
            return;
          }

          if (event.type === 'error') {
            setError(event.error?.message ?? 'OpenAI transcription error');
          }
        };

        ws.onerror = () => {
          if (!cancelled) setError('OpenAI realtime connection failed');
        };

        ws.onclose = () => {
          if (!cancelled) setIsConnected(false);
        };
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to start AI transcription');
        }
      }
    };

    connect();

    return () => {
      cancelled = true;
      cleanupAudio();
      cleanupSocket();
    };
  }, [
    enabled,
    mediaStream,
    cleanupAudio,
    cleanupSocket,
    startAudioPipeline,
    sendSessionConfig,
  ]);

  return {
    finalTranscript,
    interimTranscript,
    isConnected,
    error,
  };
}
