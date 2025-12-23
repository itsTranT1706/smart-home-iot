'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import mqtt, { MqttClient } from 'mqtt';
import { toast } from 'sonner';
import { DeviceId, DeviceState, SensorData } from '@/types';

const BROKER_URL = process.env.NEXT_PUBLIC_MQTT_WS_URL || 'ws://localhost:8083/mqtt';

type DeviceStates = Record<DeviceId, DeviceState>;

const defaultDeviceState: DeviceState = { status: 'unknown', online: false };

const initialDeviceStates: DeviceStates = {
  fan: { ...defaultDeviceState },
  pump: { ...defaultDeviceState },
  alarm: { ...defaultDeviceState },
  warning_light: { ...defaultDeviceState },
  light_bedroom: { ...defaultDeviceState },
  light_living: { ...defaultDeviceState },
  light_outdoor: { ...defaultDeviceState },
  neo_bedroom: { ...defaultDeviceState },
};

// Singleton state
let mqttClient: MqttClient | null = null;
let deviceStates: DeviceStates = { ...initialDeviceStates };
let sensorData: SensorData = {};
let isConnected = false;

const listeners = new Set<() => void>();
const alertSound = typeof window !== 'undefined' ? new Audio('/alert.mp3') : null;

function notify() {
  listeners.forEach(l => l());
}

function showAlert(title: string, message: string, type: 'error' | 'warning' = 'error') {
  toast[type](`${title}: ${message}`);
  alertSound?.play().catch(() => {});
}

function handleMessage(topic: string, payload: Buffer) {
  try {
    const data = JSON.parse(payload.toString());
    console.log(`MQTT [${topic}]:`, data);

    // Fan state
    if (topic === 'home/fan/state') {
      deviceStates.fan = {
        status: data.status,
        online: data.online ?? true,
        lastUpdated: Date.now(),
      };
    }
    // Pump state
    else if (topic === 'home/pump/state') {
      deviceStates.pump = {
        status: data.status,
        online: data.online ?? true,
        lastUpdated: Date.now(),
      };
    }
    // Alert/Emergency state
    else if (topic === 'home/alert/state') {
      const isActive = data.active;
      deviceStates.alarm = {
        status: isActive ? 'on' : 'off',
        online: data.online ?? true,
        lastUpdated: Date.now(),
      };
      deviceStates.warning_light = {
        status: isActive ? 'on' : 'off',
        online: data.online ?? true,
        lastUpdated: Date.now(),
      };
    }
    // Light states
    else if (topic === 'home/light/state') {
      deviceStates.light_living = {
        status: data.living === 'on' ? 'on' : 'off',
        online: data.online ?? true,
        lastUpdated: Date.now(),
      };
      deviceStates.light_outdoor = {
        status: data.outside === 'auto' ? 'on' : 'off',
        online: data.online ?? true,
        lastUpdated: Date.now(),
      };
      deviceStates.light_bedroom = {
        status: data.bedroom === 'on' ? 'on' : 'off',
        online: data.online ?? true,
        lastUpdated: Date.now(),
      };
      deviceStates.neo_bedroom = {
        status: data.bedroomColor > 0 ? 'on' : 'off',
        online: data.online ?? true,
        lastUpdated: Date.now(),
      };
    }
    // Door state
    else if (topic === 'home/door/state') {
      if (data.abnormal) {
        showAlert('🚪 Cảnh báo cửa', 'Phát hiện truy cập bất thường!', 'warning');
      }
    }
    // Sensors
    else if (topic === 'home/sensor/gas') {
      sensorData.gas = { level: data.level, threshold: data.threshold };
      if (data.level > data.threshold) {
        showAlert('⚠️ Rò rỉ gas!', `Nồng độ: ${data.level} ppm`);
      }
    }
    else if (topic === 'home/sensor/fire') {
      sensorData.fire = { detected: data.detected, value: data.value };
      if (data.detected) {
        showAlert('🔥 Phát hiện cháy!', data.location || 'Vị trí không xác định');
      }
    }
    else if (topic === 'home/sensor/light') {
      sensorData.light = { bright: data.bright };
    }
    else if (topic === 'home/sensor/rain') {
      sensorData.rain = { raining: data.raining };
    }
    // Alert events
    else if (topic === 'home/alert') {
      const alertType = data.level === 'CRITICAL' ? 'error' : 'warning';
      showAlert(`${data.type.toUpperCase()}`, data.message, alertType);
    }

    notify();
  } catch (e) {
    console.error('MQTT parse error:', e);
  }
}

function connect() {
  if (mqttClient) return;

  mqttClient = mqtt.connect(BROKER_URL);

  mqttClient.on('connect', () => {
    console.log('MQTT connected');
    isConnected = true;
    notify();

    mqttClient?.subscribe([
      'home/fan/state',
      'home/pump/state',
      'home/door/state',
      'home/light/state',
      'home/alert/state',
      'home/sensor/gas',
      'home/sensor/fire',
      'home/sensor/light',
      'home/sensor/rain',
      'home/device/heartbeat',
      'home/alert',
    ]);
  });

  mqttClient.on('message', handleMessage);
  mqttClient.on('error', (err) => console.error('MQTT error:', err));
  mqttClient.on('close', () => {
    isConnected = false;
    notify();
  });
}

export function useMqtt() {
  const [, forceUpdate] = useState(0);
  const pendingRollbacks = useRef<Map<DeviceId, DeviceState>>(new Map());

  useEffect(() => {
    const listener = () => forceUpdate(x => x + 1);
    listeners.add(listener);
    connect();
    return () => { listeners.delete(listener); };
  }, []);

  const publish = useCallback((topic: string, payload: object) => {
    if (mqttClient?.connected) {
      mqttClient.publish(topic, JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  // Control device with optimistic update and rollback
  const controlDevice = useCallback((
    deviceId: DeviceId,
    action: 'on' | 'off',
    controlTopic: string,
    extraPayload?: object
  ) => {
    const previousState = { ...deviceStates[deviceId] };
    
    // Optimistic update
    deviceStates[deviceId] = {
      ...deviceStates[deviceId],
      status: action,
      lastUpdated: Date.now(),
    };
    notify();

    // Store for rollback
    pendingRollbacks.current.set(deviceId, previousState);

    // Send MQTT command
    const success = publish(controlTopic, { action, ...extraPayload });

    if (!success) {
      // Immediate rollback if publish failed
      deviceStates[deviceId] = previousState;
      notify();
      toast.error('Không thể gửi lệnh. Kiểm tra kết nối.');
      return;
    }

    // Rollback after timeout if no state update received
    setTimeout(() => {
      const pending = pendingRollbacks.current.get(deviceId);
      if (pending && deviceStates[deviceId].lastUpdated === pending.lastUpdated) {
        deviceStates[deviceId] = pending;
        notify();
        toast.error(`Không nhận được phản hồi từ ${deviceId}`);
      }
      pendingRollbacks.current.delete(deviceId);
    }, 5000);
  }, [publish]);

  return {
    connected: isConnected,
    devices: deviceStates,
    sensors: sensorData,
    publish,
    controlDevice,
  };
}
