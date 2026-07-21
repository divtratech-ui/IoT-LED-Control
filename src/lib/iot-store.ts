// Client-only local store for the IoT demo. All state is persisted in localStorage.
// This is a UI prototype — no real MQTT / backend.

export type LogEntry = {
  id: string;
  ts: number;
  action: "on" | "off";
  source: "manual" | "schedule";
};

export type Schedule = {
  id: string;
  time: string; // HH:MM 24h
  action: "on" | "off";
  enabled: boolean;
};

export type Credentials = { username: string; password: string };

const K = {
  auth: "iot.auth",
  creds: "iot.creds",
  led: "iot.led",
  logs: "iot.logs",
  schedules: "iot.schedules",
};

const DEFAULT_CREDS: Credentials = { username: "admin", password: "12345678" };

function safeGet<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function safeSet(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(value));
}

export const store = {
  getCreds(): Credentials {
    return safeGet<Credentials>(K.creds, DEFAULT_CREDS);
  },
  setCreds(c: Credentials) {
    safeSet(K.creds, c);
  },
  isAuthed(): boolean {
    return safeGet<boolean>(K.auth, false);
  },
  setAuthed(v: boolean) {
    safeSet(K.auth, v);
  },
  getLed(): boolean {
    return safeGet<boolean>(K.led, false);
  },
  setLed(v: boolean) {
    safeSet(K.led, v);
  },
  getLogs(): LogEntry[] {
    return safeGet<LogEntry[]>(K.logs, []);
  },
  addLog(action: "on" | "off", source: "manual" | "schedule" = "manual") {
    const logs = store.getLogs();
    const entry: LogEntry = {
      id: crypto.randomUUID(),
      ts: Date.now(),
      action,
      source,
    };
    const next = [entry, ...logs].slice(0, 100);
    safeSet(K.logs, next);
    return entry;
  },
  clearLogs() {
    safeSet(K.logs, []);
  },
  getSchedules(): Schedule[] {
    return safeGet<Schedule[]>(K.schedules, []);
  },
  setSchedules(s: Schedule[]) {
    safeSet(K.schedules, s);
  },
};
