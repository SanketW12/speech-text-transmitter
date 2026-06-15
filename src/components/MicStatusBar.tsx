import { AlertCircle, Loader2, Mic, MicOff, Wifi, WifiOff } from 'lucide-react';
import type { MicPermissionStatus, SystemAudioStatus } from '@/hooks/useMicrophone';
import { cn } from '@/lib/utils';

interface MicStatusBarProps {
  permissionStatus: MicPermissionStatus;
  micEnabled: boolean;
  devices: MediaDeviceInfo[];
  selectedDeviceId: string;
  selectedDeviceLabel: string;
  error: string | null;
  systemAudioStatus: SystemAudioStatus;
  socketConnected: boolean;
  socketError: string | null;
  onSelectDevice: (deviceId: string) => void;
  onRequestPermission: () => void;
}

function statusLabel(
  permissionStatus: MicPermissionStatus,
  micEnabled: boolean,
  systemAudioStatus: SystemAudioStatus,
) {
  if (permissionStatus === 'requesting') return 'Requesting permission…';
  if (permissionStatus === 'denied') return 'Permission denied';
  if (permissionStatus === 'error') return 'Microphone error';
  if (permissionStatus === 'granted' && micEnabled) {
    if (systemAudioStatus === 'active') return 'Listening: mic + system audio';
    if (systemAudioStatus === 'requesting') return 'Listening: mic (adding system audio…)';
    return 'Listening: mic only';
  }
  if (permissionStatus === 'granted' && !micEnabled) {
    if (systemAudioStatus === 'active') return 'System audio on (mic muted)';
    return 'Muted';
  }
  return 'Waiting for microphone';
}

function statusColor(permissionStatus: MicPermissionStatus, micEnabled: boolean) {
  if (permissionStatus === 'denied' || permissionStatus === 'error') {
    return 'text-red-400';
  }
  if (permissionStatus === 'requesting') return 'text-amber-300';
  if (micEnabled) return 'text-emerald-400';
  return 'text-zinc-400';
}

export function MicStatusBar({
  permissionStatus,
  micEnabled,
  devices,
  selectedDeviceId,
  selectedDeviceLabel,
  error,
  systemAudioStatus,
  socketConnected,
  socketError,
  onSelectDevice,
  onRequestPermission,
}: MicStatusBarProps) {
  const label = statusLabel(permissionStatus, micEnabled, systemAudioStatus);
  const showSelector = permissionStatus === 'granted' && devices.length > 0;
  return (
    <header className="fixed inset-x-0 top-0 z-20 px-4 pt-4">
      <div className="mx-auto flex max-w-3xl flex-col gap-2 rounded-2xl border border-white/10 bg-[#202124]/95 px-4 py-3 shadow-lg backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {permissionStatus === 'requesting' ? (
              <Loader2 className="size-4 animate-spin text-amber-300" />
            ) : micEnabled ? (
              <Mic className={cn('size-4', statusColor(permissionStatus, micEnabled))} />
            ) : (
              <MicOff className={cn('size-4', statusColor(permissionStatus, micEnabled))} />
            )}
            <span
              className={cn('text-sm font-medium', statusColor(permissionStatus, micEnabled))}
            >
              {label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={cn(
                'flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium',
                socketConnected
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-red-500/15 text-red-400',
              )}
              title={socketError ?? (socketConnected ? 'Socket connected' : 'Socket disconnected')}
            >
              {socketConnected ? (
                <Wifi className="size-3.5" />
              ) : (
                <WifiOff className="size-3.5" />
              )}
              {socketConnected ? 'Socket live' : 'Socket offline'}
            </span>
          </div>

          {showSelector && (
            <label className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-xs sm:flex-none">
              <span className="shrink-0 text-xs text-zinc-400">Input</span>
              <select
                value={selectedDeviceId}
                onChange={(event) => onSelectDevice(event.target.value)}
                className="w-full min-w-0 rounded-lg border border-white/10 bg-[#303134] px-3 py-2 text-sm text-white outline-none focus:border-cyan-500/50"
              >
                {devices.map((device) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label || `Microphone ${device.deviceId.slice(0, 6)}`}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {!showSelector && selectedDeviceLabel && permissionStatus === 'granted' && (
          <p className="truncate text-xs text-zinc-400">{selectedDeviceLabel}</p>
        )}

        {error && (
          <div className="flex items-start gap-2 text-xs text-red-300">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {(permissionStatus === 'denied' ||
          permissionStatus === 'error' ||
          permissionStatus === 'idle') && (
          <button
            type="button"
            onClick={onRequestPermission}
            className="w-fit rounded-full bg-cyan-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-cyan-500"
          >
            Allow microphone
          </button>
        )}
      </div>
    </header>
  );
}
