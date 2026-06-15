import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { env } from '@/config/env';

export interface TranscriptsPayload {
  browser: {
    final: string;
    interim: string;
  };
  ai: {
    final: string;
    interim: string;
  };
  timestamp: number;
}

interface UseTranscriptSocketInput {
  browserFinal: string;
  browserInterim: string;
  aiFinal: string;
  aiInterim: string;
  enabled?: boolean;
}

export function useTranscriptSocket({
  browserFinal,
  browserInterim,
  aiFinal,
  aiInterim,
  enabled = true,
}: UseTranscriptSocketInput) {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const socket = io(env.socketUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      setError(null);
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('connect_error', (err) => {
      setError(err.message);
      setIsConnected(false);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!enabled || !socketRef.current?.connected) return;

    const payload: TranscriptsPayload = {
      browser: { final: browserFinal, interim: browserInterim },
      ai: { final: aiFinal, interim: aiInterim },
      timestamp: Date.now(),
    };

    socketRef.current.emit('transcripts', payload);
  }, [enabled, browserFinal, browserInterim, aiFinal, aiInterim]);

  return { isConnected, error };
}
