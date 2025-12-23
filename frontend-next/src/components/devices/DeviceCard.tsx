'use client';

import { useState } from 'react';
import { Wifi, WifiOff, Power } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DeviceConfig, DeviceState, DeviceId } from '@/types';
import { DEVICE_ICONS } from '@/config/devices';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

interface DeviceCardProps {
  config: DeviceConfig;
  state: DeviceState;
  onControl: (action: 'on' | 'off') => void;
  disabled?: boolean;
}

/**
 * Device control card with lucide-react icons
 * Icon color reflects device state for better usability
 */
export function DeviceCard({
  config,
  state,
  onControl,
  disabled = false,
}: DeviceCardProps) {
  const [confirmAction, setConfirmAction] = useState<'on' | 'off' | null>(null);
  
  const isOn = state.status === 'on';
  const isOnline = state.online;
  const isDisabled = disabled || !isOnline;

  // Get the icon component for this device
  const DeviceIcon = DEVICE_ICONS[config.id as DeviceId];

  const handleToggle = () => {
    const newAction = isOn ? 'off' : 'on';
    setConfirmAction(newAction);
  };

  const handleConfirm = () => {
    if (confirmAction) {
      onControl(confirmAction);
    }
  };

  // Icon color based on state
  const getIconColor = () => {
    if (!isOnline) return 'text-muted-foreground';
    if (config.isEmergency && isOn) return 'text-danger';
    if (isOn) return 'text-primary';
    return 'text-muted-foreground';
  };

  // Background color for icon container
  const getIconBgColor = () => {
    if (!isOnline) return 'bg-muted';
    if (config.isEmergency && isOn) return 'bg-danger/10';
    if (isOn) return 'bg-primary/10';
    return 'bg-muted';
  };

  return (
    <>
      <div
        className={cn(
          'group relative rounded-2xl border bg-card transition-all duration-300',
          'hover:shadow-lg hover:border-primary/30',
          isOn && !config.isEmergency && 'ring-2 ring-primary/20 bg-primary/5',
          isOn && config.isEmergency && 'ring-2 ring-danger/30 bg-danger/5',
          isDisabled && 'opacity-60'
        )}
      >
        {/* Online indicator */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {isOnline ? (
            <Wifi className="h-4 w-4 text-success" aria-label="Trực tuyến" />
          ) : (
            <WifiOff className="h-4 w-4 text-danger" aria-label="Ngoại tuyến" />
          )}
        </div>

        <div className="p-5">
          {/* Icon and name */}
          <div className="flex items-center gap-3 mb-4">
            <div
              className={cn(
                'flex h-12 w-12 items-center justify-center rounded-xl transition-all duration-300',
                getIconBgColor(),
                isOn && !config.isEmergency && 'scale-110',
                isOn && config.isEmergency && 'scale-110 animate-pulse'
              )}
            >
              {DeviceIcon && (
                <DeviceIcon 
                  className={cn(
                    'h-6 w-6 transition-colors duration-300',
                    getIconColor(),
                    config.id === 'fan' && isOn && 'animate-spin'
                  )} 
                  aria-hidden="true"
                />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-sm truncate">{config.nameVi}</h3>
              <p className="text-xs text-muted-foreground truncate">{config.name}</p>
            </div>
          </div>

          {/* Status and control */}
          <div className="flex items-center justify-between">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-full transition-colors',
                isOn && !config.isEmergency && 'bg-success/10 text-success',
                isOn && config.isEmergency && 'bg-danger/10 text-danger',
                !isOn && 'bg-muted text-muted-foreground'
              )}
            >
              <span 
                className={cn(
                  'h-2 w-2 rounded-full',
                  isOn && !config.isEmergency && 'bg-success',
                  isOn && config.isEmergency && 'bg-danger animate-pulse',
                  !isOn && 'bg-muted-foreground'
                )}
                aria-hidden="true"
              />
              {isOn ? 'Đang bật' : 'Đã tắt'}
            </span>

            {/* Toggle button with icon */}
            <button
              onClick={handleToggle}
              disabled={isDisabled}
              className={cn(
                'flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-200',
                'focus:outline-none focus:ring-2 focus:ring-offset-2',
                'disabled:cursor-not-allowed disabled:opacity-50',
                isOn && !config.isEmergency && 'bg-primary text-white hover:bg-primary/90 focus:ring-primary',
                isOn && config.isEmergency && 'bg-danger text-white hover:bg-danger/90 focus:ring-danger',
                !isOn && 'bg-muted hover:bg-muted/80 focus:ring-primary'
              )}
              aria-label={isOn ? `Tắt ${config.nameVi}` : `Bật ${config.nameVi}`}
              aria-pressed={isOn}
            >
              <Power className={cn('h-5 w-5', isOn && 'animate-pulse')} />
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmAction !== null}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirm}
        deviceName={config.nameVi}
        action={confirmAction || 'on'}
        isEmergency={config.isEmergency}
      />
    </>
  );
}
