import { useEffect, useRef } from 'react';

interface TranscriptPanelProps {
  title: string;
  finalTranscript: string;
  interimTranscript: string;
  isActive: boolean;
  placeholder: string;
  error?: string | null;
  unsupportedMessage?: string;
}

export function TranscriptPanel({
  title,
  finalTranscript,
  interimTranscript,
  isActive,
  placeholder,
  error,
  unsupportedMessage,
}: TranscriptPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
  }, [finalTranscript, interimTranscript]);

  const hasText =
    finalTranscript.trim().length > 0 || interimTranscript.trim().length > 0;

  return (
    <div className="w-full max-w-2xl px-4">
      <h2 className="mb-2 text-left text-xs font-semibold tracking-wide text-zinc-400 uppercase">
        {title}
      </h2>
      <div
        ref={scrollRef}
        className="h-18 overflow-y-auto rounded-xl border border-white/10 bg-[#202124]/80 px-4 py-2 text-left text-sm leading-6 text-zinc-300 backdrop-blur-sm"
        aria-live="polite"
        aria-label={title}
      >
        {unsupportedMessage ? (
          <span className="text-amber-400">{unsupportedMessage}</span>
        ) : hasText ? (
          <span>
            {finalTranscript}
            {interimTranscript ? (
              <>
                {finalTranscript ? ' ' : ''}
                <span className="text-cyan-300/90">{interimTranscript}</span>
              </>
            ) : null}
          </span>
        ) : (
          <span className="text-zinc-500">
            {error ?? (isActive ? 'Listening…' : placeholder)}
          </span>
        )}
      </div>
      {error && hasText ? (
        <p className="mt-1 text-xs text-red-400">{error}</p>
      ) : null}
    </div>
  );
}
