/**
 * ESP32 Simulator - Run with Node.js to simulate ESP32 device
 * Usage: node simulator.js
 * 
 * Requires: npm install mqtt
 */

const mqtt = require('mqtt');

const BROKER_URL = 'mqtt://localhost:1883';
const client = mqtt.connect(BROKER_URL);

// Device states
let state = {
  fan: false,
  pump: false,
  door: false,
  alert: false,
  lights: {
    living: false,
    outside: true, // auto mode
    bedroom: false,
    bedroomColor: 0
  },
  sensors: {
    gas: 450,
    fire: 800,
    light: true,
    rain: false
  }
};

// Publish all states
function publishAllStates() {
  // Fan
  client.publish('home/fan/state', JSON.stringify({
    status: state.fan ? 'on' : 'off',
    online: true
  }));

  // Pump
  client.publish('home/pump/state', JSON.stringify({
    status: state.pump ? 'on' : 'off',
    online: true
  }));

  // Door
  client.publish('home/door/state', JSON.stringify({
    status: state.door ? 'open' : 'closed',
    abnormal: false,
    online: true
  }));

  // Alert
  client.publish('home/alert/state', JSON.stringify({
    active: state.alert,
    online: true
  }));

  // Lights
  client.publish('home/light/state', JSON.stringify({
    living: state.lights.living ? 'on' : 'off',
    outside: state.lights.outside ? 'auto' : 'off',
    bedroom: state.lights.bedroom ? 'on' : 'off',
    bedroomColor: state.lights.bedroomColor,
    online: true
  }));

  console.log('📤 Published all states');
}

// Publish sensor data
function publishSensors() {
  client.publish('home/sensor/gas', JSON.stringify({
    level: state.sensors.gas,
    threshold: 2000
  }));

  client.publish('home/sensor/fire', JSON.stringify({
    detected: state.sensors.fire < 500,
    value: state.sensors.fire,
    location: 'main_room'
  }));

  client.publish('home/sensor/light', JSON.stringify({
    bright: state.sensors.light
  }));

  client.publish('home/sensor/rain', JSON.stringify({
    raining: state.sensors.rain
  }));

  console.log('📊 Published sensor data');
}

// Publish heartbeat
function publishHeartbeat() {
  client.publish('home/device/heartbeat', JSON.stringify({
    deviceId: 'esp32_simulator',
    uptime: Math.floor(process.uptime())
  }));
}

// Handle incoming control commands
function handleMessage(topic, message) {
  const payload = JSON.parse(message.toString());
  console.log(`📥 Received [${topic}]:`, payload);

  const action = payload.action;
  const device = payload.device;

  switch (topic) {
    case 'home/fan/control':
      state.fan = action === 'on';
      client.publish('home/fan/state', JSON.stringify({
        status: state.fan ? 'on' : 'off',
        online: true
      }));
      console.log(`🌀 Fan: ${state.fan ? 'ON' : 'OFF'}`);
      break;

    case 'home/pump/control':
      state.pump = action === 'on';
      client.publish('home/pump/state', JSON.stringify({
        status: state.pump ? 'on' : 'off',
        online: true
      }));
      console.log(`💧 Pump: ${state.pump ? 'ON' : 'OFF'}`);
      break;

    case 'home/door/control':
      state.door = action === 'open';
      client.publish('home/door/state', JSON.stringify({
        status: state.door ? 'open' : 'closed',
        abnormal: false,
        online: true
      }));
      console.log(`🚪 Door: ${state.door ? 'OPEN' : 'CLOSED'}`);
      break;

    case 'home/light/control':
      if (device === 'living') {
        state.lights.living = action === 'on';
      } else if (device === 'outside') {
        state.lights.outside = action === 'auto' || action === 'on';
      } else if (device === 'bedroom') {
        state.lights.bedroom = action === 'on';
        state.lights.bedroomColor = action === 'on' ? 7 : 0;
      }
      client.publish('home/light/state', JSON.stringify({
        living: state.lights.living ? 'on' : 'off',
        outside: state.lights.outside ? 'auto' : 'off',
        bedroom: state.lights.bedroom ? 'on' : 'off',
        bedroomColor: state.lights.bedroomColor,
        online: true
      }));
      console.log(`💡 Light [${device}]: ${action}`);
      break;

    case 'home/alert/control':
      if (action === 'on') {
        state.alert = true;
        state.fan = true;
        state.pump = true;
        state.door = true;
      } else if (action === 'off') {
        state.alert = false;
        state.fan = false;
        state.pump = false;
        state.door = false;
      }
      publishAllStates();
      console.log(`🚨 Alert: ${state.alert ? 'ACTIVE' : 'INACTIVE'}`);
      break;
  }
}

// Connect and setup
client.on('connect', () => {
  console.log('✅ Connected to MQTT broker');
  console.log('📡 Simulating ESP32 SmartHome device...\n');

  // Subscribe to control topics
  client.subscribe([
    'home/fan/control',
    'home/pump/control',
    'home/door/control',
    'home/light/control',
    'home/alert/control'
  ]);

  // Publish initial states
  publishAllStates();
  publishSensors();

  // Publish sensors every 2 seconds
  setInterval(publishSensors, 2000);

  // Publish heartbeat every 10 seconds
  setInterval(publishHeartbeat, 10000);

  // Randomly vary sensor values
  setInterval(() => {
    state.sensors.gas = Math.floor(400 + Math.random() * 200);
    state.sensors.fire = Math.floor(700 + Math.random() * 200);
  }, 5000);

  console.log('Commands:');
  console.log('  Press Ctrl+C to stop\n');
});

client.on('message', handleMessage);

client.on('error', (err) => {
  console.error('❌ MQTT Error:', err.message);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down simulator...');
  client.end();
  process.exit();
});
