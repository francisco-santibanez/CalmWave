/**
 * CalmWave – lokal live-bridge (ingen WebSocket, inga npm-paket)
 * ---------------------------------------------------------------
 * Webbläsaren kan inte prata MQTT/TCP (port 1883) direkt. Därför kör vi
 * mosquitto_sub i en terminalprocess och läser dess output härifrån.
 * Sidan hämtar sedan en färdig JSON-snapshot via HTTP:
 *
 *   mosquitto_sub -h test.mosquitto.org -p 1883 -t mdu/calmwave/sensor/elev -v
 *         ↓
 *   node server.js   →   http://127.0.0.1:8787/api/latest
 *         ↓
 *   app.js (samma UI som förut)
 *
 * Starta:  node server.js
 * Öppna:   http://localhost:8787
 */

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");

// ------------------------------------------------------------
// 1) KONFIGURATION (samma topic som index3_template.html och .ino)
// ------------------------------------------------------------
const CONFIG = {
  port: Number(process.env.CW_PORT) || 8787,
  mqttHost: process.env.CW_MQTT_HOST || "test.mosquitto.org",
  mqttPort: process.env.CW_MQTT_PORT || 1883,
  topic: process.env.CW_MQTT_TOPIC || "mdu/calmwave/sensor/elev",
  maxPoints: 20, // samma som myData/index3_template.html
  minBpm: 30,    // filtrera bort brus (t.ex. bpm 1.1 från sensorn)
  maxBpm: 200,
  reconnectMs: 3000
};

const ROOT_DIR = __dirname;
const STARTED_AT = new Date().toISOString();

// ------------------------------------------------------------
// 2) SNAPSHOT (det som webbläsaren hämtar)
// ------------------------------------------------------------
const snapshot = {
  startedAt: STARTED_AT,
  broker: `${CONFIG.mqttHost}:${CONFIG.mqttPort}`,
  bridgeUrl: `http://127.0.0.1:${CONFIG.port}/api/latest`,
  topic: CONFIG.topic,
  transport: "mosquitto_sub (MQTT/TCP 1883)",
  connected: false,
  status: "Startar mosquitto_sub …",
  messageCount: 0,
  lastPayload: null,
  lastReceivedAt: null,
  lastReceivedTime: null,
  lastBpm: null,
  lastAvgBpm: null,
  lastSpo2: null,
  lastIr: null,
  lastRed: null,
  lastFinger: null,
  minBpm: CONFIG.minBpm,
  maxBpm: CONFIG.maxBpm,
  points: [], // [{ seq, bpm, avgBpm, time, ts }] – vårt "myData"
  seq: 0,
  lastError: null
};

// ------------------------------------------------------------
// 3) HJÄLPFUNKTIONER
// ------------------------------------------------------------
function asNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function clockString(date) {
  return date.toLocaleTimeString("sv-SE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function handleLine(line) {
  const text = line.trim();
  if (!text) return;

  // mosquitto_sub -v skriver: "<topic> <payload>"
  const spaceIndex = text.indexOf(" ");
  if (spaceIndex === -1) return;

  const topic = text.slice(0, spaceIndex);
  const payloadText = text.slice(spaceIndex + 1).trim();
  if (topic !== CONFIG.topic || !payloadText) return;

  const receivedAt = new Date();

  // Räknaren ska öka för ALLA meddelanden – även "finger":false.
  snapshot.messageCount += 1;
  snapshot.lastPayload = payloadText;
  snapshot.lastReceivedAt = receivedAt.toISOString();
  snapshot.lastReceivedTime = clockString(receivedAt);
  snapshot.connected = true;
  snapshot.lastError = null;

  let payload = null;
  try {
    payload = JSON.parse(payloadText);
  } catch (_) {
    // Okänt format: behåll råtexten i lastPayload och vänta på nästa meddelande.
  }

  if (payload && typeof payload === "object") {
    snapshot.lastBpm = asNumber(payload.bpm);
    snapshot.lastAvgBpm = asNumber(payload.avgBpm);
    snapshot.lastSpo2 = asNumber(payload.spo2);
    snapshot.lastIr = asNumber(payload.ir);
    snapshot.lastRed = asNumber(payload.red);
    snapshot.lastFinger = typeof payload.finger === "boolean" ? payload.finger : null;

    // Samma fallback som app.js: bpm, annars avgBpm – men bara rimliga värden.
    const inRange = (value) => value !== null && value >= CONFIG.minBpm && value <= CONFIG.maxBpm;
    const usableBpm = inRange(snapshot.lastBpm)
      ? snapshot.lastBpm
      : (inRange(snapshot.lastAvgBpm) ? snapshot.lastAvgBpm : null);

    if (usableBpm !== null) {
      snapshot.seq += 1;
      snapshot.points.push({
        seq: snapshot.seq,
        bpm: usableBpm,
        avgBpm: snapshot.lastAvgBpm,
        time: snapshot.lastReceivedTime,
        ts: snapshot.lastReceivedAt
      });
      if (snapshot.points.length > CONFIG.maxPoints) snapshot.points.shift();
    }
  }

  const cmd = `mosquitto_sub -h ${CONFIG.mqttHost} -p ${CONFIG.mqttPort} -t ${CONFIG.topic} -v`;
  if (snapshot.lastFinger === false) {
    snapshot.status = `Ansluten: ${cmd} · finger saknas, väntar på pulsdata.`;
  } else if (snapshot.lastBpm >= CONFIG.minBpm && snapshot.lastBpm <= CONFIG.maxBpm) {
    snapshot.status = `Ansluten: ${cmd} · senaste BPM ${Math.round(snapshot.lastBpm)} · ${snapshot.lastReceivedTime}`;
  } else {
    snapshot.status = `Ansluten: ${cmd} · väntar på giltigt BPM (${CONFIG.minBpm}–${CONFIG.maxBpm}).`;
  }
}

// ------------------------------------------------------------
// 4) STARTA / OVERVAKA mosquitto_sub
// ------------------------------------------------------------
let subscriber = null;
let reconnectTimer = null;
let shuttingDown = false;

function startSubscriber() {
  if (shuttingDown) return;

  const args = [
    "-h", CONFIG.mqttHost,
    "-p", String(CONFIG.mqttPort),
    "-t", CONFIG.topic,
    "-v"
  ];

  snapshot.status = `Ansluten (startad): mosquitto_sub -h ${CONFIG.mqttHost} -p ${CONFIG.mqttPort} -t ${CONFIG.topic} -v · väntar på första meddelandet …`;
  snapshot.connected = true; // processen lever; första meddelandet bekräftar topicen
  subscriber = spawn("mosquitto_sub", args, { stdio: ["ignore", "pipe", "pipe"] });

  let buffer = "";
  subscriber.stdout.setEncoding("utf8");
  subscriber.stdout.on("data", (chunk) => {
    buffer += chunk;
    const lines = buffer.split("\n");
    buffer = lines.pop();
    lines.forEach(handleLine);
  });

  subscriber.stderr.setEncoding("utf8");
  subscriber.stderr.on("data", (chunk) => {
    const text = String(chunk).trim();
    if (text) {
      snapshot.lastError = text;
      if (!snapshot.connected) snapshot.status = `mosquitto_sub: ${text}`;
    }
  });

  subscriber.on("error", (error) => {
    snapshot.connected = false;
    snapshot.lastError = error.message;
    snapshot.status = `Kunde inte starta mosquitto_sub (${error.message}).`;
  });

  subscriber.on("exit", (code) => {
    if (shuttingDown) return;
    subscriber = null;
    snapshot.connected = false;
    snapshot.status = `mosquitto_sub avslutades (kod ${code}). Försöker igen: mosquitto_sub -h ${CONFIG.mqttHost} -p ${CONFIG.mqttPort} -t ${CONFIG.topic} -v`;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(startSubscriber, CONFIG.reconnectMs);
  });
}

function stopSubscriber() {
  shuttingDown = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  if (subscriber && !subscriber.killed) subscriber.kill("SIGTERM");
}

// ------------------------------------------------------------
// 5) HTTP-SERVER (statiska filer + /api/latest)
// ------------------------------------------------------------
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png"
};

function serveStatic(filePath, res) {
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Filen hittades inte.");
      return;
    }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, `http://localhost:${CONFIG.port}`).pathname);
  } catch (_) {
    res.writeHead(400);
    res.end("Felaktig URL.");
    return;
  }

  // API: hela läget i ett anrop. Ingen WebSocket behövs.
  if (pathname === "/api/latest") {
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*"
    });
    res.end(JSON.stringify(snapshot));
    return;
  }

  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = path.resolve(ROOT_DIR, relative);
  if (!filePath.startsWith(ROOT_DIR + path.sep)) {
    res.writeHead(403);
    res.end("Åtkomst nekad.");
    return;
  }
  serveStatic(filePath, res);
});

server.listen(CONFIG.port, "127.0.0.1", () => {
  console.log("CalmWave live-bridge startad");
  console.log(`  mosquitto_sub: ${CONFIG.mqttHost}:${CONFIG.mqttPort} -t ${CONFIG.topic} -v`);
  console.log(`  Bridge/API:    ${snapshot.bridgeUrl}`);
  console.log(`  Öppna sidan:   http://localhost:${CONFIG.port}`);
  startSubscriber();
});

process.on("SIGINT", () => {
  stopSubscriber();
  server.close(() => process.exit(0));
});
process.on("SIGTERM", () => {
  stopSubscriber();
  server.close(() => process.exit(0));
});
