const mqtt = require('mqtt');
const alertService = require('./alert.service');
const pushService = require('./push.service');

let client = null;
const deviceLastSeen = new Map();
const OFFLINE_THRESHOLD = parseInt(process.env.ESP32_OFFLINE_THRESHOLD_MS) || 30000;

const TOPICS = [
  'home/sensor/fire',
  'home/sensor/gas',
  'home/door/state',
  'home/device/heartbeat'
];

function connect() {
  client = mqtt.connect(process.env.MQTT_BROKER_URL, {
    username: process.env.MQTT_USERNAME,
    password: process.env.MQTT_PASSWORD
  });

  client.on('connect', () => {
    console.log('MQTT connected');
    TOPICS.forEach(topic => client.subscribe(topic));
  });

  client.on('message', handleMessage);
  client.on('error', (err) => console.error('MQTT error:', err));

  // Check for offline devices every 10 seconds
  setInterval(checkOfflineDevices, 10000);
}

async function handleMessage(topic, message) {
  const payload = JSON.parse(message.toString());
  console.log(`MQTT [${topic}]:`, payload);

  if (topic === 'home/sensor/fire') {
    await handleFireAlert(payload);
  } else if (topic === 'home/sensor/gas') {
    await handleGasAlert(payload);
  } else if (topic === 'home/door/state') {
    await handleDoorEvent(payload);
  } else if (topic === 'home/device/heartbeat') {
    deviceLastSeen.set(payload.deviceId, Date.now());
  }
}

async function handleFireAlert(payload) {
  if (payload.detected) {
    const alert = await alertService.createAlert({
      type: 'fire',
      level: 'CRITICAL',
      message: `Fire detected at ${payload.location || 'unknown location'}`
    });
    await pushService.sendToAll('🔥 Fire Alert!', alert.message);
  }
}

async function handleGasAlert(payload) {
  if (payload.level > (payload.threshold || 500)) {
    const alert = await alertService.createAlert({
      type: 'gas',
      level: payload.level > 800 ? 'CRITICAL' : 'WARNING',
      message: `Gas leak detected: ${payload.level} ppm`
    });
    await pushService.sendToAll('⚠️ Gas Leak!', alert.message);
  }
}

async function handleDoorEvent(payload) {
  const { status, state, actor, abnormal } = payload;
  
  // Use 'status' (from new format) or 'state' (from old format)
  const eventType = status || state;
  
  if (eventType) {
    await alertService.createAccessLog({
      eventType: eventType,
      actor: actor || 'unknown'
    });
  }

  if (abnormal) {
    const alert = await alertService.createAlert({
      type: 'door',
      level: 'WARNING',
      message: `Abnormal door access: ${eventType} by ${actor || 'unknown'}`
    });
    await pushService.sendToAll('🚪 Door Alert!', alert.message);
  }
}

async function checkOfflineDevices() {
  const now = Date.now();
  for (const [deviceId, lastSeen] of deviceLastSeen) {
    if (now - lastSeen > OFFLINE_THRESHOLD) {
      await pushService.sendToAll('📡 Device Offline', `ESP32 ${deviceId} is offline`);
      deviceLastSeen.delete(deviceId);
    }
  }
}

function publish(topic, message) {
  if (client) client.publish(topic, JSON.stringify(message));
}

module.exports = { connect, publish };
