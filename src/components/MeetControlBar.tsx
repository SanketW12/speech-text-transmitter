import type { ReactNode } from 'react';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import type { SystemAudioStatus } from '@/hooks/useMicrophone';
import { cn } from '@/lib/utils';

interface MeetControlBarProps {
  micEnabled: boolean;
  systemAudioStatus: SystemAudioStatus;
  onMicToggle: () => void | Promise<void>;
  onSystemAudioToggle: () => void | Promise<void>;
}

function MeetButton({
  active,
  label,
  onClick,
  children,
}: {
  active?: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'flex size-12 items-center justify-center rounded-full transition-colors',
        active
          ? 'bg-[#3c4043] text-white hover:bg-[#5f6368]'
          : 'bg-[#ea4335]/20 text-[#f28b82] hover:bg-[#ea4335]/30',
      )}
    >
      {children}
    </button>
  );
}

export function MeetControlBar({
  micEnabled,
  systemAudioStatus,
  onMicToggle,
  onSystemAudioToggle,
}: MeetControlBarProps) {
  const systemAudioActive = systemAudioStatus === 'active';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center pb-6">
      <div
        role="toolbar"
        aria-label="Meeting controls"
        className="pointer-events-auto flex items-center gap-3 rounded-full bg-[#202124] px-4 py-3 shadow-[0_4px_24px_rgba(0,0,0,0.5)]"
      >
        <MeetButton
          label={micEnabled ? 'Turn off microphone' : 'Turn on microphone'}
          active={micEnabled}
          onClick={onMicToggle}
        >
          {micEnabled ? <Mic className="size-5" /> : <MicOff className="size-5" />}
        </MeetButton>

        <MeetButton
          label={
            systemAudioActive
              ? 'Stop system audio'
              : 'Share system / tab audio (audio only)'
          }
          active={systemAudioActive}
          onClick={onSystemAudioToggle}
        >
          {systemAudioActive ? (
            <Volume2 className="size-5" />
          ) : (
            <VolumeX className="size-5" />
          )}
        </MeetButton>
      </div>
    </div>
  );
}
