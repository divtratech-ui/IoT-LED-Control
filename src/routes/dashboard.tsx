import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import mqtt, { type MqttClient } from "mqtt";
import { store, type LogEntry } from "@/lib/iot-store";
import { Settings, Power, PowerOff, Lightbulb, Wifi, LogOut, Activity } from "lucide-react";

// Topic definitions matching your HTML script
const CONTROL_TOPIC = "home/led/control";
const STATUS_TOPIC = "home/led/status";
const LOG_TOPIC = "home/led/log";

const MQTT_URL = import.meta.env.VITE_MQTT_URL;
const MQTT_USERNAME = import.meta.env.VITE_MQTT_USERNAME;
const MQTT_PASSWORD = import.meta.env.VITE_MQTT_PASSWORD;
const clientId = "WebClient_" + Math.random().toString(16).substr(2, 8);

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — LED Control" },
      { name: "description", content: "Control your smart light and view activity." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [led, setLed] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [connected, setConnected] = useState(false);

  // Store MQTT client reference across renders
  const clientRef = useRef<MqttClient | null>(null);

  // 1. Add state for raw status text
  const [statusText, setStatusText] = useState<string>("Waiting for status…");

  useEffect(() => {
    if (!store.isAuthed()) {
      navigate({ to: "/" });
      return;
    }

    setLed(store.getLed());
    setLogs(store.getLogs());
    setReady(true);

    const client = mqtt.connect(MQTT_URL, {
      username: MQTT_USERNAME,
      password: MQTT_PASSWORD,
      clientId: clientId,
      clean: true,
      connectTimeout: 4000,
      reconnectPeriod: 1000,
    });
    clientRef.current = client;

    client.on("connect", () => {
      setConnected(true);
      client.subscribe(STATUS_TOPIC, (err) => {
        if (err) console.error("Subscription error:", err);
      });
      client.subscribe(LOG_TOPIC);
    });

    client.on("offline", () => setConnected(false));
    client.on("close", () => setConnected(false));

    client.on("message", (topic, message) => {
      const msg = message.toString().trim();

      if (topic === STATUS_TOPIC) {
        const isOn = msg.toUpperCase() === "ON" || msg === "1";
        setLed(isOn);
        store.setLed(isOn);
      }

      if (topic === LOG_TOPIC) {
        const action = msg.toLowerCase().includes("off") ? "off" : "on";

        // Add entry using the exact message string sent by the ESP32
        store.addLog(action, msg);
        setLogs(store.getLogs());
      }
    });

    return () => {
      client.end();
    };
  }, [navigate]);

  // Publish command to MQTT broker
  function sendCommand(cmd: "ON" | "OFF") {
    if (clientRef.current) {
      clientRef.current.publish(CONTROL_TOPIC, cmd);
    }
  }

  function signOut() {
    store.setAuthed(false);
    navigate({ to: "/" });
  }

  if (!ready) return <div className="bg-aurora min-h-screen" />;

  return (
    <main className="bg-aurora relative min-h-screen px-4 py-8 overflow-hidden text-white">
      <div className="relative mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="glass flex h-10 w-10 items-center justify-center rounded-xl">
              <Lightbulb className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-white">LED Control</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={signOut}
              className="glass flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-white hover:bg-white/10 transition"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4 text-white" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
            <Link
              to="/settings"
              className="glass flex h-10 w-10 items-center justify-center rounded-xl hover:bg-white/10 transition text-white"
              aria-label="Settings"
            >
              <Settings className="h-5 w-5 text-white" />
            </Link>
          </div>
        </header>

        {/* LED state + controls */}
        <section className="glass-strong rounded-3xl p-6 sm:p-8">
          <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
            {/* Bulb visual */}
            <div className="flex flex-col items-center gap-3">
              <div
                className={`relative flex h-32 w-32 items-center justify-center rounded-full transition-all duration-500 ${
                  led ? "glow-ring" : ""
                }`}
              >
                <div
                  className={`absolute inset-0 rounded-full blur-2xl transition-opacity duration-500 ${
                    led ? "bg-white/10 opacity-80" : "opacity-0"
                  }`}
                />
                <div
                  className={`glass relative flex h-24 w-24 items-center justify-center rounded-full transition-colors ${
                    led ? "bg-white/10" : ""
                  }`}
                >
                  <Lightbulb
                    className={`h-12 w-12 transition-colors ${
                      led ? "text-white" : "text-white/30"
                    }`}
                    fill={led ? "currentColor" : "none"}
                  />
                </div>
              </div>
              <div className="text-center">
                <p className="text-xs uppercase tracking-widest text-white/50">LED State</p>
                <p className="text-lg font-medium text-white">{led ? "On" : "Off"}</p>
              </div>
            </div>

            {/* Buttons + status */}
            <div className="space-y-4">
              <div className="flex items-center justify-end gap-2 text-xs">
                <span
                  className={`h-2 w-2 rounded-full ${
                    connected ? "bg-[#78ff6e] shadow-[0_0_8px_rgb(41_255_54)]" : "bg-[#78ff6e]/30"
                  }`}
                />
                <Wifi className="h-3.5 w-3.5 text-white/60" />
                <span className="text-white/70">
                  {connected ? "connected to MQTT" : "connecting…"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => sendCommand("ON")}
                  disabled={led || !connected}
                  className="group relative overflow-hidden rounded-2xl bg-white py-5 text-black font-medium transition-all hover:scale-[1.02] active:scale-[0.99] disabled:opacity-50 disabled:hover:scale-100"
                >
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    <Power className="h-4 w-4 text-black" />
                    Turn on
                  </span>
                </button>
                <button
                  onClick={() => sendCommand("OFF")}
                  disabled={!led || !connected}
                  className="glass rounded-2xl py-5 font-medium text-white hover:bg-white/10 transition disabled:opacity-40"
                >
                  <span className="flex items-center justify-center gap-2">
                    <PowerOff className="h-4 w-4 text-white" />
                    Turn off
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Log */}
        <section className="glass-strong rounded-3xl p-6 sm:p-8">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-white/70" />
              <h2 className="text-sm font-medium uppercase tracking-widest text-white/70">
                Activity log
              </h2>
            </div>
            {logs.length > 0 && (
              <button
                onClick={() => {
                  store.clearLogs();
                  setLogs([]);
                }}
                className="text-xs text-white/50 hover:text-white transition"
              >
                Clear
              </button>
            )}
          </div>

          {logs.length === 0 ? (
            <div className="py-12 text-center text-sm text-white/50">
              No activity yet. Toggle the light to see events here.
            </div>
          ) : (
            <ul className="divide-y divide-white/10">
              {logs.map((l) => (
                <li key={l.id} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                        l.action === "on"
                          ? "bg-white/20 text-white"
                          : "bg-white/10 text-white/60"
                      }`}
                    >
                      {l.action === "on" ? (
                        <Power className="h-4 w-4 text-white" />
                      ) : (
                        <PowerOff className="h-4 w-4 text-white/60" />
                      )}
                    </span>
                    <div>
                      <p className="text-sm text-white">
                        Light turned <span className="font-medium">{l.action}</span>
                      </p>
                      <p className="text-xs text-white/50">
                        {new Date(l.ts).toLocaleString()} · {l.source}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}