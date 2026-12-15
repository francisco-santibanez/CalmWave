/*
  CalmWave - MAX30102/30105 -> ESP8266 -> MQTT -> Node-RED
  VERSION 5 - 2026-12-15

  V5: Robustare WiFi/MQTT (IP-uppslag, keepalive 60 s, rc-loggning),
      mindre serial-brus. Pulsdetektorn fran v4 ar oforandrad.

  Ser du inte "CalmWave v5" i serial monitor har du laddat upp fel sketch/fel port.
*/
#include <ESP8266WiFi.h>
#include <PubSubClient.h>
#include <Wire.h>
#include "MAX30105.h"

MAX30105 particleSensor;

// ====== WIFI ======
const char* WIFI_SSID = "MDU_guest";
const char* WIFI_PASS = "Peach202612";

// ====== MQTT ======
const char* MQTT_HOST = "test.mosquitto.org";
const uint16_t MQTT_PORT = 1883;
const char* MQTT_TOPIC = "mdu/calmwave/sensor/elev";
char MQTT_CLIENT_ID[48] = "esp8266-max30102";   // must be char[], not const char*

IPAddress brokerIp(0, 0, 0, 0);
bool brokerIpReady = false;

WiFiClient espClient;
PubSubClient mqtt(espClient);

// ====== SENSOR ======
const long FINGER_THRESHOLD = 10000;

// ====== PULSDETEKTOR (oforandrad fran v4) ======
const byte RATE_SIZE = 4;
long beatIntervals[RATE_SIZE];
byte intervalSpot = 0;
byte intervalCount = 0;

long irBaseline = 0;
bool baselineInit = false;
long acMin = 0, acMax = 0, acMid = 0;
long beatThreshold = 20;
unsigned long acWindowStart = 0;
unsigned long fingerSince = 0;
const unsigned long FINGER_WARMUP_MS = 2000;

unsigned long lastBeatMs = 0;
bool beatArmed = false;
const unsigned long MIN_BEAT_MS = 250;

int currentBpm = 0;
int avgBpm = 0;

// ====== TIMING ======
unsigned long lastPublish = 0;
const unsigned long PUBLISH_MS = 2000;
unsigned long lastWifiRetry = 0;
unsigned long lastWifiFullRetry = 0;
const unsigned long WIFI_FULL_RETRY_MS = 30000;
unsigned long lastMqttRetry = 0;
unsigned long lastDnsRetry = 0;
unsigned long lastStateLog = 0;
unsigned long lastDebug = 0;
const unsigned long WIFI_RETRY_MS = 10000;
const unsigned long MQTT_RETRY_MS = 3000;
bool wifiStarted = false;
bool wifiWasConnected = false;

void resetPulseDetector() {
  baselineInit = false;
  irBaseline = 0;
  acMin = acMax = acMid = 0;
  beatThreshold = 20;
  acWindowStart = 0;
  fingerSince = 0;
  lastBeatMs = 0;
  beatArmed = false;
  currentBpm = 0;
  avgBpm = 0;
  intervalCount = 0;
  intervalSpot = 0;
  for (byte i = 0; i < RATE_SIZE; i++) beatIntervals[i] = 0;
}

// ====== BROKER-IP ======
void resolveBroker() {
  IPAddress ip;
  if (WiFi.hostByName(MQTT_HOST, ip) == 1) {
    brokerIp = ip;
    brokerIpReady = true;
    mqtt.setServer(brokerIp, MQTT_PORT);
    Serial.print("Broker IP: ");
    Serial.println(ip);
  } else {
    // Fallback: latt PubSubClient losta hostnamnet sjalv
    mqtt.setServer(MQTT_HOST, MQTT_PORT);
    Serial.println("DNS lookup failed - using hostname instead");
  }
}

// ====== WIFI ======
void handleWiFi(unsigned long now) {
  wl_status_t st = WiFi.status();

  if (st == WL_CONNECTED && !wifiWasConnected) {
    wifiWasConnected = true;
    Serial.print("WiFi connected. IP: ");
    Serial.println(WiFi.localIP());
  } else if (st != WL_CONNECTED && wifiWasConnected) {
    wifiWasConnected = false;
    Serial.println("WiFi disconnected");
    mqtt.loop();  // marknadsfor connectionLost mot klienten
  }

  if (!wifiStarted) {
    wifiStarted = true;
    Serial.print("Connecting to WiFi: ");
    Serial.println(WIFI_SSID);
    WiFi.persistent(false);      // denna core: persistent() (inte persist())
    WiFi.mode(WIFI_STA);
    WiFi.setAutoReconnect(true);
    WiFi.begin(WIFI_SSID, WIFI_PASS);
    return;
  }

  // Latt auto-reconnect jobba ifred. Bara vid langre stillstand gor vi en full omstart.
  if (st != WL_CONNECTED && now - lastWifiRetry >= WIFI_RETRY_MS) {
    lastWifiRetry = now;
    Serial.print("WiFi status=");
    Serial.print((int)st);
    if (now - lastWifiFullRetry >= WIFI_FULL_RETRY_MS) {
      lastWifiFullRetry = now;
      Serial.println(" - full reconnect");
      WiFi.disconnect();
      delay(100);
      WiFi.begin(WIFI_SSID, WIFI_PASS);
    } else {
      Serial.println(" - waiting for auto-reconnect");
    }
  }
}

// ====== MQTT ======
void handleMQTT(unsigned long now) {
  if (WiFi.status() != WL_CONNECTED) return;   // tyst, men skrivs ut av handleWiFi

  if (mqtt.connected()) {
    mqtt.loop();          // MASTE anropas ofta - annars kopplar brokern ner oss
    lastStateLog = now;
    return;
  }

  if (now - lastMqttRetry < MQTT_RETRY_MS) return;
  lastMqttRetry = now;

  if (!brokerIpReady && now - lastDnsRetry >= 10000) {
    lastDnsRetry = now;
    resolveBroker();
  }

  Serial.print("Connecting to MQTT broker ");
  if (brokerIpReady) Serial.println(brokerIp);
  else Serial.println(MQTT_HOST);

  if (mqtt.connect(MQTT_CLIENT_ID)) {
    Serial.println("MQTT connected");
    lastMqttRetry = now;
    lastStateLog = now;
  } else {
    Serial.print("MQTT failed, rc=");   // -1=timed out, -2=network, -3=protocol, -4=credentials
    Serial.println(mqtt.state());
  }
}

void setup() {
  Serial.begin(115200);
  Serial.println();
  Serial.println("=== CalmWave v5 - MQTT robust ===");
  Serial.println("Initializing MAX3010x sensor (I2C 100 kHz)...");

  bool sensorOk = false;
  for (byte attempt = 1; attempt <= 3 && !sensorOk; attempt++) {
    sensorOk = particleSensor.begin(Wire, I2C_SPEED_STANDARD);
    if (!sensorOk) {
      Serial.print("Sensor not found, retry ");
      Serial.println(attempt);
      delay(500);
    }
  }
  if (!sensorOk) {
    Serial.println("MAX30105 NOT FOUND - check wiring/power. Stopping.");
    while (1) {
      ESP.wdtFeed();
      delay(100);
    }
  }

  particleSensor.setup(0x1F, 8, 2, 100, 411, 4096);

  snprintf(MQTT_CLIENT_ID, sizeof(MQTT_CLIENT_ID), "esp8266-max30102-%06X",
           (unsigned int)ESP.getChipId());
  Serial.print("MQTT client id: ");
  Serial.println(MQTT_CLIENT_ID);

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setKeepAlive(60);        // viktigt: 15 s default ar for kort for WiFi-klienter

  handleWiFi(millis());

  // Vanta kort pa WiFi i setup sa vi far ett tidigt MQTT-forsok
  unsigned long wifiWait = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - wifiWait < 8000) {
    ESP.wdtFeed();
    handleWiFi(millis());
    delay(100);
  }
  handleWiFi(millis());

  if (WiFi.status() == WL_CONNECTED) {
    resolveBroker();
    lastMqttRetry = millis() - MQTT_RETRY_MS;  // tvinga ett forsta forok i samma sekund
    handleMQTT(millis());
  } else {
    Serial.println("WiFi not connected - MQTT retry in loop");
  }

  Serial.println("Setup done. Waiting for finger...");
}

void loop() {
  ESP.wdtFeed();
  unsigned long now = millis();

  handleWiFi(now);
  handleMQTT(now);

  long irValue = particleSensor.getIR();
  if (irValue == 0) return;

  bool finger = irValue > FINGER_THRESHOLD;

  if (!finger) {
    resetPulseDetector();
  } else {
    if (!baselineInit) {
      irBaseline = irValue;
      baselineInit = true;
      acWindowStart = now;
      acMin = acMax = 0;
      fingerSince = now;
    } else {
      long diff = irValue - irBaseline;
      if (diff >= 0) irBaseline += (diff + 16) / 32;
      else           irBaseline -= (-diff + 16) / 32;
    }

    long ac = irValue - irBaseline;

    if (now - acWindowStart >= 1000) {
      long span = acMax - acMin;
      if (span < 0) span = -span;
      acMid = (acMin + acMax) / 2;
      beatThreshold = span / 3;
      if (beatThreshold < 15)   beatThreshold = 15;
      if (beatThreshold > 1500) beatThreshold = 1500;
      acMin = ac;
      acMax = ac;
      acWindowStart = now;
    } else {
      if (ac < acMin) acMin = ac;
      if (ac > acMax) acMax = ac;
    }

    long upper = acMid + beatThreshold;
    long lower = acMid - beatThreshold;

    if (!beatArmed && ac < lower) beatArmed = true;

    if (beatArmed && ac > upper &&
        (now - fingerSince) >= FINGER_WARMUP_MS &&
        (lastBeatMs == 0 || now - lastBeatMs >= MIN_BEAT_MS)) {

      beatArmed = false;
      long delta = now - lastBeatMs;
      lastBeatMs = now;

      if (delta > 0) {
        long bpm = 60000L / delta;
        if (bpm >= 35 && bpm <= 200) {
          currentBpm = (int)bpm;
          beatIntervals[intervalSpot++] = delta;
          intervalSpot %= RATE_SIZE;
          if (intervalCount < RATE_SIZE) intervalCount++;

          long sum = 0;
          for (byte i = 0; i < intervalCount; i++) sum += beatIntervals[i];
          avgBpm = (int)(60000L / (sum / intervalCount));

          Serial.print("BPM: ");
          Serial.println(avgBpm);
        }
      }
    }
  }

  // --- Publicera var 2:e sekund ---
  if (now - lastPublish >= PUBLISH_MS) {
    lastPublish = now;
    long redValue = particleSensor.getRed();   // bara har, minskar I2C-trafik
    int bpmToSend = finger ? (avgBpm > 0 ? avgBpm : currentBpm) : 0;

    if (now - lastDebug >= 10000) {
      lastDebug = now;
      Serial.print("Sensor: IR="); Serial.print(irValue);
      Serial.print(" ACspan="); Serial.print(acMax - acMin);
      Serial.print(" BPM="); Serial.println(bpmToSend);
    }

    char payload[180];
    snprintf(payload, sizeof(payload),
             "{\"bpm\":%d,\"spo2\":0,\"ir\":%ld,\"red\":%ld,\"finger\":%s}",
             bpmToSend, irValue, redValue, finger ? "true" : "false");

    Serial.print("Payload: ");
    Serial.println(payload);

    if (mqtt.connected()) {
      if (mqtt.publish(MQTT_TOPIC, payload)) {
        Serial.print("MQTT published OK -> ");
        Serial.println(MQTT_TOPIC);
      } else {
        Serial.println("MQTT publish failed");
      }
    } else {
      if (now - lastStateLog >= 5000) {
        lastStateLog = now;
        // WiFi.status(): 0=idle 1=no SSID 2=scan 3=CONNECTED 4=fail 5=lost 6=disconnected
        Serial.print("MQTT not connected (WiFi=");
        Serial.print((int)WiFi.status());
        Serial.print(", mqttState=");
        Serial.print(mqtt.state());
        Serial.println(") - payload NOT sent");
      }
    }
  }
}
