/**
 * ESP32 Simulator - Run with Node.js to simulate ESP32 device
 * Usage: node simulator.js
 * 
 * Requires: npm install mqtt
 */

const mqtt = require('mqtt');
const BROKER_URL = "wss://emqx-ws.vittapcode.id.vn/mqtt";

const options = {

  clientId: "nodejs_ws_test_" + Math.random().toString(16).substr(2, 8),

  username: "test",

  password: "viet",

  clean: true,

  connectTimeout: 5000,

  reconnectPeriod: 0,

  protocolVersion: 4

};

console.log("Connecting to:", BROKER_URL);

const client = mqtt.connect(BROKER_URL, options);

// Device states
let state = {
  fan: false,
  pump: false,
  door: false,
  alert: false,
  dryer: false, // Dryer rack state
  lights: {
    living: false,
    outside: true, // auto mode
    neopixel: false,
    neopixelColor: '#FFFFFF',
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
    neopixel: state.lights.neopixel ? 'on' : 'off',
    neopixelColor: state.lights.neopixelColor,
    bedroomColor: state.lights.bedroomColor,
    online: true
  }));

  // Dryer rack
  client.publish('home/dryer/state', JSON.stringify({
    out: state.dryer,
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
      } else if (device === 'neopixel') {
        // NeoPixel RGB control
        state.lights.neopixel = action === 'on';
        if (action === 'on') {
          state.lights.neopixelColor = payload.color || '#FFFFFF';
          state.lights.bedroomColor = 7;
        } else {
          state.lights.bedroomColor = 0;
        }
      }
      client.publish('home/light/state', JSON.stringify({
        living: state.lights.living ? 'on' : 'off',
        outside: state.lights.outside ? 'auto' : 'off',
        neopixel: state.lights.neopixel ? 'on' : 'off',
        neopixelColor: state.lights.neopixelColor,
        bedroomColor: state.lights.bedroomColor,
        online: true
      }));
      console.log(`💡 Light [${device}]: ${action}${device === 'neopixel' && payload.color ? ` (${payload.color})` : ''}`);
      break;

    case 'home/dryer/control':
      state.dryer = action === 'on';
      client.publish('home/dryer/state', JSON.stringify({
        out: state.dryer,
        online: true
      }));
      console.log(`👕 Dryer rack: ${state.dryer ? 'OUT' : 'IN'}`);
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

    // Door access commands
    case 'door/command':
      if (action === 'unlock') {
        console.log('🔓 Remote unlock command received');
        simulateAccess(true);
      } else if (action === 'reset_alarm') {
        console.log('🔕 Reset alarm command received');
        doorState.alarmActive = false;
        doorState.failedAttempts = 0;
        publishDoorStatus();
      }
      break;

    case 'door/config/pin':
      console.log('🔑 PIN update received:', payload.pinHash?.substring(0, 16) + '...');
      break;

    case 'door/config/rfid':
      console.log('💳 RFID whitelist update received:', payload.whitelist?.length, 'cards');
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
    'home/alert/control',
    'home/dryer/control',
    // Door access topics
    'door/config/pin',
    'door/config/rfid',
    'door/command'
  ]);

  // Publish initial states
  publishAllStates();
  publishSensors();
  publishDoorStatus();

  // Publish sensors every 2 seconds
  setInterval(publishSensors, 2000);

  // Publish heartbeat every 10 seconds
  setInterval(publishHeartbeat, 10000);

  // Publish door status every 30 seconds
  setInterval(publishDoorStatus, 30000);

  // Randomly vary sensor values
  setInterval(() => {
    state.sensors.gas = Math.floor(400 + Math.random() * 200);
    state.sensors.fire = Math.floor(700 + Math.random() * 200);
  }, 5000);

  console.log('Commands:');
  console.log('  Type "access" to simulate successful access');
  console.log('  Type "fail" to simulate failed attempt');
  console.log('  Type "alarm" to trigger alarm (5 fails)');
  console.log('  Press Ctrl+C to stop\n');

  // Interactive commands
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (input) => {
    const cmd = input.trim().toLowerCase();
    if (cmd === 'access') {
      simulateAccess(true);
    } else if (cmd === 'fail') {
      simulateAccess(false);
    } else if (cmd === 'alarm') {
      simulateAlarm();
    }
  });
});

// Door access state
let doorState = {
  online: true,
  alarmActive: false,
  failedAttempts: 0
};

// Publish door status
function publishDoorStatus() {
  client.publish('door/status', JSON.stringify({
    online: doorState.online,
    alarmActive: doorState.alarmActive,
    failedAttempts: doorState.failedAttempts
  }));
  console.log(`🚪 Door status: online=${doorState.online}, alarm=${doorState.alarmActive}, fails=${doorState.failedAttempts}`);
}

// Simulate access attempt
function simulateAccess(success) {
  const rfidUid = 'A1B2C3D4';
  
  if (success) {
    doorState.failedAttempts = 0;
    doorState.alarmActive = false;
    
    client.publish('door/access', JSON.stringify({
      event: 'access_granted',
      rfidUid: rfidUid,
      method: 'rfid_pin',
      timestamp: Date.now()
    }));
    console.log('✅ Access granted!');
  } else {
    doorState.failedAttempts++;
    
    client.publish('door/access', JSON.stringify({
      event: 'access_denied',
      rfidUid: rfidUid,
      method: 'invalid_pin',
      timestamp: Date.now()
    }));
    console.log(`❌ Access denied! (${doorState.failedAttempts}/5)`);
    
    // Check for alarm trigger
    if (doorState.failedAttempts >= 5) {
      simulateAlarm();
    }
  }
  
  publishDoorStatus();
}

// Simulate alarm
function simulateAlarm() {
  doorState.alarmActive = true;
  doorState.failedAttempts = 5;
  
  client.publish('door/alarm', JSON.stringify({
    reason: 'max_failed_attempts',
    failCount: 5,
    lastRfid: 'A1B2C3D4',
    timestamp: Date.now()
  }));
  
  console.log('🚨 ALARM TRIGGERED! 5 failed attempts');
  publishDoorStatus();
}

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
