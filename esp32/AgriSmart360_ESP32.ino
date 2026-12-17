/*
 * AgriSmart 360 — ESP32 Smart Greenhouse Firmware
 * Sensors: DHT22 (GPIO 4), BH1750 (I2C SDA 21 / SCL 22), Capacitive Soil Moisture (GPIO 34)
 * Outputs: Exhaust Fan Relay (GPIO 25), Water Pump Relay (GPIO 26), LED Grow Light Relay (GPIO 27)
 * Endpoints: GET /data, POST /control, POST /settings (Local SoftAP: http://192.168.4.1)
 */

#include <WiFi.h>
#include <WebServer.h>
#include <Wire.h>
#include <BH1750.h>
#include <DHT.h>
#include <ArduinoJson.h>

#define DHTPIN 4
#define DHTTYPE DHT22
#define SOIL_PIN 34

#define RELAY_FAN 25
#define RELAY_PUMP 26
#define RELAY_LIGHT 27

const char* AP_SSID = "AgriSmart360_Greenhouse";
const char* AP_PASS = "agrismart360";

DHT dht(DHTPIN, DHTTYPE);
BH1750 lightMeter;
WebServer server(80);

// Calibration for capacitive soil sensor (adjust to your probe)
const int SOIL_DRY_ADC = 3100;
const int SOIL_WET_ADC = 1400;

bool fanState = false;
bool pumpState = false;
bool lightState = false;
bool emergencyStop = false;
String controlMode = "auto";
String activeCrop = "tomato";
String autoReason = "";

float minTemp = 20.0;
float maxTemp = 29.0;
float minHumidity = 55.0;
float maxHumidity = 75.0;
int soilTarget = 65;
int lightTarget = 18000;
unsigned long pumpMaxRuntimeSec = 45;
unsigned long pumpStartMillis = 0;

float currentTemp = 26.5;
float currentHumidity = 64.0;
int currentLight = 16000;
int currentSoil = 62;
bool dhtOk = true;
bool bhOk = true;
bool soilOk = true;

void sendCorsHeaders() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
}

void applyRelays() {
  if (emergencyStop) {
    fanState = false;
    pumpState = false;
    lightState = false;
  }
  digitalWrite(RELAY_FAN, fanState ? HIGH : LOW);
  digitalWrite(RELAY_PUMP, pumpState ? HIGH : LOW);
  digitalWrite(RELAY_LIGHT, lightState ? HIGH : LOW);
}

void readSensors() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (isnan(t) || isnan(h)) {
    dhtOk = false;
  } else {
    dhtOk = true;
    currentTemp = t;
    currentHumidity = h;
  }

  float lux = lightMeter.readLightLevel();
  if (lux < 0) {
    bhOk = false;
  } else {
    bhOk = true;
    currentLight = (int)lux;
  }

  int rawSoil = analogRead(SOIL_PIN);
  if (rawSoil <= 50 || rawSoil >= 4090) {
    soilOk = false;
  } else {
    soilOk = true;
    int pct = map(rawSoil, SOIL_DRY_ADC, SOIL_WET_ADC, 0, 100);
    currentSoil = constrain(pct, 0, 100);
  }
}

void runOfflineAutomation() {
  if (emergencyStop) {
    applyRelays();
    return;
  }

  if (pumpState) {
    if ((millis() - pumpStartMillis) / 1000UL >= pumpMaxRuntimeSec) {
      pumpState = false;
      autoReason = "reasonPumpMaxRuntime";
    }
  }

  if (controlMode == "auto") {
    if (dhtOk) {
      if (currentTemp > maxTemp && !fanState) {
        fanState = true;
        autoReason = "reasonFanHighTemp";
      } else if (currentTemp <= (maxTemp - 1.5) && fanState) {
        fanState = false;
        autoReason = "reasonFanNormalTemp";
      }
    }

    if (soilOk) {
      if (currentSoil < (soilTarget - 4) && !pumpState) {
        pumpState = true;
        pumpStartMillis = millis();
        autoReason = "reasonPumpDrySoil";
      } else if (currentSoil >= (soilTarget + 3) && pumpState) {
        pumpState = false;
        autoReason = "reasonPumpSoilOk";
      }
    }

    if (bhOk) {
      if (currentLight < (lightTarget - 2500) && !lightState) {
        lightState = true;
        autoReason = "reasonLightLow";
      } else if (currentLight >= (lightTarget + 1500) && lightState) {
        lightState = false;
        autoReason = "reasonLightEnough";
      }
    }
  }

  applyRelays();
}

String buildDataJson() {
  JsonDocument doc;
  doc["temperature"] = round(currentTemp * 10.0) / 10.0;
  doc["humidity"] = round(currentHumidity);
  doc["light"] = currentLight;
  doc["soilMoisture"] = currentSoil;
  doc["fan"] = fanState;
  doc["pump"] = pumpState;
  doc["growLight"] = lightState;
  doc["mode"] = controlMode;
  doc["activeCrop"] = activeCrop;
  doc["emergencyStop"] = emergencyStop;
  doc["pumpRuntimeSeconds"] = pumpState ? (millis() - pumpStartMillis) / 1000UL : 0;
  doc["autoReason"] = autoReason;

  JsonObject sensors = doc["sensorsOk"].to<JsonObject>();
  sensors["dht22"] = dhtOk;
  sensors["bh1750"] = bhOk;
  sensors["soil"] = soilOk;

  String out;
  serializeJson(doc, out);
  return out;
}

void handleOptions() {
  sendCorsHeaders();
  server.send(204);
}

void handleGetData() {
  sendCorsHeaders();
  server.send(200, "application/json", buildDataJson());
}

void handlePostControl() {
  sendCorsHeaders();
  JsonDocument doc;
  if (deserializeJson(doc, server.arg("plain"))) {
    server.send(400, "application/json", "{\"error\":\"invalid_json\"}");
    return;
  }

  String device = doc["device"] | "";
  bool state = doc["state"] | false;
  if (doc["mode"].is<const char*>()) {
    controlMode = doc["mode"].as<String>();
  }

  if (device == "emergencyStop") {
    emergencyStop = state;
    if (emergencyStop) autoReason = "reasonEmergencyStop";
  } else if (!emergencyStop) {
    if (device == "fan") fanState = state;
    if (device == "pump") {
      pumpState = state;
      if (pumpState) pumpStartMillis = millis();
    }
    if (device == "growLight") lightState = state;
  }

  applyRelays();
  server.send(200, "application/json", buildDataJson());
}

void handlePostSettings() {
  sendCorsHeaders();
  JsonDocument doc;
  if (deserializeJson(doc, server.arg("plain"))) {
    server.send(400, "application/json", "{\"error\":\"invalid_json\"}");
    return;
  }

  controlMode = doc["mode"] | controlMode;
  activeCrop = doc["activeCrop"] | activeCrop;
  minTemp = doc["minTemp"] | minTemp;
  maxTemp = doc["maxTemp"] | maxTemp;
  minHumidity = doc["minHumidity"] | minHumidity;
  maxHumidity = doc["maxHumidity"] | maxHumidity;
  soilTarget = doc["soilTarget"] | soilTarget;
  lightTarget = doc["lightTarget"] | lightTarget;
  pumpMaxRuntimeSec = doc["pumpMaxRuntimeSec"] | pumpMaxRuntimeSec;
  emergencyStop = doc["emergencyStop"] | emergencyStop;

  applyRelays();
  server.send(200, "application/json", buildDataJson());
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_FAN, OUTPUT);
  pinMode(RELAY_PUMP, OUTPUT);
  pinMode(RELAY_LIGHT, OUTPUT);
  applyRelays();

  dht.begin();
  Wire.begin(21, 22);
  bhOk = lightMeter.begin();

  WiFi.mode(WIFI_AP);
  WiFi.softAP(AP_SSID, AP_PASS);
  Serial.print("AgriSmart 360 SoftAP IP: ");
  Serial.println(WiFi.softAPIP());

  server.on("/data", HTTP_OPTIONS, handleOptions);
  server.on("/data", HTTP_GET, handleGetData);
  server.on("/control", HTTP_OPTIONS, handleOptions);
  server.on("/control", HTTP_POST, handlePostControl);
  server.on("/settings", HTTP_OPTIONS, handleOptions);
  server.on("/settings", HTTP_POST, handlePostSettings);
  server.begin();
}

unsigned long lastSample = 0;

void loop() {
  server.handleClient();
  if (millis() - lastSample >= 2000) {
    lastSample = millis();
    readSensors();
    runOfflineAutomation();
  }
}
