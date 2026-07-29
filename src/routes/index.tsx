import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { store } from "@/lib/iot-store";
import { Lightbulb, LockKeyhole, User } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign in — LED Control" },
      { name: "description", content: "Sign in to control your connected lights." },
    ],
  }),
  component: SignIn,
});

function SignIn() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (store.isAuthed()) navigate({ to: "/dashboard" });
  }, [navigate]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const c = store.getCreds();
    if (username.trim() === c.username && password === c.password) {
      store.setAuthed(true);
      navigate({ to: "/dashboard" });
    } else {
      setError("Invalid username or password");
    }
  }

  if (!mounted) return <div className="bg-aurora min-h-screen" />;

  return (
    <main className="bg-aurora relative flex min-h-screen items-center justify-center px-4 py-12 overflow-hidden">
      {/* floating orbs */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center">
          <div className="glass-strong glow-ring mb-5 flex h-16 w-16 items-center justify-center rounded-2xl">
            <Lightbulb className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-gradient text-3xl font-semibold">IoT LED CONTROL</h1>
          <p className="mt-1 text-sm text-white/60">Sign in to control your lights</p>
        </div>

        <form
          onSubmit={onSubmit}
          className="glass-strong rounded-3xl p-8 space-y-5"
        >
          <div className="space-y-2">
            <label className="text-xs font-medium uppercase tracking-widest text-white/70">
              Username
            </label>
            <div className="glass flex items-center gap-3 rounded-xl px-4 py-3 focus-within:glow-ring transition-all">
              <User className="h-4 w-4 text-white/70" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="flex-1 bg-transparent text-white placeholder:text-white/40 outline-none"
                autoComplete="username"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium uppercase tracking-widest text-white/70">
              Password
            </label>
            <div className="glass flex items-center gap-3 rounded-xl px-4 py-3 focus-within:glow-ring transition-all">
              <LockKeyhole className="h-4 w-4 text-white/70" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="flex-1 bg-transparent text-white placeholder:text-white/40 outline-none"
                autoComplete="current-password"
              />
            </div>
          </div>

          {error && (
            <p className="text-sm text-white bg-white/10 border border-white/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="group relative w-full overflow-hidden rounded-xl bg-white text-black font-medium py-3 transition-all hover:scale-[1.01] active:scale-[0.99]"
          >
            <span className="relative z-10 flex items-center justify-center text-black">Sign in</span>
          </button>
        </form>
      </div>
    </main>
  );
}