/**
 * Environment variables used by the main myGPT app for OpenAI speech-to-text:
 *
 * Required for AI transcription:
 * - VITE_API_KEY          OpenAI API key (useLiveTranscription, useAudioRecording, useChat)
 *
 * Not required for this voice page (used elsewhere in myGPT):
 * - VITE_THREAD_ID        Assistant API thread
 * - VITE_ASSISTANT_ID     Assistant API assistant id
 * - VITE_SYSTEM_PROMPT    Optional chat system prompt
 */

const apiKey = import.meta.env.VITE_API_KEY as string | undefined;

/** Socket.IO server — hardcoded, not read from .env */
export const SOCKET_URL = 'https://speech-text-transmitter-socket.onrender.com';

export const env = {
  /** Required — OpenAI API key for realtime + batch transcription */
  openaiApiKey: apiKey?.trim() || undefined,

  /**
   * Realtime WebSocket model query param (GA API).
   * Preview models (gpt-4o-realtime-preview-*) require the legacy beta subprotocol.
   */
  openaiRealtimeModel:
    (import.meta.env.VITE_OPENAI_REALTIME_MODEL as string | undefined)?.trim() ||
    'gpt-realtime-mini',

  /**
   * Transcription model inside the realtime session.
   * Main app uses whisper-1; this page defaults to gpt-4o-mini-transcribe.
   */
  openaiTranscribeModel:
    (import.meta.env.VITE_OPENAI_TRANSCRIBE_MODEL as string | undefined)?.trim() ||
    'gpt-4o-mini-transcribe',

  /** Language hint for transcription, e.g. "en" */
  openaiTranscribeLanguage:
    (import.meta.env.VITE_OPENAI_TRANSCRIBE_LANGUAGE as string | undefined)?.trim() || 'en',

  /** Optional prompt to steer transcription vocabulary/style */
  openaiTranscribePrompt:
    (import.meta.env.VITE_OPENAI_TRANSCRIBE_PROMPT as string | undefined)?.trim() ||
    'Transcribe spoken English accurately.',

  /** Socket.IO server URL for broadcasting transcripts */
  socketUrl: SOCKET_URL,
} as const;

export function getOpenAIApiKey(): string {
  if (!env.openaiApiKey) {
    throw new Error('VITE_API_KEY is not set. Add it to the repo root .env file.');
  }
  return env.openaiApiKey;
}

export function hasOpenAIApiKey(): boolean {
  return Boolean(env.openaiApiKey);
}

export function getOpenAIRealtimeWsUrl(): string {
  return `wss://api.openai.com/v1/realtime?model=${encodeURIComponent(env.openaiRealtimeModel)}`;
}

/** GA Realtime WebSocket subprotocols (no openai-beta.realtime-v1). */
export function getOpenAIRealtimeSubprotocols(apiKey: string): string[] {
  return ['realtime', `openai-insecure-api-key.${apiKey}`];
}
