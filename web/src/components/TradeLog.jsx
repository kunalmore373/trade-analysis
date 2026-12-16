import { useEffect, useState } from "react";
import { apiFetch } from "../api";

const EMPTY_FORM = {
    entryTime: "",
    exitTime: "",
    symbol: "",
    side: "B",
    tradeType: "I",
    quantity: "",
    entryPrice: "",
    exitPrice: "",
    stopLoss: "",
    target: "",
    setupCode: "BO",
    emotionCode: "CALM",
    followedPlan: "Y",
    note: "",
};

function toLocalInput(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    const offset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export default function TradeLog() {
    const [trades, setTrades] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [form, setForm] = useState(EMPTY_FORM);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);

    // Filters
    const [filters, setFilters] = useState({
        symbol: "",
        tradeType: "",
        setupCode: "",
        from: "",
        to: "",
    });

    async function loadTrades(activeFilters = filters) {
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams();
            if (activeFilters.symbol) params.set("symbol", activeFilters.symbol);
            if (activeFilters.tradeType) params.set("tradeType", activeFilters.tradeType);
            if (activeFilters.setupCode) params.set("setupCode", activeFilters.setupCode);
            if (activeFilters.from) params.set("from", activeFilters.from);
            if (activeFilters.to) params.set("to", activeFilters.to);

            const qs = params.toString();
            const data = await apiFetch(`/api/trades${qs ? `?${qs}` : ""}`);
            setTrades(data.trades || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadTrades();
    }, []);

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setSaving(true);

        const payload = {
            entryTime: new Date(form.entryTime).toISOString(),
            exitTime: new Date(form.exitTime).toISOString(),
            symbol: form.symbol,
            side: form.side,
            tradeType: form.tradeType,
            quantity: Number(form.quantity),
            entryPrice: Number(form.entryPrice),
            exitPrice: Number(form.exitPrice),
            stopLoss: form.stopLoss !== "" ? Number(form.stopLoss) : undefined,
            target: form.target !== "" ? Number(form.target) : undefined,
            setupCode: form.setupCode,
            emotionCode: form.emotionCode,
            followedPlan: form.followedPlan,
            note: form.note,
        };

        try {
            if (editingId) {
                await apiFetch(`/api/trades/${editingId}`, {
                    method: "PUT",
                    body: JSON.stringify(payload),
                });
            } else {
                await apiFetch("/api/trades", {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
            }
            setForm(EMPTY_FORM);
            setEditingId(null);
            await loadTrades();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    function startEdit(t) {
        setEditingId(t._id);
        setForm({
            entryTime: toLocalInput(t.entryTime),
            exitTime: toLocalInput(t.exitTime),
            symbol: t.symbol || "",
            side: t.side || "B",
            tradeType: t.tradeType || "I",
            quantity: t.quantity ?? "",
            entryPrice: t.entryPrice ?? "",
            exitPrice: t.exitPrice ?? "",
            stopLoss: t.stopLoss ?? "",
            target: t.target ?? "",
            setupCode: t.setupCode || "BO",
            emotionCode: t.emotionCode || "CALM",
            followedPlan: t.followedPlan ? "Y" : "N",
            note: t.note || "",
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    async function handleDelete(id) {
        if (!window.confirm("Delete this trade?")) return;
        try {
            await apiFetch(`/api/trades/${id}`, { method: "DELETE" });
            await loadTrades();
        } catch (err) {
            setError(err.message);
        }
    }

    function handleFilterSubmit(e) {
        e.preventDefault();
        loadTrades(filters);
    }

    function clearFilters() {
        const cleared = { symbol: "", tradeType: "", setupCode: "", from: "", to: "" };
        setFilters(cleared);
        loadTrades(cleared);
    }

    return (
        <div className="space-y-8">
            {/* Manual Trade Entry / Edit Form */}
            <form
                onSubmit={handleSubmit}
                className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4"
            >
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-white">
                        {editingId ? "Edit Trade" : "Log Manual Trade"}
                    </h2>
                    {editingId && (
                        <button
                            type="button"
                            onClick={() => {
                                setEditingId(null);
                                setForm(EMPTY_FORM);
                            }}
                            className="text-sm text-slate-400 hover:text-white cursor-pointer"
                        >
                            Cancel Edit
                        </button>
                    )}
                </div>

                {error && (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/40 text-red-300 text-sm">
                        {error}
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                    <div>
                        <label className="block text-slate-400 mb-1">Symbol *</label>
                        <input
                            required
                            placeholder="RELIANCE"
                            value={form.symbol}
                            onChange={(e) => setForm({ ...form, symbol: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white uppercase"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Side *</label>
                        <select
                            value={form.side}
                            onChange={(e) => setForm({ ...form, side: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        >
                            <option value="B">Buy (B)</option>
                            <option value="S">Sell (S)</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Type *</label>
                        <select
                            value={form.tradeType}
                            onChange={(e) => setForm({ ...form, tradeType: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        >
                            <option value="I">Intraday (I)</option>
                            <option value="S">Swing (S)</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Quantity *</label>
                        <input
                            type="number"
                            min={1}
                            required
                            value={form.quantity}
                            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Entry Time *</label>
                        <input
                            type="datetime-local"
                            required
                            value={form.entryTime}
                            onChange={(e) => setForm({ ...form, entryTime: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Entry Price (₹) *</label>
                        <input
                            type="number"
                            step="0.05"
                            required
                            value={form.entryPrice}
                            onChange={(e) => setForm({ ...form, entryPrice: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Exit Time *</label>
                        <input
                            type="datetime-local"
                            required
                            value={form.exitTime}
                            onChange={(e) => setForm({ ...form, exitTime: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Exit Price (₹) *</label>
                        <input
                            type="number"
                            step="0.05"
                            required
                            value={form.exitPrice}
                            onChange={(e) => setForm({ ...form, exitPrice: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Stop Loss (₹)</label>
                        <input
                            type="number"
                            step="0.05"
                            value={form.stopLoss}
                            onChange={(e) => setForm({ ...form, stopLoss: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Target (₹)</label>
                        <input
                            type="number"
                            step="0.05"
                            value={form.target}
                            onChange={(e) => setForm({ ...form, target: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Setup Code *</label>
                        <input
                            required
                            placeholder="BO, PB, VWAP"
                            value={form.setupCode}
                            onChange={(e) => setForm({ ...form, setupCode: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white uppercase"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Emotion Code *</label>
                        <input
                            required
                            placeholder="CALM, FOMO, FEAR"
                            value={form.emotionCode}
                            onChange={(e) => setForm({ ...form, emotionCode: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white uppercase"
                        />
                    </div>

                    <div>
                        <label className="block text-slate-400 mb-1">Followed Plan? *</label>
                        <select
                            value={form.followedPlan}
                            onChange={(e) => setForm({ ...form, followedPlan: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        >
                            <option value="Y">Yes (Y)</option>
                            <option value="N">No (N)</option>
                        </select>
                    </div>

                    <div className="sm:col-span-2 lg:col-span-3">
                        <label className="block text-slate-400 mb-1">Note</label>
                        <input
                            placeholder="Why I entered / what I observed"
                            value={form.note}
                            onChange={(e) => setForm({ ...form, note: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-medium text-white text-sm cursor-pointer"
                >
                    {saving ? "Saving..." : editingId ? "Update Trade" : "Add Trade"}
                </button>
            </form>

            {/* Filters + Trade Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-semibold text-white">
                        Trade Log ({trades.length})
                    </h2>

                    <form
                        onSubmit={handleFilterSubmit}
                        className="flex flex-wrap items-center gap-2 text-sm"
                    >
                        <input
                            placeholder="Symbol"
                            value={filters.symbol}
                            onChange={(e) =>
                                setFilters({ ...filters, symbol: e.target.value })
                            }
                            className="w-28 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white uppercase"
                        />
                        <select
                            value={filters.tradeType}
                            onChange={(e) =>
                                setFilters({ ...filters, tradeType: e.target.value })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        >
                            <option value="">All Types</option>
                            <option value="I">Intraday</option>
                            <option value="S">Swing</option>
                        </select>
                        <input
                            placeholder="Setup"
                            value={filters.setupCode}
                            onChange={(e) =>
                                setFilters({ ...filters, setupCode: e.target.value })
                            }
                            className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white uppercase"
                        />
                        <input
                            type="date"
                            value={filters.from}
                            onChange={(e) => setFilters({ ...filters, from: e.target.value })}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                        <input
                            type="date"
                            value={filters.to}
                            onChange={(e) => setFilters({ ...filters, to: e.target.value })}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white"
                        />
                        <button
                            type="submit"
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                        >
                            Filter
                        </button>
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                        >
                            Clear
                        </button>
                    </form>
                </div>

                {loading ? (
                    <p className="text-sm text-slate-400">Loading trades...</p>
                ) : trades.length === 0 ? (
                    <p className="text-sm text-slate-400">
                        No trades found. Log your first trade above!
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm border-collapse">
                            <thead>
                                <tr className="border-b border-slate-800 text-slate-400">
                                    <th className="py-2 pr-3">Entry</th>
                                    <th className="py-2 pr-3">Symbol</th>
                                    <th className="py-2 pr-3">Side/Type</th>
                                    <th className="py-2 pr-3">Qty</th>
                                    <th className="py-2 pr-3">Entry → Exit</th>
                                    <th className="py-2 pr-3">Setup / Emotion</th>
                                    <th className="py-2 pr-3">Plan</th>
                                    <th className="py-2 pr-3">Note</th>
                                    <th className="py-2 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/70">
                                {trades.map((t) => (
                                    <tr key={t._id} className="hover:bg-slate-800/30">
                                        <td className="py-2.5 pr-3 whitespace-nowrap text-slate-300">
                                            {new Date(t.entryTime).toLocaleString("en-IN", {
                                                day: "2-digit",
                                                month: "short",
                                                hour: "2-digit",
                                                minute: "2-digit",
                                            })}
                                        </td>
                                        <td className="py-2.5 pr-3 font-semibold text-white">
                                            {t.symbol}
                                        </td>
                                        <td className="py-2.5 pr-3">
                                            <span
                                                className={`px-2 py-0.5 rounded text-xs font-medium ${t.side === "B"
                                                        ? "bg-emerald-500/15 text-emerald-300"
                                                        : "bg-rose-500/15 text-rose-300"
                                                    }`}
                                            >
                                                {t.side} · {t.tradeType}
                                            </span>
                                        </td>
                                        <td className="py-2.5 pr-3">{t.quantity}</td>
                                        <td className="py-2.5 pr-3 whitespace-nowrap">
                                            ₹{t.entryPrice} → ₹{t.exitPrice}
                                        </td>
                                        <td className="py-2.5 pr-3 text-slate-300">
                                            {t.setupCode} / {t.emotionCode}
                                        </td>
                                        <td className="py-2.5 pr-3">
                                            <span
                                                className={`px-2 py-0.5 rounded text-xs ${t.followedPlan
                                                        ? "bg-emerald-500/15 text-emerald-300"
                                                        : "bg-amber-500/15 text-amber-300"
                                                    }`}
                                            >
                                                {t.followedPlan ? "Yes" : "No"}
                                            </span>
                                        </td>
                                        <td className="py-2.5 pr-3 text-slate-400 max-w-xs truncate">
                                            {t.note || "—"}
                                        </td>
                                        <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                                            <button
                                                onClick={() => startEdit(t)}
                                                className="text-sky-400 hover:underline cursor-pointer"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                onClick={() => handleDelete(t._id)}
                                                className="text-rose-400 hover:underline cursor-pointer"
                                            >
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}