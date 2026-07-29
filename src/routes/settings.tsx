import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import mqtt, { type MqttClient } from "mqtt";
import { store, type Schedule } from "@/lib/iot-store";
import { ArrowLeft, Plus, Trash2, Clock, KeyRound, Check, AlertCircle } from "lucide-react";

const SCHEDULE_TOPIC = "home/led/schedule";

const MQTT_URL = import.meta.env.VITE_MQTT_URL
const MQTT_USERNAME = import.meta.env.VITE_MQTT_USERNAME
const MQTT_PASSWORD = import.meta.env.VITE_MQTT_PASSWORD
const clientId = "WebClient_" + Math.random().toString(16).substr(2, 8);

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — LED Control" },
      { name: "description", content: "Schedule lights and manage account credentials." },
    ],
  }),
  component: Settings,
});

function Settings() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [newTime, setNewTime] = useState("16:30");
  const [newAction, setNewAction] = useState<"on" | "off">("on");
  const [scheduleErr, setScheduleErr] = useState<string | null>(null);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const clientRef = useRef<MqttClient | null>(null);

  useEffect(() => {
    if (!store.isAuthed()) {
      navigate({ to: "/" });
      return;
    }
    setSchedules(store.getSchedules());
    const c = store.getCreds();
    setUsername(c.username);
    setPassword(c.password);
    setConfirm(c.password);
    setReady(true);

    // Initialize MQTT connection for sending schedules
    const client = mqtt.connect(MQTT_URL, {
      username: MQTT_USERNAME,
      password: MQTT_PASSWORD,
      clientId: clientId,
      clean: true,
      connectTimeout: 4000,
      reconnectPeriod: 1000,
    });
    clientRef.current = client;

    return () => {
      client.end();
    };
  }, [navigate]);

  // Helper function to send individual schedule or updated schedules list over MQTT
 function publishSchedule(timeStr: string, action: "on" | "off") {
  if (!clientRef.current) return;

  const [hour, minute] = timeStr.split(":").map((num) => parseInt(num, 10));

  const payload = {
    action,
    hour,
    minute,
    onHour: action === "on" ? hour : -1,
    onMinute: action === "on" ? minute : -1,
    offHour: action === "off" ? hour : -1,
    offMinute: action === "off" ? minute : -1,
  };

  clientRef.current.publish(SCHEDULE_TOPIC, JSON.stringify(payload));
}

  function addSchedule() {
    setScheduleErr(null);

    if (!newTime) {
      setScheduleErr("Please select a valid time.");
      return;
    }

    // Rule 1: Check for duplicate time schedules
    const existsDuplicateTime = schedules.some((s) => s.time === newTime);
    if (existsDuplicateTime) {
      setScheduleErr(`A schedule for ${formatTime(newTime)} already exists.`);
      return;
    }

    // Combine current list with new entry and sort chronologically by time
    const potentialNext: Schedule = {
      id: crypto.randomUUID(),
      time: newTime,
      action: newAction,
      enabled: true,
    };

    const sortedList = [...schedules, potentialNext].sort((a, b) =>
      a.time.localeCompare(b.time)
    );

    // Rule 2: Prevent consecutive duplicate command actions (e.g., ON after ON without an OFF)
    const index = sortedList.findIndex((s) => s.id === potentialNext.id);
    const previousSchedule = sortedList[index - 1];
    const nextSchedule = sortedList[index + 1];

    if (previousSchedule && previousSchedule.action === newAction) {
      setScheduleErr(
        `Cannot add another "${newAction.toUpperCase()}" schedule at ${formatTime(
          newTime
        )}. The previous schedule at ${formatTime(previousSchedule.time)} is already "${previousSchedule.action.toUpperCase()}".`
      );
      return;
    }

    if (nextSchedule && nextSchedule.action === newAction) {
      setScheduleErr(
        `Cannot add "${newAction.toUpperCase()}" schedule at ${formatTime(
          newTime
        )}. The following schedule at ${formatTime(nextSchedule.time)} is also "${nextSchedule.action.toUpperCase()}".`
      );
      return;
    }

    // Validation passed: update state & store, then publish over MQTT
    setSchedules(sortedList);
    store.setSchedules(sortedList);

    // Publish MQTT message matching your logic
    publishSchedule(newTime, newAction);
  }

  function removeSchedule(id: string) {
    const list = schedules.filter((s) => s.id !== id);
    setSchedules(list);
    store.setSchedules(list);
  }

  function toggleSchedule(id: string) {
    const list = schedules.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s));
    setSchedules(list);
    store.setSchedules(list);
  }

  function saveCreds(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!username.trim()) return setErr("Username cannot be empty");
    if (password.length < 4) return setErr("Password must be at least 4 characters");
    if (password !== confirm) return setErr("Passwords do not match");
    store.setCreds({ username: username.trim(), password });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function formatTime(t: string) {
    const [h, m] = t.split(":").map(Number);
    const period = h >= 12 ? "pm" : "am";
    const hh = h % 12 || 12;
    return `${hh}:${m.toString().padStart(2, "0")}${period}`;
  }

  if (!ready) return <div className="bg-aurora min-h-screen" />;

  return (
    <main className="bg-aurora relative min-h-screen px-4 py-8 overflow-hidden text-black">
      <div className="relative mx-auto max-w-4xl space-y-6">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="glass flex h-10 w-10 items-center justify-center rounded-xl hover:bg-black/5 transition text-black"
              aria-label="Back"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-black">Settings</h1>
              <p className="text-xs text-black/60">Schedules & account</p>
            </div>
          </div>
        </header>

        {/* Schedules */}
        <section className="glass-strong rounded-3xl p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-2">
            <Clock className="h-4 w-4 text-black/70" />
            <h2 className="text-sm font-medium uppercase tracking-widest text-black/70">
              Light on/off schedule
            </h2>
          </div>

          {/* Add new */}
          <div className="glass mb-4 flex flex-wrap items-center gap-3 rounded-2xl p-3">
            <input
              type="time"
              value={newTime}
              onChange={(e) => {
                setNewTime(e.target.value);
                setScheduleErr(null);
              }}
              className="bg-transparent rounded-lg px-3 py-2 text-black outline-none border border-black/10 focus:border-black/40 transition [color-scheme:light]"
            />
            <div className="glass flex rounded-lg p-1">
              {(["on", "off"] as const).map((a) => (
                <button
                  key={a}
                  onClick={() => {
                    setNewAction(a);
                    setScheduleErr(null);
                  }}
                  className={`px-3 py-1.5 text-sm rounded-md transition capitalize ${
                    newAction === a ? "bg-black text-white" : "text-black/70 hover:text-black"
                  }`}
                >
                  Turn {a}
                </button>
              ))}
            </div>
            <button
              onClick={addSchedule}
              className="ml-auto flex items-center gap-2 rounded-lg bg-black text-white px-4 py-2 text-sm font-medium hover:scale-[1.02] transition"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>

          {/* Error Message Display */}
          {scheduleErr && (
            <div className="mb-4 flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{scheduleErr}</span>
            </div>
          )}

          {schedules.length === 0 ? (
            <div className="py-8 text-center text-sm text-black/50">
              No schedules yet. Add one above.
            </div>
          ) : (
            <ul className="divide-y divide-black/10">
              {schedules.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-3">
                  <button
                    onClick={() => toggleSchedule(s.id)}
                    className={`relative h-6 w-11 rounded-full transition ${
                      s.enabled ? "bg-black" : "bg-black/20"
                    }`}
                    aria-label="Toggle schedule"
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full transition-all ${
                        s.enabled ? "left-[22px] bg-white" : "left-0.5 bg-black"
                      }`}
                    />
                  </button>
                  <div className="flex-1">
                    <p className={`text-sm ${s.enabled ? "text-black" : "text-black/40"}`}>
                      Scheduled to turn{" "}
                      <span className="font-medium">{s.action}</span> at{" "}
                      <span className="font-medium">{formatTime(s.time)}</span>
                    </p>
                  </div>
                  <button
                    onClick={() => removeSchedule(s.id)}
                    className="text-black/40 hover:text-black transition p-2"
                    aria-label="Delete schedule"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Credentials */}
        <section className="glass-strong rounded-3xl p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-black/70" />
            <h2 className="text-sm font-medium uppercase tracking-widest text-black/70">
              Password editor
            </h2>
          </div>

          <form onSubmit={saveCreds} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs text-black/60">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="glass w-full rounded-xl px-4 py-3 text-black bg-transparent outline-none focus:glow-ring transition"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-black/60">New password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="glass w-full rounded-xl px-4 py-3 text-black bg-transparent outline-none focus:glow-ring transition"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-black/60">Confirm password</label>
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="glass w-full rounded-xl px-4 py-3 text-black bg-transparent outline-none focus:glow-ring transition"
              />
            </div>

            {err && (
              <p className="sm:col-span-2 text-sm text-black bg-black/5 border border-black/10 rounded-lg px-3 py-2">
                {err}
              </p>
            )}

            <div className="sm:col-span-2 flex items-center gap-3">
              <button
                type="submit"
                className="rounded-xl bg-black text-white font-medium px-5 py-2.5 hover:scale-[1.02] active:scale-[0.99] transition"
              >
                Save changes
              </button>
              {saved && (
                <span className="flex items-center gap-1.5 text-sm text-black/80">
                  <Check className="h-4 w-4" />
                  Saved
                </span>
              )}
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}