export type Role = 'ADMIN' | 'USER';

export interface User {
  id: number;
  username: string;
  role: Role;
}

export type DeviceId = 
  | 'fan' 
  | 'pump' 
  | 'alarm' 
  | 'warning_light'
  | 'light_bedroom' 
  | 'light_living' 
  | 'light_outdoor'
  | 'neo_bedroom';

export type DeviceStatus = 'on' | 'off' | 'open' | 'closed' | 'unknown';

export interface DeviceState {
  status: DeviceStatus;
  online: boolean;
  lastUpdated?: number;
}

export interface DeviceConfig {
  id: DeviceId;
  name: string;
  nameVi: string;
  room?: 'bedroom' | 'living' | 'outdoor' | 'emergency';
  isEmergency?: boolean;
  mqttTopic: string;
  controlTopic: string;
}

export interface SensorData {
  gas?: { level: number; threshold: number };
  fire?: { detected: boolean; value: number };
  light?: { bright: boolean };
  rain?: { raining: boolean };
}

export interface Alert {
  id: number;
  type: 'fire' | 'gas' | 'door';
  level: 'INFO' | 'WARNING' | 'CRITICAL';
  message: string;
  createdAt: string;
}

export type Permission = 
  | 'device:control'
  | 'emergency:control'
  | 'security:view'
  | 'security:manage'
  | 'alerts:view';

export interface ConfirmAction {
  deviceId: DeviceId;
  deviceName: string;
  action: 'on' | 'off';
  onConfirm: () => void;
}
