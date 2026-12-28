import { useEffect, useState } from "react";
import { apiFetch, getToken, setToken } from "./api";
import AuthForm from "./components/AuthForm";
import RulesSettings from "./components/RulesSettings";
import TradeLog from "./components/TradeLog";
import UploadReview from "./components/UploadReview";
import Dashboard from "./components/Dashboard";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState("dashboard");

  useEffect(() => {
    async function loadUser() {
      if (!getToken()) {
        setCheckingAuth(false);
        return;
      }
      try {
        const data = await apiFetch("/api/auth/me");
        setUser(data.user);
      } catch {
        setToken(null);
      } finally {
        setCheckingAuth(false);
      }
    }
    loadUser();
  }, []);

  function handleLogout() {
    setToken(null);
    setUser(null);
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
        Loading...
      </div>
    );
  }

  if (!user) {
    return <AuthForm onAuthSuccess={setUser} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <span className="font-bold text-lg text-white">
              AI Trading Journal
            </span>
            <nav className="flex items-center gap-2 text-sm">
              <button
                onClick={() => setTab("dashboard")}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${tab === "dashboard"
                  ? "bg-emerald-600 text-white font-medium"
                  : "text-slate-300 hover:bg-slate-800"
                  }`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setTab("trades")}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${tab === "trades"
                  ? "bg-emerald-600 text-white font-medium"
                  : "text-slate-300 hover:bg-slate-800"
                  }`}
              >
                Trade Log
              </button>
              <button
                onClick={() => setTab("upload")}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${tab === "upload"
                  ? "bg-emerald-600 text-white font-medium"
                  : "text-slate-300 hover:bg-slate-800"
                  }`}
              >
                Upload Photo
              </button>
              <button
                onClick={() => setTab("rules")}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${tab === "rules"
                  ? "bg-emerald-600 text-white font-medium"
                  : "text-slate-300 hover:bg-slate-800"
                  }`}
              >
                Risk Rules
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-4 text-sm">
            <span className="text-slate-300">Hi, {user.name}</span>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {tab === "dashboard" && <Dashboard />}
        {tab === "trades" && <TradeLog />}
        {tab === "upload" && <UploadReview onSaved={() => setTab("trades")} />}
        {tab === "rules" && (
          <RulesSettings
            user={user}
            onUserUpdated={setUser}
            onAccountDeleted={handleLogout}
          />
        )}
      </main>
    </div>
  );
}