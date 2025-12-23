'use client';

import { useState } from 'react';
import { AlertTriangle, Power, Wifi, WifiOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DeviceState, DeviceId } from '@/types';
import { DEVICE_ICONS, getEmergencyDevices } from '@/config/devices';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

interface EmergencyPanelProps {
  devices: Record<DeviceId, DeviceState>;
  onControl: (deviceId: DeviceId, action: 'on' | 'off', topic: string) => void;
}

/**
 * Emergency devices panel with lucide-react icons
 * Large buttons, high contrast, state-based icon colors
 */
export function EmergencyPanel({ devices, onControl }: EmergencyPanelProps) {
  const [confirmState, setConfirmState] = useState<{
    deviceId: DeviceId;
    deviceName: string;
    action: 'on' | 'off';
    topic: string;
  } | null>(null);

  const emergencyDevices = getEmergencyDevices();

  const handleClick = (
    deviceId: DeviceId,
    deviceName: string,
    currentStatus: string,
    topic: string
  ) => {
    const newAction = currentStatus === 'on' ? 'off' : 'on';
    setConfirmState({ deviceId, deviceName, action: newAction, topic });
  };

  const handleConfirm = () => {
    if (confirmState) {
      onControl(confirmState.deviceId, confirmState.action, confirmState.topic);
    }
  };

  // Check if any emergency device is active
  const hasActiveEmergency = emergencyDevices.some(
    d => devices[d.id]?.status === 'on'
  );

  return (
    <>
      <div
        className={cn(
          'rounded-2xl border-2 p-6 transition-all duration-300',
          hasActiveEmergency
            ? 'border-danger bg-danger/5'
            : 'border-warning/50 bg-warning/5'
        )}
        role="region"
        aria-label="Thiết bị khẩn cấp"
      >
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div
            className={cn(
              'flex h-12 w-12 items-center justify-center rounded-xl transition-colors',
              hasActiveEmergency ? 'bg-danger/20' : 'bg-warning/20'
            )}
          >
            <AlertTriangle
              className={cn(
                'h-6 w-6',
                hasActiveEmergency ? 'text-danger animate-pulse' : 'text-warning'
              )}
              aria-hidden="true"
            />
          </div>
          <div>
            <h2 className="text-xl font-bold">Thiết bị khẩn cấp</h2>
            <p className="text-sm text-muted-foreground">
              Emergency Devices - Truy cập nhanh
            </p>
          </div>
          {hasActiveEmergency && (
            <span className="ml-auto px-4 py-1.5 rounded-full bg-danger text-white text-sm font-bold animate-pulse">
              ĐANG HOẠT ĐỘNG
            </span>
          )}
        </div>

        {/* Emergency device buttons */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {emergencyDevices.map(device => {
            const state = devices[device.id];
            const isOn = state?.status === 'on';
            const isOnline = state?.online !== false;
            const DeviceIcon = DEVICE_ICONS[device.id];

            return (
              <button
                key={device.id}
                onClick={() =>
                  handleClick(
                    device.id,
                    device.nameVi,
                    state?.status || 'off',
                    device.controlTopic
                  )
                }
                disabled={!isOnline}
                className={cn(
                  'relative flex flex-col items-center justify-center gap-3 p-6 rounded-2xl',
                  'border-2 transition-all duration-200',
                  'focus:outline-none focus:ring-4 focus:ring-offset-2',
                  'disabled:opacity-50 disabled:cursor-not-allowed',
                  isOn
                    ? 'border-danger bg-danger text-white hover:bg-danger/90 focus:ring-danger'
                    : 'border-border bg-card hover:bg-muted hover:border-primary/30 focus:ring-primary'
                )}
                aria-label={`${isOn ? 'Tắt' : 'Bật'} ${device.nameVi}`}
                aria-pressed={isOn}
              >
                {/* Device Icon */}
                {DeviceIcon && (
                  <DeviceIcon
                    className={cn(
                      'h-10 w-10 transition-all duration-200',
                      isOn && 'animate-bounce',
                      device.id === 'fan' && isOn && 'animate-spin'
                    )}
                    aria-hidden="true"
                  />
                )}
                
                {/* Device name */}
                <span className="font-bold text-lg text-center">{device.nameVi}</span>
                
                {/* Status badge */}
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 text-sm px-3 py-1 rounded-full font-medium',
                    isOn
                      ? 'bg-white/20 text-white'
                      : 'bg-muted text-muted-foreground'
                  )}
                >
                  <span 
                    className={cn(
                      'h-2 w-2 rounded-full',
                      isOn ? 'bg-white animate-pulse' : 'bg-muted-foreground'
                    )}
                    aria-hidden="true"
                  />
                  {isOn ? 'ĐANG BẬT' : 'ĐÃ TẮT'}
                </span>

                {/* Online indicator */}
                <div className="absolute top-3 right-3">
                  {isOnline ? (
                    <Wifi 
                      className={cn('h-4 w-4', isOn ? 'text-white/80' : 'text-success')} 
                      aria-label="Trực tuyến"
                    />
                  ) : (
                    <WifiOff 
                      className="h-4 w-4 text-danger" 
                      aria-label="Ngoại tuyến"
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmState && (
        <ConfirmModal
          isOpen={true}
          onClose={() => setConfirmState(null)}
          onConfirm={handleConfirm}
          deviceName={confirmState.deviceName}
          action={confirmState.action}
          isEmergency={true}
        />
      )}
    </>
  );
}
