import { useEffect, useState } from "react";
import { apiFetch } from "../api";

function formatINR(val) {
    const n = Number(val || 0);
    const sign = n < 0 ? "-" : "";
    return `${sign}₹${Math.abs(n).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function EquityCurve({ points }) {
    if (!points || points.length === 0) {
        return (
            <div className="h-44 flex items-center justify-center text-sm text-slate-400">
                No verified trades yet for this filter.
            </div>
        );
    }

    const width = 760;
    const height = 200;
    const padX = 40;
    const padY = 22;

    const vals = [0, ...points.map((p) => Number(p.cumNetPnl || 0))];
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const range = maxVal - minVal || 1;

    const toX = (idx) =>
        points.length === 1
            ? width / 2
            : padX + (idx / (points.length - 1)) * (width - padX * 2);

    const toY = (v) => padY + ((maxVal - v) / range) * (height - padY * 2);
    const zeroY = toY(0);

    const polyline = points
        .map((p, i) => `${toX(i).toFixed(1)},${toY(Number(p.cumNetPnl)).toFixed(1)}`)
        .join(" ");

    const finalNet = Number(points[points.length - 1].cumNetPnl || 0);
    const stroke = finalNet >= 0 ? "#10b981" : "#f43f5e";

    return (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52">
            {/* Zero baseline */}
            <line
                x1={padX}
                y1={zeroY}
                x2={width - padX}
                y2={zeroY}
                stroke="#475569"
                strokeDasharray="4 4"
                strokeWidth="1"
            />
            <text x={4} y={zeroY + 4} fill="#94a3b8" fontSize="11">
                ₹0
            </text>

            {/* Curve */}
            {points.length > 1 && (
                <polyline
                    fill="none"
                    stroke={stroke}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    points={polyline}
                />
            )}

            {/* Points */}
            {points.map((p, i) => {
                const net = Number(p.cumNetPnl || 0);
                return (
                    <g key={p.tradeId || i}>
                        <circle
                            cx={toX(i)}
                            cy={toY(net)}
                            r="4.5"
                            fill={net >= 0 ? "#10b981" : "#f43f5e"}
                            stroke="#0f172a"
                            strokeWidth="1.5"
                        >
                            <title>
                                {p.symbol}: {formatINR(p.netPnl)} (Total: {formatINR(net)})
                            </title>
                        </circle>
                    </g>
                );
            })}
        </svg>
    );
}

function BreakdownTable({ title, rows }) {
    return (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-white mb-3">{title}</h3>
            {!rows || rows.length === 0 ? (
                <p className="text-xs text-slate-400">No data yet.</p>
            ) : (
                <table className="w-full text-xs text-left">
                    <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                            <th className="py-1.5 pr-2">Group</th>
                            <th className="py-1.5 pr-2 text-right">Trades</th>
                            <th className="py-1.5 pr-2 text-right">Win %</th>
                            <th className="py-1.5 pr-2 text-right">Avg R</th>
                            <th className="py-1.5 text-right">Net P&amp;L</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                        {rows.map((r) => (
                            <tr key={r.key}>
                                <td className="py-2 pr-2 font-medium text-slate-200">{r.key}</td>
                                <td className="py-2 pr-2 text-right text-slate-300">{r.trades}</td>
                                <td className="py-2 pr-2 text-right text-slate-300">
                                    {r.winRatePct}%
                                </td>
                                <td className="py-2 pr-2 text-right text-slate-300">
                                    {r.avgR !== null && r.avgR !== undefined ? `${r.avgR}R` : "—"}
                                </td>
                                <td
                                    className={`py-2 text-right font-semibold ${r.netPnl >= 0 ? "text-emerald-400" : "text-rose-400"
                                        }`}
                                >
                                    {formatINR(r.netPnl)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}

export default function Dashboard() {
    const [stats, setStats] = useState(null);
    const [flagsData, setFlagsData] = useState({
        count: 0,
        totalEstimatedCost: 0,
        ruleVersion: "v1.0",
        flags: [],
    });
    const [filters, setFilters] = useState({ from: "", to: "", tradeType: "" });
    const [loading, setLoading] = useState(true);
    const [scanning, setScanning] = useState(false);
    const [error, setError] = useState("");

    async function loadDashboard(activeFilters = filters) {
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams();
            if (activeFilters.from) params.set("from", activeFilters.from);
            if (activeFilters.to) params.set("to", activeFilters.to);
            if (activeFilters.tradeType) params.set("tradeType", activeFilters.tradeType);
            const qs = params.toString();

            const [statsRes, flagsRes] = await Promise.all([
                apiFetch(`/api/stats${qs ? `?${qs}` : ""}`),
                apiFetch("/api/flags"),
            ]);
            setStats(statsRes);
            setFlagsData(flagsRes);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadDashboard();
    }, []);

    async function handleRescanFlags() {
        setScanning(true);
        setError("");
        try {
            const res = await apiFetch("/api/flags/scan", { method: "POST" });
            setFlagsData(res);
        } catch (err) {
            setError(err.message);
        } finally {
            setScanning(false);
        }
    }

    const s = stats?.summary || {};
    const kpis = [
        {
            label: "Net P&L (After Charges)",
            value: formatINR(s.netPnl),
            color: (s.netPnl || 0) >= 0 ? "text-emerald-400" : "text-rose-400",
        },
        {
            label: "Win Rate",
            value: `${s.winRatePct ?? 0}%`,
            sub: `${s.wins ?? 0}W / ${s.losses ?? 0}L`,
            color: "text-white",
        },
        {
            label: "Profit Factor",
            value: s.profitFactor === null ? "∞" : s.profitFactor ?? 0,
            color: "text-white",
        },
        {
            label: "Total Charges",
            value: formatINR(s.totalCharges),
            color: "text-amber-300",
        },
        {
            label: "Avg R-Multiple",
            value: s.avgR !== null && s.avgR !== undefined ? `${s.avgR}R` : "—",
            color: "text-sky-300",
        },
        {
            label: "Max Drawdown",
            value: formatINR(s.maxDrawdown),
            color: "text-rose-300",
        },
    ];

    return (
        <div className="space-y-6">
            {/* Filter Bar */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-semibold text-white">Performance Dashboard</h2>
                    <p className="text-xs text-slate-400">
                        Deterministic stats computed from verified trades ({s.totalTrades ?? 0} total)
                    </p>
                </div>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        loadDashboard(filters);
                    }}
                    className="flex flex-wrap items-center gap-2 text-xs"
                >
                    <select
                        value={filters.tradeType}
                        onChange={(e) => setFilters({ ...filters, tradeType: e.target.value })}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white"
                    >
                        <option value="">All Types</option>
                        <option value="I">Intraday</option>
                        <option value="S">Swing</option>
                    </select>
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
                        Apply
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            const cleared = { from: "", to: "", tradeType: "" };
                            setFilters(cleared);
                            loadDashboard(cleared);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    >
                        Reset
                    </button>
                </form>
            </div>

            {error && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/40 text-red-300 text-sm">
                    {error}
                </div>
            )}

            {loading ? (
                <p className="text-sm text-slate-400">Loading dashboard...</p>
            ) : (
                <>
                    {/* KPI Cards */}
                    <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                        {kpis.map((k) => (
                            <div
                                key={k.label}
                                className="bg-slate-900 border border-slate-800 rounded-xl p-4"
                            >
                                <div className="text-xs text-slate-400 mb-1">{k.label}</div>
                                <div className={`text-lg font-bold ${k.color}`}>{k.value}</div>
                                {k.sub && (
                                    <div className="text-[11px] text-slate-500 mt-0.5">{k.sub}</div>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Equity Curve */}
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="text-sm font-semibold text-white">
                                Cumulative Net P&amp;L Curve
                            </h3>
                            <span className="text-xs text-slate-400">
                                Gross P&amp;L: {formatINR(s.grossPnl)}
                            </span>
                        </div>
                        <EquityCurve points={stats?.equityCurve || []} />
                    </div>

                    {/* Breakdowns Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <BreakdownTable title="By Setup" rows={stats?.breakdowns?.bySetup} />
                        <BreakdownTable title="By Emotion" rows={stats?.breakdowns?.byEmotion} />
                        <BreakdownTable
                            title="By Plan Adherence"
                            rows={stats?.breakdowns?.byFollowedPlan}
                        />
                        <BreakdownTable
                            title="By Trade Type"
                            rows={stats?.breakdowns?.byTradeType}
                        />
                    </div>

                    {/* Mistake Flags Panel */}
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-semibold text-white">
                                    Mistake Flags ({flagsData.count}) &middot;{" "}
                                    <span className="text-slate-400 font-normal">
                                        Rule Engine {flagsData.ruleVersion || "v1.0"}
                                    </span>
                                </h3>
                                <p className="text-xs text-slate-400">
                                    Total estimated cost:{" "}
                                    <span className="text-rose-400 font-semibold">
                                        {formatINR(flagsData.totalEstimatedCost)}
                                    </span>
                                </p>
                            </div>
                            <button
                                type="button"
                                disabled={scanning}
                                onClick={handleRescanFlags}
                                className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                            >
                                {scanning ? "Scanning..." : "Re-scan Mistakes"}
                            </button>
                        </div>

                        {flagsData.flags.length === 0 ? (
                            <p className="text-xs text-emerald-400">
                                No rule violations found! Click Re-scan Mistakes after adding new trades or changing rules.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead>
                                        <tr className="border-b border-slate-800 text-slate-400">
                                            <th className="py-1.5 pr-3">Mistake Type</th>
                                            <th className="py-1.5 pr-3">Rule Version</th>
                                            <th className="py-1.5 text-right">Estimated Cost</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800/60">
                                        {flagsData.flags.map((f) => (
                                            <tr key={f._id}>
                                                <td className="py-2 pr-3 font-medium text-amber-300">
                                                    {f.mistakeType}
                                                </td>
                                                <td className="py-2 pr-3 text-slate-400">
                                                    {f.ruleVersion}
                                                </td>
                                                <td className="py-2 text-right font-semibold text-rose-400">
                                                    {formatINR(f.estimatedCost)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}