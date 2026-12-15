/*
  MAX30102/30105 -> ESP8266 -> WiFi -> MQTT (Mosquitto) -> Node-RED
  Based on SparkFun MAX3010x examples:
    - Heart beat plotting
    - Example5_HeartRate (BPM calculation)
  https://github.com/sparkfun/SparkFun_MAX3010x_Sensor_Library

  What this sketch does:
    - Reads IR/Red values from MAX30102 (SparkFun MAX3010x library)
    - Calculates BPM (beats per minute) from the IR signal
    - Connects NodeMCU ESP8266 to Wi-Fi
    - Publishes a JSON payload to an MQTT topic once per second

  BEFORE UPLOADING: set WIFI_SSID, WIFI_PASS, and MQTT_HOST.

  Libraries needed (Arduino IDE -> Sketch -> Include Library -> Manage Libraries):
    - "PubSubClient" by Nick O'Leary
    - "SparkFun MAX3010x Pulse and Proximity Sensor Library"
    - ESP8266WiFi is included with the ESP8266 board package (no separate install)
*/
#include <ESP8266WiFi.h> // 1) Wi-Fi (built into ESP8266 board package)
#include <PubSubClient.h> // 2) MQTT client (install PubSubClient)
#include <Wire.h>
#include "MAX30105.h"
#include "heartRate.h"

MAX30105 particleSensor;

// ====== 1) WIFI SETTINGS (CHANGE THESE) ======
const char* WIFI_SSID = "MDU_guest";      // must be 2.4 GHz
const char* WIFI_PASS = "Peach202612";

// ====== 2) MQTT / MOSQUITTO SETTINGS (CHANGE THESE) ======
// Option A (public broker, easy for testing): "test.mosquitto.org"
// Option B (local Mac broker): your Mac's LAN IP, e.g. "192.168.1.23" (NOT "localhost")
const char* MQTT_HOST = "test.mosquitto.org";
const uint16_t MQTT_PORT = 1883;
const char* MQTT_TOPIC = "mdu/calmwave/sensor/elev"; // topic you subscribe to
const char* MQTT_CLIENT_ID = "esp8266-max30102-grupp03"; // make unique per device

WiFiClient espClient;
PubSubClient mqtt(espClient);

unsigned long lastPublish = 0;
const unsigned long PUBLISH_MS = 1000; // 3) publish interval (1 second)

// ====== BPM (heart rate) variables ======
const byte RATE_SIZE = 8; // average over last 8 readings (smoother)
byte rates[RATE_SIZE];
byte rateSpot = 0;
byte ratesCount = 0; // how many valid readings we have so far
long lastBeat = 0; // time of last beat (ms)
float beatsPerMinute = 0;
int beatAvg = 0;

// ====== Calibration ======
// Watch Serial Monitor: note IR value with NO finger and WITH finger.
// Set threshold between those two values. Typical: no finger < 5000-20000, finger > 50000+.
const long FINGER_THRESHOLD = 20000; // lower if finger not detected, raise if noisy
unsigned long fingerLastSeen = 0;    // avoid resetting BPM on a single bad reading
const unsigned long FINGER_HOLD_MS = 1500;

void connectWiFi() {
  Serial.print("Connecting to WiFi: ");
  Serial.println(WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();
  Serial.print("WiFi connected. ESP IP: ");
  Serial.println(WiFi.localIP()); // confirms the ESP joined the network
}

void connectMQTT() {
  // Loop until we're connected
  while (!mqtt.connected()) {
    Serial.print("Connecting to MQTT broker ");
    Serial.print(MQTT_HOST);
    Serial.print(" ... ");
    if (mqtt.connect(MQTT_CLIENT_ID)) {
      Serial.println("connected");
    } else {
      Serial.print("failed, rc=");
      Serial.print(mqtt.state());
      // rc = -2 means network connection failed (can't reach broker)
      // rc = -4 means timeout
      Serial.println(" retrying in 2s");
      delay(2000);
    }
  }
}

void setup()
{
  Serial.begin(115200);
  Serial.println();
  Serial.println("Initializing MAX3010x sensor...");

  // Initialize sensor
  if (!particleSensor.begin(Wire, I2C_SPEED_FAST)) // Use default I2C port, 400kHz speed
  {
    Serial.println("MAX30105 was not found. Please check wiring/power.");
    while (1);
  }

  // Setup to sense a nice looking saw tooth on the plotter
  byte ledBrightness = 0x1F; // Options: 0=Off to 255=50mA
  byte sampleAverage = 8;    // Options: 1, 2, 4, 8, 16, 32
  byte ledMode = 3;          // Options: 1 = Red only, 2 = Red + IR, 3 = Red + IR + Green
  int sampleRate = 100;      // Options: 50, 100, 200, 400, 800, 1000, 1600, 3200
  int pulseWidth = 411;      // Options: 69, 118, 215, 411
  int adcRange = 4096;       // Options: 2048, 4096, 8192, 16384

  particleSensor.setup(ledBrightness, sampleAverage, ledMode, sampleRate, pulseWidth, adcRange);

  // Arduino plotter auto-scales annoyingly. To get around this, pre-populate
  // the plotter with 500 of an average reading from the sensor.

  // Take an average of IR readings at power up
  const byte avgAmount = 64;
  long baseValue = 0;
  for (byte x = 0 ; x < avgAmount ; x++)
  {
    baseValue += particleSensor.getIR(); // Read the IR value
  }
  baseValue /= avgAmount;

  // Pre-populate the plotter so that the Y scale is close to IR values
  for (int x = 0 ; x < 500 ; x++)
    Serial.println(baseValue);

  // ====== 1) + 2) Connect to Wi-Fi and MQTT after sensor is ready ======
  connectWiFi();
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  connectMQTT();
}

void loop()
{
  // Keep Wi-Fi/MQTT alive
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }
  if (!mqtt.connected()) {
    connectMQTT();
  }
  mqtt.loop();

  long irValue = particleSensor.getIR();
  long redValue = particleSensor.getRed();

  // ====== BPM calculation (from SparkFun Example5_HeartRate) ======
  if (checkForBeat(irValue) == true) {
    long delta = millis() - lastBeat;
    lastBeat = millis();

    if (delta > 0) {
      beatsPerMinute = 60 / (delta / 1000.0);

      if (beatsPerMinute < 255 && beatsPerMinute > 20) {
        rates[rateSpot++] = (byte)beatsPerMinute;
        rateSpot %= RATE_SIZE;

        beatAvg = 0;
        for (byte x = 0; x < RATE_SIZE; x++) {
          beatAvg += rates[x];
        }
        beatAvg /= RATE_SIZE;
      }
    }
  }

  // Simple finger-detection heuristic (tune this threshold for your setup)
  bool finger = irValue > 50000;
  if (!finger) {
    // No finger: reset BPM so we don't keep sending stale values
    beatsPerMinute = 0;
    beatAvg = 0;
  }

  // Print for Serial Monitor / Plotter
  Serial.print("IR=");
  Serial.print(irValue);
  Serial.print(" BPM=");
  Serial.print(beatsPerMinute);
  Serial.print(" AvgBPM=");
  Serial.print(beatAvg);
  Serial.print(" finger=");
  Serial.println(finger ? "true" : "false");

  // ====== 3) Publish JSON to MQTT topic on an interval ======
  unsigned long now = millis();
  if (now - lastPublish >= PUBLISH_MS) {
    lastPublish = now;

    char payload[160];
    snprintf(payload, sizeof(payload),
             "{\"bpm\":%.1f,\"avgBpm\":%d,\"spo2\":0,\"ir\":%ld,\"red\":%ld,\"finger\":%s}",
             beatsPerMinute, beatAvg, irValue, redValue, finger ? "true" : "false");

    bool ok = mqtt.publish(MQTT_TOPIC, payload);
    if (!ok) {
      Serial.println("MQTT publish failed");
    } else {
      Serial.print("Published to ");
      Serial.print(MQTT_TOPIC);
      Serial.print(": ");
      Serial.println(payload);
    }
  }
}
