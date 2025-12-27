// ==================== SMART HOME ESP32 - MQTT VERSION + DOOR ACCESS ====================
// Original SmartHomeCodePlus_MQTT.ino with enhanced door access system
// Added: SHA-256 authentication, 5-fail alarm, MQTT door access logs

#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <Keypad_I2C.h>
#include <Keypad.h>
#include <SPI.h>
#include <MFRC522.h>
#include <ESP32Servo.h>
#include <Adafruit_NeoPixel.h>
#include <mbedtls/sha256.h>
#include <Preferences.h>

// ⚡ Fix conflict Keypad_I2C và PCF8574
#undef PCF8574
#include "PCF8574.h"

#include "BluetoothSerial.h"
BluetoothSerial SerialBT;

#include <WiFi.h>
#include <WiFiClient.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

char ssid[] = "Truonghop";
char pass[] = "khongbiet@";

// ================== MQTT Config ==================
const char* mqtt_server = "emqx-mqtt.vittapcode.id.vn";  // EMQX broker (TCP endpoint)
const int mqtt_port = 1883;                              // Standard MQTT port
const char* mqtt_user = "test";                          // MQTT username
const char* mqtt_pass = "viet";                          // MQTT password
const char* device_id = "esp32_smarthome";

WiFiClient espClient;
PubSubClient mqtt(espClient);
Preferences preferences;

// MQTT Topics - Publish (Original SmartHome)
#define TOPIC_SENSOR_GAS      "home/sensor/gas"
#define TOPIC_SENSOR_FIRE     "home/sensor/fire"
#define TOPIC_SENSOR_LIGHT    "home/sensor/light"
#define TOPIC_SENSOR_RAIN     "home/sensor/rain"
#define TOPIC_HEARTBEAT       "home/device/heartbeat"
#define TOPIC_FAN_STATE       "home/fan/state"
#define TOPIC_PUMP_STATE      "home/pump/state"
#define TOPIC_DOOR_STATE      "home/door/state"
#define TOPIC_LIGHT_STATE     "home/light/state"
#define TOPIC_ALERT_STATE     "home/alert/state"

// MQTT Topics - Subscribe (Original SmartHome)
#define TOPIC_FAN_CTRL        "home/fan/control"
#define TOPIC_PUMP_CTRL       "home/pump/control"
#define TOPIC_DOOR_CTRL       "home/door/control"
#define TOPIC_LIGHT_CTRL      "home/light/control"
#define TOPIC_ALERT_CTRL      "home/alert/control"

// MQTT Topics - Door Access System (New)
#define TOPIC_DOOR_ACCESS     "door/access"
#define TOPIC_DOOR_ALARM      "door/alarm"
#define TOPIC_DOOR_STATUS     "door/status"
#define TOPIC_DOOR_CONFIG_PIN "door/config/pin"
#define TOPIC_DOOR_CONFIG_RFID "door/config/rfid"
#define TOPIC_DOOR_COMMAND    "door/command"

// MQTT Topics - RFID Enrollment
#define TOPIC_DOOR_ENROLLMENT       "door/enrollment"
#define TOPIC_DOOR_ENROLLMENT_SCAN  "door/enrollment/scan"
#define TOPIC_DOOR_ENROLLMENT_RESULT "door/enrollment/result"

// ================== LCD I2C ==================
LiquidCrystal_I2C lcd01(0x27, 16, 2);  // LCD địa chỉ 27
LiquidCrystal_I2C lcd02(0x26, 16, 2);  // LCD địa chỉ 26

// ================== Keypad qua PCF8574 ==================
#define KEYPAD_ADDR 0x20
const byte ROWS = 4, COLS = 4;
char keys[ROWS][COLS] = {
  { '1', '2', '3', 'A' },
  { '4', '5', '6', 'B' },
  { '7', '8', '9', 'C' },
  { '*', '0', '#', 'D' }
};
byte rowPins[ROWS] = { 0, 1, 2, 3 };
byte colPins[COLS] = { 4, 5, 6, 7 };
Keypad_I2C keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS, KEYPAD_ADDR, 1, &Wire);

// ================== RFID RC522 ==================
#define SS_PIN 5
#define RST_PIN 4
MFRC522 mfrc522(SS_PIN, RST_PIN);

// ================== Servo ==================
Servo doorServo;
#define SERVO_PIN 25

// ================== Cảm biến & Relay ==================
#define GAS_SENSOR 34    // MQ-2 (AO analog)
#define FLAME_SENSOR 35  // Flame sensor A0
#define RELAY_FAN 27     // quạt
#define RELAY_PUMP 26    // bơm
#define BUZZER_PIN 14    // buzzer
#define LED_ALARM 12     // LED đỏ cảnh báo 🔴
#define LDR_SENSOR 32    // cảm biến ánh sáng

// ================== Hệ thống đèn ==================
#define LIGHT_OUT 17  // đèn ngoài (relay)
#define LIGHT_LIV 15  // đèn khách (relay)
#define LIGHT_BED 2   // đèn ngủ (NeoPixel)

#define NUMPIXELS 12
Adafruit_NeoPixel pixels(NUMPIXELS, LIGHT_BED, NEO_GRB + NEO_KHZ800);

// ================== Giàn phơi ==================
#define RAIN_SENSOR 16    // cảm biến mưa DO
Servo dryServo;           // servo giàn phơi
#define DRY_SERVO_PIN 13  // chân servo phơi

bool dryingOut = false;  // trạng thái giàn phơi

// ================== PCF8574 Buttons ==================
PCF8574 pcf(0x21);
#define BTN_DOOR 0
#define BTN_FAN 1
#define BTN_PUMP 2
#define BTN_LIGHT 3
#define BTN_L_OUT 4
#define BTN_L_LIV 5
#define BTN_L_BED 6
#define BTN_FIRE 7

// ================== Biến toàn cục (Original SmartHome) ==================
bool wifiConnected = false;
String passwordSet = "1234";
String inputPass = "";
byte validUID[4] = { 0x3A, 0x4D, 0x32, 0x16 };
bool emergencyMode = false;
bool fireAlertSent = false;
bool gasAlertSent = false;
bool fanState = false;
bool pumpState = false;
bool alarmMuted = false;
bool lightOut = false, lightLiv = false, lightBed = false;
bool fireDoorOpened = false;
bool changePassMode = false;
int changeStep = 0;
String newPassword = "";
bool lightOutAuto = true;
int bedColorIndex = 0;

// ================== Door Access Variables (New) ==================
#define MAX_RFID_CARDS 3
#define PIN_LENGTH 4
#define MAX_FAILED_ATTEMPTS 5

struct RFIDCard {
  char uidHash[65];  // SHA-256 hex string
  char username[32];
  bool active;
};

RFIDCard rfidWhitelist[MAX_RFID_CARDS];
char storedPinHash[65];
int failedAttempts = 0;
bool doorAlarmActive = false;
bool rfidValidated = false;
String currentRfidUid = "";
String inputPin = "";
unsigned long rfidTimeout = 0;
const unsigned long RFID_TIMEOUT_MS = 30000; // 30 seconds to enter PIN

// ================== RFID Enrollment Variables (New) ==================
bool enrollmentMode = false;
String enrollmentUsername = "";
unsigned long enrollmentStartTime = 0;
const unsigned long ENROLLMENT_TIMEOUT_MS = 60000; // 60 seconds timeout

// ================== MQTT Timing ==================
unsigned long lastMqttPublish = 0;
unsigned long lastHeartbeat = 0;
unsigned long lastDoorStatus = 0;
#define MQTT_PUBLISH_INTERVAL 500
#define HEARTBEAT_INTERVAL 10000
#define DOOR_STATUS_INTERVAL 30000


// ================== SHA-256 Hash Function (New) ==================
void sha256Hash(const char* input, char* output) {
  unsigned char hash[32];
  mbedtls_sha256_context ctx;
  
  mbedtls_sha256_init(&ctx);
  mbedtls_sha256_starts(&ctx, 0);
  mbedtls_sha256_update(&ctx, (const unsigned char*)input, strlen(input));
  mbedtls_sha256_finish(&ctx, hash);
  mbedtls_sha256_free(&ctx);
  
  for (int i = 0; i < 32; i++) {
    sprintf(output + (i * 2), "%02x", hash[i]);
  }
  output[64] = '\0';
}

// ================== NVS Storage Functions (New) ==================
void loadCredentials() {
  preferences.begin("doorauth", true);
  
  String pin = preferences.getString("pinHash", "");
  if (pin.length() > 0) {
    pin.toCharArray(storedPinHash, 65);
  } else {
    sha256Hash("1234", storedPinHash);
  }
  
  for (int i = 0; i < MAX_RFID_CARDS; i++) {
    String key = "rfid" + String(i);
    String hash = preferences.getString((key + "_hash").c_str(), "");
    String name = preferences.getString((key + "_name").c_str(), "");
    
    if (hash.length() > 0) {
      hash.toCharArray(rfidWhitelist[i].uidHash, 65);
      name.toCharArray(rfidWhitelist[i].username, 32);
      rfidWhitelist[i].active = true;
    } else {
      rfidWhitelist[i].active = false;
    }
  }
  
  preferences.end();
  Serial.println("✅ Door credentials loaded from NVS");
}

void saveCredentials() {
  preferences.begin("doorauth", false);
  preferences.putString("pinHash", storedPinHash);
  
  for (int i = 0; i < MAX_RFID_CARDS; i++) {
    String key = "rfid" + String(i);
    if (rfidWhitelist[i].active) {
      preferences.putString((key + "_hash").c_str(), rfidWhitelist[i].uidHash);
      preferences.putString((key + "_name").c_str(), rfidWhitelist[i].username);
    } else {
      preferences.remove((key + "_hash").c_str());
      preferences.remove((key + "_name").c_str());
    }
  }
  
  preferences.end();
  Serial.println("✅ Door credentials saved to NVS");
}

// ================== Door Access Authentication (New) ==================
bool validateRfidHash(String uid) {
  char uidHash[65];
  sha256Hash(uid.c_str(), uidHash);
  
  for (int i = 0; i < MAX_RFID_CARDS; i++) {
    if (rfidWhitelist[i].active && strcmp(uidHash, rfidWhitelist[i].uidHash) == 0) {
      Serial.printf("✅ RFID valid: %s\n", rfidWhitelist[i].username);
      return true;
    }
  }
  return false;
}

bool validatePinHash(String pin) {
  char pinHash[65];
  sha256Hash(pin.c_str(), pinHash);
  return strcmp(pinHash, storedPinHash) == 0;
}

// ================== Door Access MQTT Functions (New) ==================
void publishDoorAccessLog(const char* event, String rfidUid, String method) {
  if (!mqtt.connected()) return;
  
  StaticJsonDocument<256> doc;
  doc["event"] = event;
  doc["rfidUid"] = rfidUid.length() > 0 ? rfidUid : "NONE";
  doc["method"] = method;
  doc["timestamp"] = millis();
  
  char buffer[256];
  serializeJson(doc, buffer);
  mqtt.publish(TOPIC_DOOR_ACCESS, buffer);
  Serial.printf("📤 Door Access: %s\n", event);
}

void publishDoorAlarm(const char* reason) {
  if (!mqtt.connected()) return;
  
  StaticJsonDocument<256> doc;
  doc["reason"] = reason;
  doc["failCount"] = failedAttempts;
  doc["lastRfid"] = currentRfidUid.length() > 0 ? currentRfidUid : "UNKNOWN";
  doc["timestamp"] = millis();
  
  char buffer[256];
  serializeJson(doc, buffer);
  mqtt.publish(TOPIC_DOOR_ALARM, buffer);
  Serial.println("📤 Door Alarm published");
}

void publishDoorStatusEnhanced() {
  if (!mqtt.connected()) return;
  
  StaticJsonDocument<256> doc;
  doc["online"] = true;
  doc["alarmActive"] = doorAlarmActive;
  doc["failedAttempts"] = failedAttempts;
  
  char buffer[256];
  serializeJson(doc, buffer);
  mqtt.publish(TOPIC_DOOR_STATUS, buffer);
}

void handleFailedDoorAttempt(String reason, String rfidUid) {
  failedAttempts++;
  Serial.printf("❌ Failed attempt %d/5: %s\n", failedAttempts, reason.c_str());
  
  buzzerBeep(1, 500, 0);
  digitalWrite(LED_ALARM, HIGH);
  delay(300);
  digitalWrite(LED_ALARM, LOW);
  
  publishDoorAccessLog("access_denied", rfidUid, reason);
  
  if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
    triggerDoorAlarm();
  }
  
  rfidValidated = false;
  currentRfidUid = "";
  inputPin = "";
}

void triggerDoorAlarm() {
  doorAlarmActive = true;
  Serial.println("🚨 DOOR ALARM - 5 failed attempts!");
  
  publishDoorAlarm("max_failed_attempts");
  
  digitalWrite(LED_ALARM, HIGH);
  
  for (int i = 0; i < 10; i++) {
    digitalWrite(BUZZER_PIN, HIGH);
    delay(200);
    digitalWrite(BUZZER_PIN, LOW);
    delay(100);
  }
  
  lcd01.clear();
  lcd01.print("!!! ALARM !!!");
  lcd01.setCursor(0, 1);
  lcd01.print("5 lan that bai");
}

void resetDoorAlarm() {
  doorAlarmActive = false;
  failedAttempts = 0;
  digitalWrite(LED_ALARM, LOW);
  digitalWrite(BUZZER_PIN, LOW);
  
  lcd01.clear();
  lcd01.print("Alarm reset");
  delay(1000);
  lcd01.clear();
  lcd01.print("Nhap mat khau:");
  
  publishDoorStatusEnhanced();
  Serial.println("✅ Door alarm reset");
}

void unlockDoorEnhanced() {
  Serial.println("🔓 Door unlocked (Enhanced)!");
  
  buzzerBeep(2, 100, 100);
  openAndCloseDoorSmooth();
  
  failedAttempts = 0;
  rfidValidated = false;
  currentRfidUid = "";
  inputPin = "";
  
  publishDoorAccessLog("access_granted", currentRfidUid, "rfid_pin");
}


// ================== MQTT Helper Functions (Original) ==================
void publishJson(const char* topic, JsonDocument& doc) {
  char buffer[256];
  serializeJson(doc, buffer);
  mqtt.publish(topic, buffer);
}

void publishFanState() {
  StaticJsonDocument<128> doc;
  doc["status"] = fanState ? "on" : "off";
  doc["online"] = true;
  publishJson(TOPIC_FAN_STATE, doc);
}

void publishPumpState() {
  StaticJsonDocument<128> doc;
  doc["status"] = pumpState ? "on" : "off";
  doc["online"] = true;
  publishJson(TOPIC_PUMP_STATE, doc);
}

void publishDoorState() {
  StaticJsonDocument<128> doc;
  doc["status"] = fireDoorOpened ? "open" : "closed";
  doc["abnormal"] = emergencyMode;
  doc["online"] = true;
  publishJson(TOPIC_DOOR_STATE, doc);
}

void publishLightState() {
  StaticJsonDocument<256> doc;
  doc["living"] = lightLiv ? "on" : "off";
  doc["outside"] = lightOutAuto ? "auto" : "off";
  doc["bedroom"] = lightBed ? "on" : "off";
  doc["neopixel"] = bedColorIndex > 0 ? "on" : "off";
  doc["neopixelColor"] = bedColorIndex > 0 ? neoPixelColorHex : "";
  doc["bedroomColor"] = bedColorIndex; // Backward compatibility
  doc["online"] = true;
  publishJson(TOPIC_LIGHT_STATE, doc);
}

void publishAlertState() {
  StaticJsonDocument<128> doc;
  doc["active"] = emergencyMode;
  doc["online"] = true;
  publishJson(TOPIC_ALERT_STATE, doc);
}

void publishAllStates() {
  publishFanState();
  publishPumpState();
  publishDoorState();
  publishLightState();
  publishAlertState();
}

// ================== Helper Functions (Original) ==================
void neoPixelOn() {
  for (int i = 0; i < NUMPIXELS; i++) {
    pixels.setPixelColor(i, pixels.Color(255, 255, 255));
  }
  pixels.show();
}

void neoPixelOff() {
  for (int i = 0; i < NUMPIXELS; i++) {
    pixels.setPixelColor(i, 0);
  }
  pixels.show();
}

void moveServoSmooth(Servo &servo, int startAngle, int endAngle, int stepDelay) {
  if (startAngle < endAngle) {
    for (int pos = startAngle; pos <= endAngle; pos++) {
      servo.write(pos);
      delay(stepDelay);
    }
  } else {
    for (int pos = startAngle; pos >= endAngle; pos--) {
      servo.write(pos);
      delay(stepDelay);
    }
  }
}

void buzzerBeep(int times, int duration, int pause) {
  for (int i = 0; i < times; i++) {
    digitalWrite(BUZZER_PIN, HIGH);
    delay(duration);
    digitalWrite(BUZZER_PIN, LOW);
    if (i < times - 1) delay(pause);
  }
}

void setBedColor(int index) {
  bedColorIndex = index;
  if (index == 0) {
    neoPixelOff();
  } else {
    uint32_t color;
    switch (index) {
      case 1: color = pixels.Color(255, 0, 0); break;
      case 2: color = pixels.Color(0, 255, 0); break;
      case 3: color = pixels.Color(0, 0, 255); break;
      case 4: color = pixels.Color(255, 255, 0); break;
      case 5: color = pixels.Color(255, 0, 255); break;
      case 6: color = pixels.Color(0, 255, 255); break;
      case 7: color = pixels.Color(255, 255, 255); break;
      default: color = 0; break;
    }
    for (int i = 0; i < NUMPIXELS; i++) {
      pixels.setPixelColor(i, color);
    }
    pixels.show();
  }
}

// NeoPixel RGB color storage
String neoPixelColorHex = "#FFFFFF";

// Set NeoPixel color from hex string (e.g., "#FF0000")
void setNeoPixelColor(const char* hexColor) {
  neoPixelColorHex = String(hexColor);
  
  // Parse hex color
  long colorValue = strtol(hexColor + 1, NULL, 16); // Skip '#'
  uint8_t r = (colorValue >> 16) & 0xFF;
  uint8_t g = (colorValue >> 8) & 0xFF;
  uint8_t b = colorValue & 0xFF;
  
  // Set all pixels to the color
  for (int i = 0; i < NUMPIXELS; i++) {
    pixels.setPixelColor(i, pixels.Color(r, g, b));
  }
  pixels.show();
  
  // Update bedColorIndex for backward compatibility
  bedColorIndex = 7; // Mark as on
  
  Serial.printf("🌈 NeoPixel set to: %s (R:%d G:%d B:%d)\n", hexColor, r, g, b);
}

// ================== Door Functions (Original) ==================
void openDoorSmooth() {
  lcd01.clear();
  lcd01.print("Mo cua...");
  moveServoSmooth(doorServo, 0, 90, 12);
}

void closeDoorSmooth() {
  lcd01.clear();
  lcd01.print("Dong cua...");
  moveServoSmooth(doorServo, 90, 0, 12);
  lcd01.clear();
  lcd01.print("Nhap mat khau:");
}

void openAndCloseDoorSmooth() {
  openDoorSmooth();
  fireDoorOpened = true;
  publishDoorState();
  delay(3000);
  closeDoorSmooth();
  fireDoorOpened = false;
  publishDoorState();
}


// ================== MQTT Callback (Enhanced) ==================
void mqttCallback(char* topic, byte* payload, unsigned int length) {
  String message;
  for (unsigned int i = 0; i < length; i++) {
    message += (char)payload[i];
  }
  
  Serial.print("📥 MQTT [");
  Serial.print(topic);
  Serial.print("]: ");
  Serial.println(message);

  StaticJsonDocument<512> doc;
  DeserializationError error = deserializeJson(doc, message);
  if (error) {
    Serial.println("❌ JSON parse failed");
    return;
  }

  String topicStr = String(topic);
  String action = doc["action"] | "";
  String device = doc["device"] | "";

  // ========== Original SmartHome MQTT Handlers ==========
  if (topicStr == TOPIC_FAN_CTRL) {
    fanState = (action == "on");
    digitalWrite(RELAY_FAN, fanState ? LOW : HIGH);
    Serial.println(fanState ? "🌀 MQTT: Quạt ON" : "🌀 MQTT: Quạt OFF");
    lcd02.clear();
    lcd02.print(fanState ? "Quat: ON" : "Quat: OFF");
    publishFanState();
  }
  else if (topicStr == TOPIC_PUMP_CTRL) {
    pumpState = (action == "on");
    digitalWrite(RELAY_PUMP, pumpState ? LOW : HIGH);
    Serial.println(pumpState ? "💧 MQTT: Bơm ON" : "💧 MQTT: Bơm OFF");
    lcd02.clear();
    lcd02.print(pumpState ? "Bom: ON" : "Bom: OFF");
    publishPumpState();
  }
  else if (topicStr == TOPIC_DOOR_CTRL) {
    if (action == "open" && !fireDoorOpened) {
      buzzerBeep(2, 100, 100);
      openDoorSmooth();
      fireDoorOpened = true;
      lcd02.clear();
      lcd02.print("Cua: MO (MQTT)");
      publishDoorAccessLog("access_granted", "MQTT", "web_admin");
      failedAttempts = 0;
    } else if (action == "close" && fireDoorOpened) {
      buzzerBeep(2, 100, 100);
      closeDoorSmooth();
      fireDoorOpened = false;
      lcd02.clear();
      lcd02.print("Cua: DONG (MQTT)");
    }
    publishDoorState();
  }
  else if (topicStr == TOPIC_LIGHT_CTRL) {
    if (device == "living") {
      lightLiv = (action == "on");
      digitalWrite(LIGHT_LIV, lightLiv ? HIGH : LOW);
      lcd02.clear();
      lcd02.print(lightLiv ? "Den khach: ON" : "Den khach: OFF");
    } else if (device == "outside") {
      if (action == "auto") {
        lightOutAuto = true;
        lcd02.clear();
        lcd02.print("Den ngoai: AUTO");
      } else {
        lightOutAuto = false;
        digitalWrite(LIGHT_OUT, LOW);
        lcd02.clear();
        lcd02.print("Den ngoai: OFF");
      }
    } else if (device == "bedroom") {
      // Standard bedroom light ON/OFF
      lightBed = (action == "on");
      lcd02.clear();
      lcd02.print(lightBed ? "Den ngu: ON" : "Den ngu: OFF");
    } else if (device == "neopixel") {
      // NeoPixel RGB control with color picker
      if (action == "on") {
        const char* colorHex = doc["color"] | "#FFFFFF";
        setNeoPixelColor(colorHex);
        lcd02.clear();
        lcd02.print("NeoPixel: ON");
      } else {
        setBedColor(0);
        lcd02.clear();
        lcd02.print("NeoPixel: OFF");
      }
    }
    publishLightState();
  }
  else if (topicStr == TOPIC_ALERT_CTRL) {
    if (action == "on") {
      emergencyMode = true;
      digitalWrite(BUZZER_PIN, HIGH);
      digitalWrite(LED_ALARM, HIGH);
      digitalWrite(RELAY_FAN, LOW);
      digitalWrite(RELAY_PUMP, LOW);
      fanState = true;
      pumpState = true;
      if (!fireDoorOpened) {
        openDoorSmooth();
        fireDoorOpened = true;
      }
      lightOutAuto = false;
      lightLiv = false;
      digitalWrite(LIGHT_OUT, LOW);
      digitalWrite(LIGHT_LIV, LOW);
      setBedColor(0);
      lcd02.clear();
      lcd02.print("CANH BAO: ON");
    } else if (action == "off") {
      emergencyMode = false;
      digitalWrite(BUZZER_PIN, LOW);
      digitalWrite(LED_ALARM, LOW);
      digitalWrite(RELAY_FAN, HIGH);
      digitalWrite(RELAY_PUMP, HIGH);
      fanState = false;
      pumpState = false;
      if (fireDoorOpened) {
        closeDoorSmooth();
        fireDoorOpened = false;
      }
      lcd02.clear();
      lcd02.print("CANH BAO: OFF");
      lcd01.clear();
      lcd01.print("Nhap mat khau:");
    } else if (action == "mute") {
      alarmMuted = true;
      digitalWrite(BUZZER_PIN, LOW);
    }
    publishAllStates();
  }
  
  // ========== New Door Access MQTT Handlers ==========
  else if (topicStr == TOPIC_DOOR_CONFIG_PIN) {
    const char* newPinHash = doc["pinHash"];
    if (newPinHash && strlen(newPinHash) == 64) {
      strcpy(storedPinHash, newPinHash);
      saveCredentials();
      Serial.println("✅ PIN updated via MQTT");
    }
  }
  else if (topicStr == TOPIC_DOOR_CONFIG_RFID) {
    JsonArray whitelist = doc["whitelist"];
    for (int i = 0; i < MAX_RFID_CARDS; i++) {
      rfidWhitelist[i].active = false;
    }
    
    int idx = 0;
    for (JsonObject card : whitelist) {
      if (idx >= MAX_RFID_CARDS) break;
      const char* uidHash = card["uidHash"];
      const char* username = card["username"] | "User";
      
      if (uidHash && strlen(uidHash) == 64) {
        strcpy(rfidWhitelist[idx].uidHash, uidHash);
        strncpy(rfidWhitelist[idx].username, username, 31);
        rfidWhitelist[idx].active = true;
        idx++;
      }
    }
    saveCredentials();
    Serial.printf("✅ RFID whitelist updated: %d cards\n", idx);
  }
  else if (topicStr == TOPIC_DOOR_COMMAND) {
    if (strcmp(action.c_str(), "unlock") == 0) {
      buzzerBeep(2, 100, 100);
      openAndCloseDoorSmooth();
      publishDoorAccessLog("access_granted", "REMOTE", "web_admin");
      failedAttempts = 0;
    } else if (strcmp(action.c_str(), "reset_alarm") == 0) {
      resetDoorAlarm();
    }
  }
  // ========== RFID Enrollment MQTT Handlers ==========
  else if (topicStr == TOPIC_DOOR_ENROLLMENT) {
    if (strcmp(action.c_str(), "start") == 0) {
      // Enter enrollment mode
      enrollmentMode = true;
      enrollmentStartTime = millis();
      const char* username = doc["username"] | "User";
      enrollmentUsername = String(username);
      
      lcd01.clear();
      lcd01.print("Dang ky the:");
      lcd01.setCursor(0, 1);
      lcd01.print(enrollmentUsername.substring(0, 16));
      
      buzzerBeep(2, 100, 100);
      Serial.printf("📝 Enrollment mode started for: %s\n", username);
    } else if (strcmp(action.c_str(), "cancel") == 0) {
      // Exit enrollment mode
      enrollmentMode = false;
      enrollmentUsername = "";
      
      lcd01.clear();
      lcd01.print("Huy dang ky");
      delay(1000);
      lcd01.clear();
      lcd01.print("Nhap mat khau:");
      
      buzzerBeep(1, 500, 0);
      Serial.println("❌ Enrollment mode cancelled");
    }
  }
  else if (topicStr == TOPIC_DOOR_ENROLLMENT_RESULT) {
    // Handle enrollment result from server
    bool success = doc["success"] | false;
    const char* message = doc["message"] | "";
    
    enrollmentMode = false;
    enrollmentUsername = "";
    
    lcd01.clear();
    if (success) {
      lcd01.print("Dang ky OK!");
      lcd01.setCursor(0, 1);
      lcd01.print(String(message).substring(0, 16));
      buzzerBeep(3, 100, 100);
      Serial.printf("✅ Enrollment success: %s\n", message);
    } else {
      lcd01.print("Dang ky FAIL!");
      lcd01.setCursor(0, 1);
      lcd01.print(String(message).substring(0, 16));
      buzzerBeep(1, 1000, 0);
      Serial.printf("❌ Enrollment failed: %s\n", message);
    }
    
    delay(3000);
    lcd01.clear();
    lcd01.print("Nhap mat khau:");
  }
}

// Non-blocking MQTT reconnect
unsigned long lastMqttReconnect = 0;
#define MQTT_RECONNECT_INTERVAL 5000

void connectMQTT() {
  // Non-blocking: only try once per interval
  if (millis() - lastMqttReconnect < MQTT_RECONNECT_INTERVAL) {
    return;
  }
  lastMqttReconnect = millis();
  
  Serial.print("🔗 Connecting MQTT...");
  String clientId = "ESP32-" + String(random(0xffff), HEX);
  
  if (mqtt.connect(clientId.c_str(), mqtt_user, mqtt_pass)) {
    Serial.println("connected!");
    lcd02.clear();
    lcd02.print("MQTT: OK");
    
    // Subscribe to original SmartHome topics
    mqtt.subscribe(TOPIC_FAN_CTRL);
    mqtt.subscribe(TOPIC_PUMP_CTRL);
    mqtt.subscribe(TOPIC_DOOR_CTRL);
    mqtt.subscribe(TOPIC_LIGHT_CTRL);
    mqtt.subscribe(TOPIC_ALERT_CTRL);
    
    // Subscribe to new Door Access topics
    mqtt.subscribe(TOPIC_DOOR_CONFIG_PIN);
    mqtt.subscribe(TOPIC_DOOR_CONFIG_RFID);
    mqtt.subscribe(TOPIC_DOOR_COMMAND);
    
    // Subscribe to RFID Enrollment topics
    mqtt.subscribe(TOPIC_DOOR_ENROLLMENT);
    mqtt.subscribe(TOPIC_DOOR_ENROLLMENT_RESULT);
    
    // Publish initial states
    publishAllStates();
    publishDoorStatusEnhanced();
  } else {
    Serial.print("failed, rc=");
    Serial.print(mqtt.state());
    Serial.println(" - system continues offline");
    lcd02.clear();
    lcd02.print("MQTT: Offline");
  }
}


// ================== Setup (Enhanced) ==================
void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);

  // LCD
  lcd01.init();
  lcd02.init();
  lcd01.backlight();
  lcd02.backlight();
  lcd01.print("He thong khoi");
  lcd02.print("He thong khoi");
  lcd01.setCursor(0, 1);
  lcd02.setCursor(0, 1);
  lcd01.print("dong...");
  lcd02.print("dong...");
  delay(2000);
  lcd01.clear();
  lcd02.clear();
  lcd01.print("Nhap mat khau:");
  lcd02.print("Active:");

  // Keypad
  keypad.begin();

  // RFID
  SPI.begin(18, 19, 23, 5);
  mfrc522.PCD_Init();

  // Servo
  doorServo.setPeriodHertz(50);
  doorServo.attach(SERVO_PIN, 500, 2400);
  doorServo.write(0);

  // IO Pins
  pinMode(FLAME_SENSOR, INPUT);
  pinMode(GAS_SENSOR, INPUT);
  pinMode(RELAY_FAN, OUTPUT);
  pinMode(RELAY_PUMP, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(LED_ALARM, OUTPUT);
  pinMode(LIGHT_LIV, OUTPUT);
  pinMode(LDR_SENSOR, INPUT);
  pinMode(LIGHT_OUT, OUTPUT);
  
  // Initialize outputs
  digitalWrite(RELAY_FAN, HIGH);
  digitalWrite(RELAY_PUMP, HIGH);
  digitalWrite(BUZZER_PIN, LOW);
  digitalWrite(LED_ALARM, LOW);
  digitalWrite(LIGHT_OUT, LOW);
  digitalWrite(LIGHT_LIV, LOW);

  // NeoPixel
  pixels.begin();
  neoPixelOff();

  // PCF8574
  if (!pcf.begin()) {
    Serial.println("❌ Không tìm thấy PCF8574!");
    while (1);
  }
  for (int i = 0; i < 8; i++) pcf.write(i, HIGH);

  // Giàn phơi
  pinMode(RAIN_SENSOR, INPUT);
  dryServo.setPeriodHertz(50);
  dryServo.attach(DRY_SERVO_PIN, 500, 2400);
  dryServo.write(0);

  // Bluetooth
  if (!SerialBT.begin("ESP32_SMARTHOME")) {
    Serial.println("❌ Bluetooth không khởi động được!");
  } else {
    Serial.println("✅ Bluetooth sẵn sàng: ESP32_SMARTHOME");
  }

  // Load door access credentials (New)
  loadCredentials();

  // WiFi
  lcd02.clear();
  lcd02.print("Connecting WiFi");
  WiFi.begin(ssid, pass);
  Serial.print("Connecting to WiFi");
  int retry = 0;
  while (WiFi.status() != WL_CONNECTED && retry < 20) {
    delay(500);
    Serial.print(".");
    retry++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n✅ WiFi connected!");
    Serial.print("IP: ");
    Serial.println(WiFi.localIP());
    lcd02.clear();
    lcd02.print("WiFi: OK");
    wifiConnected = true;
  } else {
    Serial.println("\n❌ WiFi failed!");
    lcd02.clear();
    lcd02.print("WiFi: Fail");
  }

  // MQTT
  mqtt.setServer(mqtt_server, mqtt_port);
  mqtt.setCallback(mqttCallback);
  mqtt.setBufferSize(1024);

  delay(2000);
  Serial.println("🏠 Hệ thống sẵn sàng! (Enhanced with Door Access)");
}


// ================== Main Loop (Enhanced) ==================
void loop() {
  // MQTT connection
  if (wifiConnected) {
    if (!mqtt.connected()) {
      connectMQTT();
    }
    mqtt.loop();
  }

  // Door Alarm Mode (blocks input)
  if (doorAlarmActive) {
    digitalWrite(LED_ALARM, (millis() / 500) % 2);
    
    static unsigned long lastAlarmBeep = 0;
    if (millis() - lastAlarmBeep > 2000) {
      lastAlarmBeep = millis();
      buzzerBeep(1, 500, 0);
    }
    
    // Only allow alarm reset via MQTT or button
    if (pcf.read(BTN_FIRE) == LOW) {
      delay(300);
      resetDoorAlarm();
    }
    return;
  }

  // -------- PHẦN 1: BÁO CHÁY / GAS (Original) --------
  int flameValue = analogRead(FLAME_SENSOR);
  int gasValue = analogRead(GAS_SENSOR);
  int flameThreshold = 500;

  static unsigned long dangerEndTime = 0;
  static bool dangerActive = false;

  if (!alarmMuted && (flameValue < flameThreshold || gasValue > 2000)) {
    dangerActive = true;
    dangerEndTime = millis() + 5000;

    digitalWrite(BUZZER_PIN, HIGH);
    digitalWrite(LED_ALARM, HIGH);

    if (flameValue < flameThreshold) {
      emergencyMode = true;
      digitalWrite(RELAY_FAN, LOW);
      digitalWrite(RELAY_PUMP, LOW);
      fanState = true;
      pumpState = true;

      lightOutAuto = false;
      lightLiv = false;
      digitalWrite(LIGHT_OUT, LOW);
      digitalWrite(LIGHT_LIV, LOW);
      neoPixelOff();
      lcd01.clear();
      lcd01.print("LUA! CANH BAO");

      if (!fireDoorOpened) {
        openDoorSmooth();
        fireDoorOpened = true;
      }

      if (!fireAlertSent) {
        StaticJsonDocument<200> doc;
        doc["type"] = "fire";
        doc["level"] = "CRITICAL";
        doc["message"] = "CANH BAO CHAY! Phat hien lua!";
        doc["value"] = flameValue;
        publishJson("home/alert", doc);
        fireAlertSent = true;
      }
      publishAllStates();
    } else if (gasValue > 2000) {
      digitalWrite(RELAY_FAN, LOW);
      digitalWrite(RELAY_PUMP, HIGH);
      fanState = true;
      pumpState = false;
      
      lightOutAuto = false;
      lightLiv = false;
      digitalWrite(LIGHT_OUT, LOW);
      digitalWrite(LIGHT_LIV, LOW);
      neoPixelOff();
      lcd01.clear();
      lcd01.print("GAS! CANH BAO");

      if (!fireDoorOpened) {
        openDoorSmooth();
        fireDoorOpened = true;
      }

      if (!gasAlertSent) {
        StaticJsonDocument<200> doc;
        doc["type"] = "gas";
        doc["level"] = "CRITICAL";
        doc["message"] = "CANH BAO GAS! Nong do vuot nguong!";
        doc["value"] = gasValue;
        publishJson("home/alert", doc);
        gasAlertSent = true;
      }
      publishAllStates();
    }
  } else if (!alarmMuted) {
    if (dangerActive) {
      if (millis() < dangerEndTime) {
        digitalWrite(BUZZER_PIN, HIGH);
        digitalWrite(LED_ALARM, HIGH);
      } else {
        dangerActive = false;
        emergencyMode = false;
        digitalWrite(BUZZER_PIN, LOW);
        digitalWrite(LED_ALARM, LOW);

        if (fireDoorOpened) {
          closeDoorSmooth();
          fireDoorOpened = false;
        }
        fanState = false;
        pumpState = false;
        digitalWrite(RELAY_FAN, HIGH);
        digitalWrite(RELAY_PUMP, HIGH);
        lcd01.setCursor(0, 0);
        lcd01.print("Nhap mat khau:   ");

        fireAlertSent = false;
        gasAlertSent = false;
        publishAllStates();
      }
    }
  }

  // -------- PHẦN 2: NÚT PCF8574 (Original) --------
  if (pcf.read(BTN_DOOR) == LOW) {
    buzzerBeep(1, 100, 0);
    if (fireDoorOpened) {
      closeDoorSmooth();
      fireDoorOpened = false;
      lcd02.clear();
      lcd02.print("Cua: DONG");
    } else {
      openDoorSmooth();
      fireDoorOpened = true;
      lcd02.clear();
      lcd02.print("Cua: MO");
    }
    publishDoorState();
    publishDoorAccessLog("access_granted", "BUTTON", "physical_button");
    failedAttempts = 0;
    delay(300);
  }

  if (pcf.read(BTN_FAN) == LOW) {
    buzzerBeep(1, 100, 0);
    fanState = !fanState;
    digitalWrite(RELAY_FAN, fanState ? LOW : HIGH);
    lcd02.clear();
    lcd02.print(fanState ? "Quat: ON" : "Quat: OFF");
    publishFanState();
    delay(300);
  }

  if (pcf.read(BTN_PUMP) == LOW) {
    buzzerBeep(1, 100, 0);
    pumpState = !pumpState;
    digitalWrite(RELAY_PUMP, pumpState ? LOW : HIGH);
    lcd02.clear();
    lcd02.print(pumpState ? "Bom: ON" : "Bom: OFF");
    publishPumpState();
    delay(300);
  }

  static bool allLightsOn = false;
  if (pcf.read(BTN_LIGHT) == LOW) {
    buzzerBeep(1, 100, 0);
    allLightsOn = !allLightsOn;
    if (allLightsOn) {
      lightOutAuto = true;
      lightLiv = true;
      digitalWrite(LIGHT_LIV, HIGH);
      setBedColor(7);
      lcd02.clear();
      lcd02.print("Tat ca den: ON");
    } else {
      lightOutAuto = false;
      lightLiv = false;
      digitalWrite(LIGHT_LIV, LOW);
      setBedColor(0);
      lcd02.clear();
      lcd02.print("Tat ca den: OFF");
    }
    publishLightState();
    delay(300);
  }

  if (pcf.read(BTN_L_OUT) == LOW) {
    buzzerBeep(1, 100, 0);
    if (lightOutAuto) {
      lightOutAuto = false;
      digitalWrite(LIGHT_OUT, LOW);
      lcd02.clear();
      lcd02.print("Den ngoai: OFF");
    } else {
      lightOutAuto = true;
      lcd02.clear();
      lcd02.print("Den ngoai: AUTO");
    }
    publishLightState();
    delay(300);
  }

  if (pcf.read(BTN_L_LIV) == LOW) {
    buzzerBeep(1, 100, 0);
    lightLiv = !lightLiv;
    digitalWrite(LIGHT_LIV, lightLiv ? HIGH : LOW);
    lcd02.clear();
    lcd02.print(lightLiv ? "Den khach: ON" : "Den khach: OFF");
    publishLightState();
    delay(300);
  }

  if (pcf.read(BTN_L_BED) == LOW) {
    buzzerBeep(1, 100, 0);
    bedColorIndex++;
    if (bedColorIndex > 7) bedColorIndex = 0;
    setBedColor(bedColorIndex);
    lcd02.clear();
    if (bedColorIndex == 0) {
      lcd02.print("Den ngu: OFF");
    } else {
      lcd02.print("Den ngu: Mau ");
      lcd02.print(bedColorIndex);
    }
    publishLightState();
    delay(300);
  }

  if (pcf.read(BTN_FIRE) == LOW) {
    buzzerBeep(1, 100, 0);
    emergencyMode = !emergencyMode;

    if (emergencyMode) {
      digitalWrite(BUZZER_PIN, HIGH);
      digitalWrite(LED_ALARM, HIGH);
      digitalWrite(RELAY_FAN, LOW);
      digitalWrite(RELAY_PUMP, LOW);
      fanState = true;
      pumpState = true;
      if (!fireDoorOpened) {
        openDoorSmooth();
        fireDoorOpened = true;
      }
      lightOutAuto = false;
      digitalWrite(LIGHT_OUT, LOW);
      lightLiv = false;
      digitalWrite(LIGHT_LIV, LOW);
      setBedColor(0);
      lcd02.clear();
      lcd02.print("CANH BAO: ON");
    } else {
      digitalWrite(BUZZER_PIN, LOW);
      digitalWrite(LED_ALARM, LOW);
      digitalWrite(RELAY_FAN, HIGH);
      digitalWrite(RELAY_PUMP, HIGH);
      fanState = false;
      pumpState = false;
      if (fireDoorOpened) {
        closeDoorSmooth();
        fireDoorOpened = false;
      }
      lcd02.clear();
      lcd02.print("CANH BAO: OFF");
      lcd01.clear();
      lcd01.print("Nhap mat khau:");
    }
    publishAllStates();
    delay(300);
  }


  // -------- PHẦN 4: HỆ THỐNG CỬA (Enhanced RFID + Keypad) --------
  
  // ========== RFID Enrollment Mode ==========
  if (enrollmentMode) {
    // Check enrollment timeout
    if (millis() - enrollmentStartTime > ENROLLMENT_TIMEOUT_MS) {
      enrollmentMode = false;
      enrollmentUsername = "";
      lcd01.clear();
      lcd01.print("Het thoi gian!");
      delay(2000);
      lcd01.clear();
      lcd01.print("Nhap mat khau:");
      Serial.println("⏰ Enrollment timeout");
      return;
    }
    
    // Blink LED to indicate enrollment mode
    digitalWrite(LED_ALARM, (millis() / 300) % 2);
    
    // Scan for RFID card
    if (mfrc522.PICC_IsNewCardPresent() && mfrc522.PICC_ReadCardSerial()) {
      // Get UID as string
      String scannedUid = "";
      for (byte i = 0; i < mfrc522.uid.size; i++) {
        scannedUid += String(mfrc522.uid.uidByte[i], HEX);
      }
      scannedUid.toUpperCase();
      
      Serial.printf("📝 Enrollment scan: %s\n", scannedUid.c_str());
      
      lcd01.clear();
      lcd01.print("Dang xu ly...");
      
      // Publish scanned UID to server for processing
      if (mqtt.connected()) {
        StaticJsonDocument<128> doc;
        doc["uid"] = scannedUid;
        doc["username"] = enrollmentUsername;
        doc["timestamp"] = millis();
        
        char buffer[128];
        serializeJson(doc, buffer);
        mqtt.publish(TOPIC_DOOR_ENROLLMENT_SCAN, buffer);
        Serial.println("📤 Enrollment scan sent to server");
      }
      
      buzzerBeep(1, 200, 0);
      mfrc522.PICC_HaltA();
      mfrc522.PCD_StopCrypto1();
    }
    
    // Allow cancel via keypad '*'
    char key = keypad.getKey();
    if (key == '*') {
      enrollmentMode = false;
      enrollmentUsername = "";
      digitalWrite(LED_ALARM, LOW);
      lcd01.clear();
      lcd01.print("Huy dang ky");
      delay(1000);
      lcd01.clear();
      lcd01.print("Nhap mat khau:");
      buzzerBeep(1, 500, 0);
      Serial.println("❌ Enrollment cancelled by user");
    }
    
    return; // Skip normal door handling during enrollment
  }
  
  digitalWrite(LED_ALARM, LOW); // Ensure LED is off when not in enrollment
  
  // Enhanced RFID Reading with Hash Authentication
  if (!rfidValidated) {
    if (mfrc522.PICC_IsNewCardPresent() && mfrc522.PICC_ReadCardSerial()) {
      // Get UID as string
      currentRfidUid = "";
      for (byte i = 0; i < mfrc522.uid.size; i++) {
        currentRfidUid += String(mfrc522.uid.uidByte[i], HEX);
      }
      currentRfidUid.toUpperCase();
      
      Serial.printf("🏷️ RFID scanned: %s\n", currentRfidUid.c_str());
      
      // Try hash-based validation first (MQTT whitelist)
      bool validHash = validateRfidHash(currentRfidUid);
      
      // Then try legacy validation (original SmartHome)
      bool validLegacy = false;
      if (mfrc522.uid.size == 4) {
        validLegacy = true;
        for (byte i = 0; i < 4; i++) {
          if (mfrc522.uid.uidByte[i] != validUID[i]) {
            validLegacy = false;
            break;
          }
        }
      }
      
      if (validHash) {
        // Hash-based RFID valid - prompt for PIN
        rfidValidated = true;
        rfidTimeout = millis();
        Serial.println("✅ RFID valid (hash) - Enter PIN:");
        lcd01.clear();
        lcd01.print("Nhap PIN:");
        buzzerBeep(1, 100, 0);
      } else if (validLegacy) {
        // Legacy RFID valid - direct access
        buzzerBeep(2, 100, 100);
        openAndCloseDoorSmooth();
        publishDoorAccessLog("access_granted", currentRfidUid, "rfid_legacy");
        failedAttempts = 0;
      } else {
        // Invalid RFID
        handleFailedDoorAttempt("invalid_rfid", currentRfidUid);
        lcd01.clear();
        lcd01.print("The sai!");
        delay(2000);
        lcd01.clear();
        lcd01.print("Nhap mat khau:");
      }
      
      mfrc522.PICC_HaltA();
      mfrc522.PCD_StopCrypto1();
    }
  }
  
  // Enhanced PIN Entry for Hash-based RFID
  if (rfidValidated) {
    // Check timeout
    if (millis() - rfidTimeout > RFID_TIMEOUT_MS) {
      Serial.println("⏰ PIN entry timeout");
      handleFailedDoorAttempt("pin_timeout", currentRfidUid);
      lcd01.clear();
      lcd01.print("Nhap mat khau:");
      return;
    }
    
    // Read keypad for PIN entry
    char key = keypad.getKey();
    if (key) {
      buzzerBeep(1, 50, 0);
      
      if (key == '#') {
        if (inputPin.length() == PIN_LENGTH) {
          if (validatePinHash(inputPin)) {
            unlockDoorEnhanced();
          } else {
            handleFailedDoorAttempt("invalid_pin", currentRfidUid);
            lcd01.clear();
            lcd01.print("Nhap mat khau:");
          }
        } else {
          Serial.println("❌ PIN must be 4 digits");
          handleFailedDoorAttempt("invalid_pin_length", currentRfidUid);
          lcd01.clear();
          lcd01.print("Nhap mat khau:");
        }
      } else if (key == '*') {
        inputPin = "";
        lcd01.setCursor(0, 1);
        lcd01.print("                ");
        Serial.println("🔄 PIN cleared");
      } else if (key >= '0' && key <= '9') {
        if (inputPin.length() < PIN_LENGTH) {
          inputPin += key;
          lcd01.setCursor(0, 1);
          for (int i = 0; i < inputPin.length(); i++) lcd01.print("*");
        }
      }
    }
    return; // Skip legacy keypad handling when in PIN entry mode
  }

  // Original Keypad Handling (Legacy)
  char key = keypad.getKey();
  if (key) {
    buzzerBeep(1, 100, 0);

    if (!changePassMode) {
      if (key == '#') {
        // Try hash-based PIN first, then legacy
        bool validHash = validatePinHash(inputPass);
        bool validLegacy = (inputPass == passwordSet);
        
        if (validHash || validLegacy) {
          buzzerBeep(2, 100, 100);
          openAndCloseDoorSmooth();
          publishDoorAccessLog("access_granted", "KEYPAD", validHash ? "pin_hash" : "pin_legacy");
          failedAttempts = 0;
        } else {
          handleFailedDoorAttempt("invalid_pin", "KEYPAD");
          lcd01.clear();
          lcd01.print("Sai mat khau!");
          delay(2000);
          lcd01.clear();
          lcd01.print("Nhap mat khau:");
        }
        inputPass = "";
      } else if (key == '*') {
        inputPass = "";
        lcd01.clear();
        lcd01.print("Nhap mat khau:");
      } else if (key == 'A') {
        changePassMode = true;
        changeStep = 1;
        inputPass = "";
        lcd01.clear();
        lcd01.print("Nhap MK cu:");
      } else {
        inputPass += key;
        lcd01.setCursor(0, 1);
        lcd01.print(inputPass);
      }
    } else {
      // Change password mode (Original)
      if (key == '#') {
        if (changeStep == 1) {
          if (inputPass == passwordSet) {
            lcd01.clear();
            lcd01.print("Nhap MK moi:");
            changeStep = 2;
            inputPass = "";
          } else {
            lcd01.clear();
            lcd01.print("MK cu sai!");
            buzzerBeep(1, 1000, 0);
            delay(2000);
            lcd01.clear();
            lcd01.print("Nhap mat khau:");
            changePassMode = false;
            changeStep = 0;
            inputPass = "";
          }
        } else if (changeStep == 2) {
          passwordSet = inputPass;
          // Also update hash-based PIN
          sha256Hash(inputPass.c_str(), storedPinHash);
          saveCredentials();
          
          lcd01.clear();
          lcd01.print("MK da doi!");
          buzzerBeep(2, 200, 200);
          delay(2000);
          lcd01.clear();
          lcd01.print("Nhap mat khau:");
          changePassMode = false;
          changeStep = 0;
          inputPass = "";
        }
      } else if (key == '*') {
        inputPass = "";
        lcd01.clear();
        if (changeStep == 1) lcd01.print("Nhap MK cu:");
        else if (changeStep == 2) lcd01.print("Nhap MK moi:");
      } else {
        inputPass += key;
        lcd01.setCursor(0, 1);
        lcd01.print(inputPass);
      }
    }
  }


  // -------- PHẦN 5: GIÀN PHƠI TỰ ĐỘNG (Original) --------
  int rainState = digitalRead(RAIN_SENSOR);
  if (rainState == LOW) {
    if (!dryingOut) {
      Serial.println("🌧 Có mưa -> Thu giàn phơi");
      moveServoSmooth(dryServo, 0, 90, 20);
      dryingOut = true;
      lcd02.clear();
      lcd02.print("Mua: Thu Gian");
    }
  } else {
    if (dryingOut) {
      Serial.println("☀️ Trời khô -> Đưa giàn phơi ra");
      moveServoSmooth(dryServo, 90, 0, 20);
      dryingOut = false;
      lcd02.clear();
      lcd02.print("Nang Phoi Do");
    }
  }

  // -------- AUTO ĐÈN NGOÀI (Original) --------
  if (lightOutAuto) {
    int lightState = digitalRead(LDR_SENSOR);
    if (lightState == LOW) {
      digitalWrite(LIGHT_OUT, LOW);
    } else {
      digitalWrite(LIGHT_OUT, HIGH);
    }
  }

  // ---- GỬI DỮ LIỆU CẢM BIẾN QUA MQTT (Original) ----
  if (millis() - lastMqttPublish > MQTT_PUBLISH_INTERVAL) {
    lastMqttPublish = millis();

    int gasVal = analogRead(GAS_SENSOR);
    int flameVal = analogRead(FLAME_SENSOR);
    int lightValue = !digitalRead(LDR_SENSOR);
    int rainValue = !digitalRead(RAIN_SENSOR);

    if (mqtt.connected()) {
      StaticJsonDocument<128> doc;
      
      doc.clear();
      doc["level"] = gasVal;
      doc["threshold"] = 2000;
      publishJson(TOPIC_SENSOR_GAS, doc);

      doc.clear();
      doc["detected"] = (flameVal < 500);
      doc["value"] = flameVal;
      doc["location"] = "main_room";
      publishJson(TOPIC_SENSOR_FIRE, doc);

      doc.clear();
      doc["bright"] = (lightValue == 1);
      publishJson(TOPIC_SENSOR_LIGHT, doc);

      doc.clear();
      doc["raining"] = (rainValue == 1);
      publishJson(TOPIC_SENSOR_RAIN, doc);
    }
  }

  // ---- HEARTBEAT (Original) ----
  if (millis() - lastHeartbeat > HEARTBEAT_INTERVAL) {
    lastHeartbeat = millis();
    if (mqtt.connected()) {
      StaticJsonDocument<64> doc;
      doc["deviceId"] = device_id;
      doc["uptime"] = millis() / 1000;
      publishJson(TOPIC_HEARTBEAT, doc);
    }
  }

  // ---- DOOR STATUS (New) ----
  if (millis() - lastDoorStatus > DOOR_STATUS_INTERVAL) {
    lastDoorStatus = millis();
    publishDoorStatusEnhanced();
  }


  // -------- BLUETOOTH COMMAND HANDLER (Original) --------
  if (SerialBT.available()) {
    String cmd = SerialBT.readStringUntil('\n');
    cmd.trim();
    Serial.print("📢 CMD: ");
    Serial.println(cmd);

    // ========== 1. RGB Picker ==========
    if (cmd.length() == 9 && isDigit(cmd[0])) {
      int r = cmd.substring(0, 3).toInt();
      int g = cmd.substring(3, 6).toInt();
      int b = cmd.substring(6, 9).toInt();

      for (int i = 0; i < NUMPIXELS; i++) {
        pixels.setPixelColor(i, pixels.Color(r, g, b));
      }
      pixels.show();

      SerialBT.println("✅ LED đổi màu!");
      lcd02.clear();
      lcd02.print("Den ngu: RGB");
      publishLightState();
    }

    // ========== 2. Door ==========
    else if (cmd.equalsIgnoreCase("OPEN DOOR")) {
      openDoorSmooth();
      fireDoorOpened = true;
      SerialBT.println("🚪 Door opened");
      lcd02.clear();
      lcd02.print("Cua: MO");
      publishDoorState();
      publishDoorAccessLog("access_granted", "BT", "bluetooth");
    } else if (cmd.equalsIgnoreCase("CLOSE DOOR")) {
      closeDoorSmooth();
      fireDoorOpened = false;
      SerialBT.println("🚪 Door closed");
      lcd02.clear();
      lcd02.print("Cua: DONG");
      publishDoorState();
    }

    // ========== 3. Fan ==========
    else if (cmd.equalsIgnoreCase("FAN ON")) {
      fanState = true;
      digitalWrite(RELAY_FAN, LOW);
      SerialBT.println("🌀 Fan ON");
      lcd02.clear();
      lcd02.print("Quat: ON");
      publishFanState();
    } else if (cmd.equalsIgnoreCase("FAN OFF")) {
      fanState = false;
      digitalWrite(RELAY_FAN, HIGH);
      SerialBT.println("🌀 Fan OFF");
      lcd02.clear();
      lcd02.print("Quat: OFF");
      publishFanState();
    }

    // ========== 4. Pump ==========
    else if (cmd.equalsIgnoreCase("PUMP ON")) {
      pumpState = true;
      digitalWrite(RELAY_PUMP, LOW);
      SerialBT.println("💧 Pump ON");
      lcd02.clear();
      lcd02.print("Bom: ON");
      publishPumpState();
    } else if (cmd.equalsIgnoreCase("PUMP OFF")) {
      pumpState = false;
      digitalWrite(RELAY_PUMP, HIGH);
      SerialBT.println("💧 Pump OFF");
      lcd02.clear();
      lcd02.print("Bom: OFF");
      publishPumpState();
    }

    // ========== 5. Lights ==========
    else if (cmd.equalsIgnoreCase("ALL LIGHTS ON")) {
      lightOutAuto = true;
      lightLiv = true;
      digitalWrite(LIGHT_LIV, HIGH);
      setBedColor(7);
      SerialBT.println("💡 All lights ON");
      lcd02.clear();
      lcd02.print("Tat ca den: ON");
      publishLightState();
    } else if (cmd.equalsIgnoreCase("ALL LIGHTS OFF")) {
      lightOutAuto = false;
      lightLiv = false;
      digitalWrite(LIGHT_OUT, LOW);
      digitalWrite(LIGHT_LIV, LOW);
      setBedColor(0);
      SerialBT.println("💡 All lights OFF");
      lcd02.clear();
      lcd02.print("Tat ca den: OFF");
      publishLightState();
    } else if (cmd.equalsIgnoreCase("OUTSIDE LIGHT ON")) {
      lightOutAuto = true;
      SerialBT.println("💡 Outside light ON");
      lcd02.clear();
      lcd02.print("Den ngoai: ON");
      publishLightState();
    } else if (cmd.equalsIgnoreCase("OUTSIDE LIGHT OFF")) {
      lightOutAuto = false;
      digitalWrite(LIGHT_OUT, LOW);
      SerialBT.println("💡 Outside light OFF");
      lcd02.clear();
      lcd02.print("Den ngoai: OFF");
      publishLightState();
    } else if (cmd.equalsIgnoreCase("LIVING LIGHT ON")) {
      lightLiv = true;
      digitalWrite(LIGHT_LIV, HIGH);
      SerialBT.println("💡 Living room light ON");
      lcd02.clear();
      lcd02.print("Den khach: ON");
      publishLightState();
    } else if (cmd.equalsIgnoreCase("LIVING LIGHT OFF")) {
      lightLiv = false;
      digitalWrite(LIGHT_LIV, LOW);
      SerialBT.println("💡 Living room light OFF");
      lcd02.clear();
      lcd02.print("Den khach: OFF");
      publishLightState();
    }

    // ========== 6. Bedroom NeoPixel ==========
    else if (cmd.equalsIgnoreCase("BEDROOM OFF")) {
      setBedColor(0);
      SerialBT.println("⚫ Bedroom OFF");
      lcd02.clear();
      lcd02.print("Den ngu: OFF");
      publishLightState();
    } else if (cmd.equalsIgnoreCase("BEDROOM RED")) {
      setBedColor(1);
      SerialBT.println("🟥 Bedroom RED");
      lcd02.clear();
      lcd02.print("Den ngu: Do");
      publishLightState();
    } else if (cmd.equalsIgnoreCase("BEDROOM GREEN")) {
      setBedColor(2);
      SerialBT.println("🟩 Bedroom GREEN");
      lcd02.clear();
      lcd02.print("Den ngu: Xanh");
      publishLightState();
    } else if (cmd.equalsIgnoreCase("BEDROOM BLUE")) {
      setBedColor(3);
      SerialBT.println("🟦 Bedroom BLUE");
      lcd02.clear();
      lcd02.print("Den ngu: Xanh Duong");
      publishLightState();
    } else if (cmd.equalsIgnoreCase("BEDROOM WHITE")) {
      setBedColor(7);
      SerialBT.println("⬜ Bedroom WHITE");
      lcd02.clear();
      lcd02.print("Den ngu: Trang");
      publishLightState();
    }

    // ========== 7. Emergency Mode ==========
    else if (cmd.equalsIgnoreCase("ALERT ON")) {
      emergencyMode = true;
      digitalWrite(BUZZER_PIN, HIGH);
      digitalWrite(LED_ALARM, HIGH);
      digitalWrite(RELAY_FAN, LOW);
      digitalWrite(RELAY_PUMP, LOW);
      fanState = true;
      pumpState = true;
      if (!fireDoorOpened) {
        openDoorSmooth();
        fireDoorOpened = true;
      }
      lightOutAuto = false;
      lightLiv = false;
      digitalWrite(LIGHT_OUT, LOW);
      digitalWrite(LIGHT_LIV, LOW);
      setBedColor(0);
      SerialBT.println("🚨 Emergency Mode ON");
      lcd02.clear();
      lcd02.print("CANH BAO: ON");
      publishAllStates();
    } else if (cmd.equalsIgnoreCase("ALERT OFF")) {
      emergencyMode = false;
      digitalWrite(BUZZER_PIN, LOW);
      digitalWrite(LED_ALARM, LOW);
      digitalWrite(RELAY_FAN, HIGH);
      digitalWrite(RELAY_PUMP, HIGH);
      fanState = false;
      pumpState = false;
      if (fireDoorOpened) {
        closeDoorSmooth();
        fireDoorOpened = false;
      }
      SerialBT.println("✅ Emergency Mode OFF");
      lcd02.clear();
      lcd02.print("CANH BAO: OFF");
      lcd01.clear();
      lcd01.print("Nhap mat khau:");
      publishAllStates();
    }

    // ========== 8. Unknown ==========
    else {
      SerialBT.println("❓ Unknown command");
    }
  }
}
