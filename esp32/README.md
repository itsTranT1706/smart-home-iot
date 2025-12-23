# ESP32 Smart Home - MQTT Only (No Blynk)

## Required Arduino Libraries
Install via Library Manager:
- `PubSubClient` - MQTT client
- `ArduinoJson` - JSON serialization
- `LiquidCrystal_I2C`
- `Keypad_I2C`
- `MFRC522`
- `ESP32Servo`
- `Adafruit_NeoPixel`
- `PCF8574`

## Configuration
Edit these in `SmartHome_MQTT_Only.ino`:
```cpp
const char* ssid = "YOUR_WIFI";
const char* password = "YOUR_PASSWORD";
const char* mqtt_server = "YOUR_EMQX_IP";  // e.g., "192.168.1.100"
```

## MQTT Topic Structure

### ESP32 → Web (Published)
| Topic | Payload Example | Interval |
|-------|-----------------|----------|
| `home/sensor/gas` | `{"level": 450, "threshold": 2000}` | 2s |
| `home/sensor/fire` | `{"detected": false, "value": 800, "location": "main_room"}` | 2s |
| `home/sensor/light` | `{"bright": true}` | 2s |
| `home/sensor/rain` | `{"raining": false}` | 2s |
| `home/fan/state` | `{"status": "on", "online": true}` | on change |
| `home/pump/state` | `{"status": "off", "online": true}` | on change |
| `home/door/state` | `{"status": "open", "abnormal": false}` | on change |
| `home/light/state` | `{"living": "on", "outside": "auto", "bedroom": "off"}` | on change |
| `home/device/heartbeat` | `{"deviceId": "esp32_smarthome", "uptime": 3600}` | 10s |
| `home/alert` | `{"type": "fire", "level": "CRITICAL", "message": "..."}` | on event |

### Web → ESP32 (Subscribed)
| Topic | Payload | Action |
|-------|---------|--------|
| `home/fan/control` | `{"action": "on"}` | Turn fan on/off |
| `home/pump/control` | `{"action": "off"}` | Turn pump on/off |
| `home/door/control` | `{"action": "open"}` | Open/close door |
| `home/light/control` | `{"action": "on", "device": "living"}` | Control lights |
| `home/alert/control` | `{"action": "mute"}` | Mute alarm |

## EMQX Setup
1. Install EMQX: `docker run -d --name emqx -p 1883:1883 -p 8083:8083 -p 18083:18083 emqx/emqx`
2. Dashboard: http://localhost:18083 (admin/public)
3. WebSocket port: 8083 (for web app)
