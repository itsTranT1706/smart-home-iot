'use client';

import { Bed, Sofa, TreePine, LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DeviceId, DeviceState } from '@/types';
import { DeviceCard } from './DeviceCard';
import { getDevicesByRoom, ROOMS } from '@/config/devices';

interface RoomSectionProps {
  room: 'bedroom' | 'living' | 'outdoor';
  devices: Record<DeviceId, DeviceState>;
  onControl: (deviceId: DeviceId, action: 'on' | 'off', topic: string, extra?: object) => void;
}

// Room icons using lucide-react
const ROOM_ICONS: Record<string, LucideIcon> = {
  bedroom: Bed,
  living: Sofa,
  outdoor: TreePine,
};

/**
 * Room-based device section with lucide-react icons
 * Groups devices by physical location for better UX
 */
export function RoomSection({ room, devices, onControl }: RoomSectionProps) {
  const roomConfig = ROOMS[room];
  const roomDevices = getDevicesByRoom(room);
  const RoomIcon = ROOM_ICONS[room];

  if (roomDevices.length === 0) return null;

  // Check if any device in room is active
  const hasActiveDevice = roomDevices.some(d => devices[d.id]?.status === 'on');
  const activeCount = roomDevices.filter(d => devices[d.id]?.status === 'on').length;

  const getExtraPayload = (deviceId: DeviceId) => {
    switch (deviceId) {
      case 'light_living':
        return { device: 'living' };
      case 'light_outdoor':
        return { device: 'outside' };
      case 'light_bedroom':
      case 'neo_bedroom':
        return { device: 'bedroom' };
      default:
        return {};
    }
  };

  return (
    <section className="space-y-4" aria-labelledby={`room-${room}-title`}>
      {/* Room header */}
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-300',
            hasActiveDevice ? 'bg-primary/10' : 'bg-muted'
          )}
        >
          {RoomIcon && (
            <RoomIcon 
              className={cn(
                'h-5 w-5 transition-colors duration-300',
                hasActiveDevice ? 'text-primary' : 'text-muted-foreground'
              )} 
              aria-hidden="true"
            />
          )}
        </div>
        <div className="flex-1">
          <h2 id={`room-${room}-title`} className="text-lg font-semibold">
            {roomConfig.nameVi}
          </h2>
          <p className="text-sm text-muted-foreground">{roomConfig.name}</p>
        </div>
        {hasActiveDevice && (
          <span className="text-xs px-3 py-1.5 rounded-full bg-primary/10 text-primary font-medium">
            {activeCount} thiết bị đang bật
          </span>
        )}
      </div>

      {/* Device grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {roomDevices.map(device => (
          <DeviceCard
            key={device.id}
            config={device}
            state={devices[device.id] || { status: 'unknown', online: false }}
            onControl={(action) => 
              onControl(device.id, action, device.controlTopic, getExtraPayload(device.id))
            }
          />
        ))}
      </div>
    </section>
  );
}
