# Smart Home IoT - RFID & Keypad Feature Walkthrough

## Overview

This document describes the complete RFID and Keypad door access system implemented across ESP32, Backend, and Frontend.

## Architecture

```
┌─────────────┐     MQTT      ┌─────────────┐     REST API    ┌─────────────┐
│   ESP32     │◄────────────►│   Backend   │◄───────────────►│  Frontend   │
│  (Hardware) │               │  (Node.js)  │                 │  (Next.js)  │
└─────────────┘               └─────────────┘                 └─────────────┘
     │                              │                               │
     ├── RFID RC522                 ├── Prisma ORM                  ├── SecuritySettings
     ├── 4x4 Keypad                 ├── Door Service                ├── MyRfidCard
     ├── Servo (Door)               ├── MQTT Service                ├── DoorHistory
     └── NVS Storage                └── Push Notifications          └── Profile Page
```

## Features

### 1. Two-Factor Authentication (RFID + PIN)
- User scans RFID card → System validates hash
- If valid, prompts for 4-digit PIN
- Both must match for door to open
- 30-second timeout for PIN entry

### 2. RFID Card Enrollment (Admin)
1. Admin selects user in Security Settings
2. System enters enrollment mode (ESP32 LED blinks)
3. User scans new RFID card on reader
4. ESP32 sends UID to backend via MQTT
5. Backend creates card record, updates whitelist
6. ESP32 receives confirmation, exits enrollment mode

### 3. Lost Card Reporting (User)
- Users can report their card as lost from Profile page
- Card is immediately revoked (status: REVOKED)
- Whitelist is synced to ESP32 via MQTT
- Push notification sent to all admins
- Alert created in system

### 4. Access Logging
All door events are logged with:
- Event type (access_granted, access_denied, alarm_triggered, etc.)
- Method (rfid_pin, rfid, keypad, web_admin, etc.)
- User reference (if known)
- Timestamp

### 5. Security Alarm
- 5 consecutive failed attempts triggers alarm
- Buzzer + LED activated
- Push notification sent
- Can only be reset via MQTT command or physical button

## MQTT Topics

### Publish (ESP32 → Backend)
| Topic | Description |
|-------|-------------|
| `door/access` | Access attempt logs |
| `door/alarm` | Alarm triggered events |
| `door/status` | Door online status |
| `door/enrollment/scan` | Scanned card during enrollment |

### Subscribe (Backend → ESP32)
| Topic | Description |
|-------|-------------|
| `door/config/pin` | Update PIN hash |
| `door/config/rfid` | Update RFID whitelist |
| `door/command` | Remote unlock/reset alarm |
| `door/enrollment` | Start/cancel enrollment mode |
| `door/enrollment/result` | Enrollment result from server |

## Database Schema

```prisma
model Door {
  id              String    @id @default(uuid())
  name            String    @default("Main Door")
  pinHash         String    // SHA-256 hash
  enrollmentMode  Boolean   @default(false)
  enrollmentUserId Int?
  rfidCards       RfidCard[]
  accessLogs      DoorAccessLog[]
}

model RfidCard {
  id        Int            @id @default(autoincrement())
  doorId    String
  userId    Int            @unique  // 1 user : 1 card
  uid       String         @unique
  uidHash   String         @unique  // SHA-256
  status    RfidCardStatus @default(ACTIVE)
}

model DoorAccessLog {
  id        Int      @id @default(autoincrement())
  doorId    String
  userId    Int?
  event     String
  rfidUid   String?
  method    String?
  timestamp DateTime @default(now())
}
```

## API Endpoints

### Admin Only
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/doors/users-rfid-status` | All users with RFID status |
| POST | `/doors/enrollment/start` | Start enrollment for user |
| POST | `/doors/enrollment/cancel` | Cancel enrollment |
| PATCH | `/doors/pin` | Update door PIN |
| POST | `/doors/rfid/revoke/:userId` | Revoke user's card |

### All Users
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/doors/rfid/my-card` | Get own RFID card status |
| POST | `/doors/rfid/report-lost` | Report own card as lost |
| GET | `/doors/history` | Door access history |

## Frontend Pages

### /settings (Admin)
- RFID card management
- User enrollment
- PIN change
- Security mode toggle

### /profile (All Users)
- User info display
- RFID card status
- Report lost card button
- Logout

### /door-history (All Users)
- Access log with filters
- Event type icons
- User attribution
- Pagination

## Security Features

1. **SHA-256 Hashing**: All PINs and RFID UIDs are hashed
2. **NVS Storage**: Credentials stored in ESP32 flash
3. **Real-time Sync**: Whitelist updates via MQTT
4. **Audit Trail**: All access attempts logged
5. **Push Notifications**: Critical events notify admins
6. **Role-based Access**: Admin-only management features
