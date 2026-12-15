# ESP8266 + MAX30102 → MQTT → Node-RED (Team Guide)

This folder contains the code and step-by-step instructions to take readings from a MAX30102 pulse/SpO2 sensor on a NodeMCU ESP8266, publish them as JSON over Wi‑Fi to a Mosquitto MQTT broker on a Mac, and view/store them in Node-RED.

## How it works (end-to-end)

**MAX30102 → NodeMCU ESP8266 → Wi‑Fi router (2.4 GHz) → Mosquitto broker on Mac → Node-RED → database**

1. **Sensor → ESP8266 (I2C):** MAX30102 measures light absorption and sends data to the ESP8266 over `SDA/SCL` (+ 3V3/GND).
2. **ESP8266 → router (Wi‑Fi):** The ESP8266 joins your 2.4 GHz Wi‑Fi network (like a phone/laptop).
3. **ESP8266 → Mosquitto (MQTT publish):** The ESP8266 publishes a JSON message every second to topic `sensor/max30102` on the Mac’s local IP, port `1883`. Mosquitto is the “post office” (broker).
4. **Node-RED (MQTT subscribe):** Node-RED subscribes to `sensor/max30102`, parses the JSON into fields, and can display or write them to a database.

> Important: On the ESP8266, **do not use `localhost`** for the broker. `localhost` on the ESP means the ESP itself. The ESP must use your **Mac’s local LAN IP** (example: `192.168.1.23`).

---

## What you need

### Hardware
- NodeMCU ESP8266 (ESP-12E style board)
- MAX30102 (or MAX30105) pulse oximeter breakout
- Jumper wires + USB cable
- A 2.4 GHz Wi‑Fi network (router/hotspot). ESP8266 does **not** support 5 GHz.

### Software (Mac)
- Arduino IDE (with ESP8266 board support)
- Mosquitto MQTT broker (`brew install mosquitto`)
- Node-RED (optional for now, needed for the Node-RED steps)

### Arduino libraries
- **PubSubClient** (Nick O’Leary) — install via **Sketch → Include Library → Manage Libraries →** search `PubSubClient` → Install. (Already installed if you followed the setup.)
- **ESP8266WiFi** — comes built-in with the ESP8266 board package (no separate install). If you don’t have it, add ESP8266 boards via **Arduino IDE → Settings → Additional Boards Manager URLs**: `http://arduino.esp8266.com/stable/package_esp8266com_index.json`, then **Tools → Board → Boards Manager →** install `esp8266`.
- **SparkFun MAX3010x Sensor Library** — install via Library Manager (search `SparkFun MAX3010x`).

---

## Wiring (MAX30102 → NodeMCU ESP8266)

Confirm your breakout’s pin labels before powering on. Most MAX30102 boards use 3.3V logic.

| MAX30102 pin | NodeMCU pin | Notes |
|---|---|---|
| VIN / 3V3 | 3V3 | Use 3.3V (check your breakout) |
| GND | GND | |
| SDA | D2 (GPIO4) | I2C data |
| SCL | D1 (GPIO5) | I2C clock |

*Verify:* With the original plotting sketch, Serial Plotter/Monitor shows IR readings changing when you place a finger on the sensor.

---

## Step-by-step

### Step 0 — Confirm Mosquitto works locally (you already did this)
Mosquitto is the broker running on your Mac.

```sh
brew install mosquitto          # if not installed
brew services start mosquitto   # start the broker
mosquitto_sub -t "test/topic"   # terminal 1: subscribe
mosquitto_pub -t "test/topic" -m "Hello Mosquitto"  # terminal 2: publish
```
You should see `Hello Mosquitto` appear in terminal 1. This proves the broker works.

### Step 1 — Find your Mac’s local IP
The ESP8266 needs this address to reach Mosquitto.

```sh
ipconfig getifaddr en0
```
(If that’s empty, try `en1`. You can also check System Settings → Wi‑Fi → Details.)

Example result: `192.168.1.23` — this is the value you’ll put in the sketch as `MQTT_HOST`.

### Step 2 — Allow the ESP8266 to reach Mosquitto (important)
Homebrew Mosquitto may listen on localhost only. The ESP8266 is a separate device on your network, so Mosquitto must listen on your LAN interface.

Edit the Mosquitto config:
- Apple Silicon (common): `/opt/homebrew/etc/mosquitto/mosquitto.conf`
- Intel Mac: `/usr/local/etc/mosquitto/mosquitto.conf`

Add these lines (or make sure they exist):

```
listener 1883 0.0.0.0
allow_anonymous true
```

Then restart Mosquitto:

```sh
brew services restart mosquitto
```

Notes:
- `allow_anonymous true` is fine for a local/team lab network. For anything beyond that, set up proper auth.
- If the ESP still can’t connect, check the macOS Firewall (System Settings → Network → Firewall) and allow incoming connections for `mosquitto`.

### Step 3 — Flash the ESP8266 sketch
1. Open the sketch: `esp8266_max30102_mqtt/esp8266_max30102_mqtt.ino` (in this folder).
2. In Arduino IDE, select your board/port:
   - **Tools → Board → ESP8266 Boards → NodeMCU 1.0 (ESP-12E Module)** (name may vary slightly)
   - **Tools → Port →** the USB/serial port for your board
3. Edit these lines near the top of the sketch:
   ```cpp
   const char* WIFI_SSID = "YOUR_WIFI_NAME";      // 2.4 GHz Wi-Fi
   const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
   const char* MQTT_HOST = "192.168.1.XX";        // your Mac's IP from Step 1
   ```
4. Upload.

### Step 4 — Verify the ESP8266 is publishing
1. Open **Serial Monitor** at `115200` baud. You should see:
   - `WiFi connected. ESP IP: ...`
   - `Connecting to MQTT...connected`
   - IR values printing
2. On your Mac, subscribe to the sensor topic:
   ```sh
   mosquitto_sub -h localhost -t "sensor/max30102" -v
   ```
3. You should see messages like:
   ```
   sensor/max30102 {"bpm":0,"spo2":0,"ir":52340,"red":41200,"finger":true}
   ```
   arriving about once per second.

**If this works, the whole ESP8266 → Wi‑Fi → Mosquitto path is working.**

### Step 5 — Node-RED: subscribe and inspect the JSON
1. Open Node-RED (usually `http://localhost:1880`).
2. Drag an **`mqtt in`** node onto the flow.
3. Configure the broker: Server `localhost` (or `127.0.0.1`), Port `1883`.
   - (Node-RED runs on your Mac, so `localhost` is correct here. This is different from the ESP8266.)
4. Set **Topic** to `sensor/max30102`.
5. Set **Output** to **a parsed JSON object**.
6. Wire `mqtt in` → **`debug`** node (set to `msg.payload` or complete msg object).
7. Click **Deploy**.

*Verify:* `mqtt in` shows **connected** (green). The Debug sidebar shows an object with keys like `ir`, `red`, `finger`, `bpm`, `spo2` (not a quoted string).

### Step 6 — Shape the data (optional but useful)
Add a **`function`** node between `mqtt in` and the output to keep only the fields you want and add a timestamp:

```js
msg.payload = {
  bpm: msg.payload.bpm,
  spo2: msg.payload.spo2,
  ir: msg.payload.ir,
  red: msg.payload.red,
  finger: msg.payload.finger,
  ts: new Date().toISOString()
};
return msg;
```

### Step 7 — Save to a database (optional)
- In Node-RED: **Menu → Manage Palette → Install** a database node, e.g. `node-red-node-sqlite` (simple local file DB) or an InfluxDB node (time-series).
- Wire the function node output to the DB node, configure it, Deploy, and confirm rows/points are being written.

---

## Troubleshooting

| Problem | What to check |
|---|---|
| ESP Serial shows Wi‑Fi dots forever | Wrong SSID/password, or Wi‑Fi is 5 GHz (ESP8266 needs 2.4 GHz), or weak signal. |
| Wi‑Fi connects but MQTT `rc=-2` / keeps retrying | `MQTT_HOST` is wrong (must be Mac’s LAN IP, not `localhost`). Mosquitto may only be listening on localhost (see Step 2). macOS Firewall may be blocking mosquitto. Mac and ESP not on same network. |
| `mosquitto_sub` on Mac shows nothing | Confirm topic matches exactly (`sensor/max30102`). Confirm ESP Serial says “MQTT...connected”. Confirm you restarted Mosquitto after config change. |
| Node-RED `mqtt in` shows “disconnected” | Broker address in Node-RED should be `localhost:1883` and Mosquitto must be running (`brew services list`). |
| Node-RED debug shows a string, not an object | Set `mqtt in` Output to “a parsed JSON object”, or add a `json` node. |
| Serial Plotter looks messy | The sketch prints Wi‑Fi/MQTT status text, which confuses the plotter. Use **Serial Monitor** when debugging MQTT; use Plotter only when you want the waveform (comment out status prints). |
| `bpm` and `spo2` are 0 | This sketch publishes raw IR/Red values (based on the SparkFun plotting example). To get real BPM/SpO2, use the SparkFun HR/SpO2 algorithm example and copy the same Wi‑Fi/MQTT/JSON publish block into it, filling in the calculated `bpm`/`spo2`. |
| Sensor not found | Check wiring (SDA=D2, SCL=D1, 3V3, GND), confirm 3.3V power, and confirm the correct sensor library/board. |

---

## Files in this folder

- `README.md` — this guide.
- `esp8266_max30102_mqtt/esp8266_max30102_mqtt.ino` — the Arduino sketch (SparkFun plotting example + Wi‑Fi + MQTT JSON publish).
