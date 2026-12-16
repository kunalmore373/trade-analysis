import { useState } from "react";
import { apiFetch } from "../api";

export default function RulesSettings({ user, onUserUpdated, onAccountDeleted }) {
    const [capital, setCapital] = useState(user.capital ?? 100000);
    const [maxRiskPct, setMaxRiskPct] = useState(user.rules?.maxRiskPct ?? 2);
    const [maxTradesPerDay, setMaxTradesPerDay] = useState(
        user.rules?.maxTradesPerDay ?? 5
    );
    const [coolingOffMinutes, setCoolingOffMinutes] = useState(
        user.rules?.coolingOffMinutes ?? 15
    );
    const [status, setStatus] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    async function handleSave(e) {
        e.preventDefault();
        setStatus("");
        setError("");
        setSaving(true);
        try {
            const data = await apiFetch("/api/auth/rules", {
                method: "PUT",
                body: JSON.stringify({
                    capital: Number(capital),
                    maxRiskPct: Number(maxRiskPct),
                    maxTradesPerDay: Number(maxTradesPerDay),
                    coolingOffMinutes: Number(coolingOffMinutes),
                }),
            });
            onUserUpdated(data.user);
            setStatus("Risk rules saved.");
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function handleDeleteAccount() {
        const confirmed = window.confirm(
            "This will permanently delete your account, trades, uploads, flags, and reports. Continue?"
        );
        if (!confirmed) return;

        try {
            await apiFetch("/api/account", { method: "DELETE" });
            onAccountDeleted();
        } catch (err) {
            setError(err.message);
        }
    }

    return (
        <div className="space-y-6 max-w-xl">
            <form
                onSubmit={handleSave}
                className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4"
            >
                <h2 className="text-lg font-semibold text-white">
                    Personal Risk Rules
                </h2>

                {status && (
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-sm">
                        {status}
                    </div>
                )}
                {error && (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/40 text-red-300 text-sm">
                        {error}
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm text-slate-300 mb-1">
                            Trading Capital (₹)
                        </label>
                        <input
                            type="number"
                            min={1000}
                            required
                            value={capital}
                            onChange={(e) => setCapital(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                    </div>

                    <div>
                        <label className="block text-sm text-slate-300 mb-1">
                            Max Risk Per Trade (%)
                        </label>
                        <input
                            type="number"
                            step="0.1"
                            min={0.1}
                            max={100}
                            required
                            value={maxRiskPct}
                            onChange={(e) => setMaxRiskPct(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                    </div>

                    <div>
                        <label className="block text-sm text-slate-300 mb-1">
                            Max Trades Per Day
                        </label>
                        <input
                            type="number"
                            min={1}
                            max={50}
                            required
                            value={maxTradesPerDay}
                            onChange={(e) => setMaxTradesPerDay(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                    </div>

                    <div>
                        <label className="block text-sm text-slate-300 mb-1">
                            Cooling-Off After Loss (mins)
                        </label>
                        <input
                            type="number"
                            min={0}
                            max={1440}
                            required
                            value={coolingOffMinutes}
                            onChange={(e) => setCoolingOffMinutes(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-medium text-white cursor-pointer"
                >
                    {saving ? "Saving..." : "Save Rules"}
                </button>
            </form>

            <div className="bg-red-950/20 border border-red-900/50 rounded-xl p-6">
                <h3 className="text-base font-semibold text-red-300 mb-1">
                    Danger Zone (DPDP Right to Erasure)
                </h3>
                <p className="text-sm text-slate-400 mb-4">
                    Permanently erase your account and all trades, notebook uploads,
                    mistake flags, and AI reports.
                </p>
                <button
                    type="button"
                    onClick={handleDeleteAccount}
                    className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-medium cursor-pointer"
                >
                    Delete Account &amp; All Data
                </button>
            </div>
        </div>
    );
}