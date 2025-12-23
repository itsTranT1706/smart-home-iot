'use client';

import { useMqtt } from '@/hooks/useMqtt';
import { usePermissions } from '@/hooks/usePermissions';
import { EmergencyPanel } from '@/components/devices/EmergencyPanel';
import { RoomSection } from '@/components/devices/RoomSection';
import { SensorPanel } from '@/components/devices/SensorPanel';
import { DeviceId } from '@/types';

/**
 * Main Dashboard Page
 * 
 * Layout hierarchy:
 * 1. Emergency devices (always visible, sticky on desktop)
 * 2. Sensor data panel
 * 3. Room-based device sections
 */
export default function DashboardPage() {
  const { devices, sensors, controlDevice } = useMqtt();
  const { can } = usePermissions();

  const handleEmergencyControl = (
    deviceId: DeviceId,
    action: 'on' | 'off',
    topic: string
  ) => {
    if (!can('emergency:control')) return;
    controlDevice(deviceId, action, topic);
  };

  const handleDeviceControl = (
    deviceId: DeviceId,
    action: 'on' | 'off',
    topic: string,
    extra?: object
  ) => {
    if (!can('device:control')) return;
    controlDevice(deviceId, action, topic, extra);
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold">Bảng điều khiển</h1>
        <p className="mt-1 text-muted-foreground">
          Giám sát và điều khiển thiết bị nhà thông minh
        </p>
      </div>

      {/* Emergency Panel - Always visible at top */}
      <EmergencyPanel
        devices={devices}
        onControl={handleEmergencyControl}
      />

      {/* Sensor Panel */}
      <SensorPanel sensors={sensors} />

      {/* Room-based Device Sections */}
      <div className="space-y-8">
        <RoomSection
          room="bedroom"
          devices={devices}
          onControl={handleDeviceControl}
        />
        <RoomSection
          room="living"
          devices={devices}
          onControl={handleDeviceControl}
        />
        <RoomSection
          room="outdoor"
          devices={devices}
          onControl={handleDeviceControl}
        />
      </div>
    </div>
  );
}
