# MQTT Testing Guide (Without ESP32)

## 1. Start EMQX Broker

```bash
docker run -d --name emqx -p 1883:1883 -p 8083:8083 -p 18083:18083 emqx/emqx
```

- MQTT: `localhost:1883`
- WebSocket: `ws://localhost:8083/mqtt`
- Dashboard: `http://localhost:18083` (admin/public)

## 2. Connect MQTTX

1. Download MQTTX: https://mqttx.app/
2. Create new connection:
   - Name: `SmartHome Test`
   - Host: `localhost`
   - Port: `1883`
   - Click Connect

## 3. Subscribe to Topics (in MQTTX)

Subscribe to these topics to see messages from web app:

```
home/fan/control
home/pump/control
home/door/control
home/light/control
home/alert/control
```

## 4. Publish Test Messages (Simulate ESP32)

Copy these JSON payloads to publish in MQTTX:

---

### Fan State
**Topic:** `home/fan/state`
```json
{"status": "on", "online": true}
```
```json
{"status": "off", "online": true}
```

---

### Pump State
**Topic:** `home/pump/state`
```json
{"status": "on", "online": true}
```
```json
{"status": "off", "online": true}
```

---

### Door State
**Topic:** `home/door/state`
```json
{"status": "open", "abnormal": false, "online": true}
```
```json
{"status": "closed", "abnormal": false, "online": true}
```
```json
{"status": "open", "abnormal": true, "online": true}
```

---

### Light State (All lights)
**Topic:** `home/light/state`
```json
{"living": "on", "outside": "auto", "bedroom": "on", "neopixel": "on", "neopixelColor": "#FFFFFF", "bedroomColor": 7, "online": true}
```
```json
{"living": "off", "outside": "off", "bedroom": "off", "neopixel": "off", "neopixelColor": "", "bedroomColor": 0, "online": true}
```

---

### NeoPixel RGB Control
**Topic:** `home/light/state`

Red:
```json
{"living": "off", "outside": "off", "bedroom": "off", "neopixel": "on", "neopixelColor": "#FF0000", "bedroomColor": 1, "online": true}
```

Green:
```json
{"living": "off", "outside": "off", "bedroom": "off", "neopixel": "on", "neopixelColor": "#00FF00", "bedroomColor": 2, "online": true}
```

Blue:
```json
{"living": "off", "outside": "off", "bedroom": "off", "neopixel": "on", "neopixelColor": "#0000FF", "bedroomColor": 3, "online": true}
```

Custom color (any hex):
```json
{"living": "off", "outside": "off", "bedroom": "off", "neopixel": "on", "neopixelColor": "#FF6B00", "bedroomColor": 7, "online": true}
```

---

### Light Control Commands (from Web to ESP32)
**Topic:** `home/light/control`

Standard bedroom light:
```json
{"action": "on", "device": "bedroom"}
```

NeoPixel with color:
```json
{"action": "on", "device": "neopixel", "color": "#FF0000"}
```

NeoPixel off:
```json
{"action": "off", "device": "neopixel"}
```

---

### Alert/Emergency State
**Topic:** `home/alert/state`
```json
{"active": true, "online": true}
```
```json
{"active": false, "online": true}
```

---

### Gas Sensor
**Topic:** `home/sensor/gas`
```json
{"level": 500, "threshold": 2000}
```
```json
{"level": 2500, "threshold": 2000}
```

---

### Fire Sensor
**Topic:** `home/sensor/fire`
```json
{"detected": false, "value": 800, "location": "main_room"}
```
```json
{"detected": true, "value": 200, "location": "main_room"}
```

---

### Light Sensor
**Topic:** `home/sensor/light`
```json
{"bright": true}
```
```json
{"bright": false}
```

---

### Rain Sensor
**Topic:** `home/sensor/rain`
```json
{"raining": false}
```
```json
{"raining": true}
```

---

### Heartbeat
**Topic:** `home/device/heartbeat`
```json
{"deviceId": "esp32_smarthome", "uptime": 3600}
```

---

### Alert Event (triggers toast notification)
**Topic:** `home/alert`
```json
{"type": "fire", "level": "CRITICAL", "message": "Phát hiện cháy tại phòng khách!"}
```
```json
{"type": "gas", "level": "WARNING", "message": "Nồng độ gas cao: 1800 ppm"}
```

---

## 5. Test Flow

1. Start EMQX broker
2. Start your Next.js frontend: `npm run dev`
3. Open MQTTX and connect
4. Subscribe to control topics
5. Publish state messages to see UI update
6. Click buttons in web UI and see control messages in MQTTX
