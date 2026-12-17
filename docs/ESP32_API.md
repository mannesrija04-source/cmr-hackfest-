# AgriSmart 360 — ESP32 Hardware & REST API Documentation

## 1. Local Wi-Fi Hotspot Operation (No Internet Required)
- **SoftAP SSID:** `AgriSmart360_Greenhouse`
- **SoftAP Password:** `agrismart360`
- **Default Base URL:** `http://192.168.4.1`

Automatic greenhouse control runs directly inside the ESP32 loop every 2 seconds, so crops remain protected even if the farmer's phone disconnects or there is no internet access.

## 2. Hardware Pin Mapping
| Component | ESP32 Pin | Notes |
| --- | --- | --- |
| DHT22 (Temperature & Humidity) | GPIO 4 | 10kΩ pull-up recommended |
| BH1750 (Light Intensity I2C) | SDA: GPIO 21, SCL: GPIO 22 | Address `0x23` |
| Capacitive Soil Moisture Sensor | GPIO 34 (ADC1) | Analog input |
| Exhaust Fan Relay | GPIO 25 | Active HIGH |
| Water Pump Relay | GPIO 26 | Active HIGH + max runtime safety cutoff |
| LED Grow Light Relay | GPIO 27 | Active HIGH |

## 3. REST API Endpoints

### `GET /data`
Returns live sensor readings, relay states, sensor health, and current automation status.

```json
{
  "temperature": 27.4,
  "humidity": 66,
  "light": 17500,
  "soilMoisture": 63,
  "fan": false,
  "pump": false,
  "growLight": false,
  "mode": "auto",
  "activeCrop": "tomato",
  "emergencyStop": false,
  "pumpRuntimeSeconds": 0,
  "autoReason": "reasonFanNormalTemp",
  "sensorsOk": {
    "dht22": true,
    "bh1750": true,
    "soil": true
  }
}
```

### `POST /control`
Sends manual equipment control or emergency stop commands.

**Request:**
```json
{
  "device": "fan",
  "state": true,
  "mode": "manual"
}
```
Supported `device` values: `"fan"`, `"pump"`, `"growLight"`, `"emergencyStop"`.

**Response:** Updated JSON snapshot (same schema as `GET /data`).

### `POST /settings`
Syncs crop climate recipes, automation thresholds, and mode to the ESP32.

**Request:**
```json
{
  "mode": "auto",
  "activeCrop": "tomato",
  "minTemp": 20,
  "maxTemp": 29,
  "minHumidity": 55,
  "maxHumidity": 75,
  "soilTarget": 65,
  "lightTarget": 18000,
  "pumpMaxRuntimeSec": 45,
  "emergencyStop": false
}
```

**Response:** Updated JSON snapshot (same schema as `GET /data`).
