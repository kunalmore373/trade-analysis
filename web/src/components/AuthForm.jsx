import { useState } from "react";
import { apiFetch, setToken } from "../api";

export default function AuthForm({ onAuthSuccess }) {
    const [isRegister, setIsRegister] = useState(false);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [consentAccepted, setConsentAccepted] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");

        if (isRegister && !consentAccepted) {
            setError("Please accept the DPDP data consent checkbox to register.");
            return;
        }

        setLoading(true);
        try {
            const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
            const payload = isRegister
                ? { name, email, password, consentAccepted }
                : { email, password };

            const data = await apiFetch(endpoint, {
                method: "POST",
                body: JSON.stringify(payload),
            });

            setToken(data.token);
            onAuthSuccess(data.user);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                <h1 className="text-2xl font-bold text-white mb-1">
                    AI Trading Journal
                </h1>
                <p className="text-sm text-slate-400 mb-6">
                    {isRegister
                        ? "Create your account and set up your trading journal."
                        : "Sign in to view your trades and risk rules."}
                </p>

                {error && (
                    <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/40 text-red-300 text-sm">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    {isRegister && (
                        <div>
                            <label className="block text-sm text-slate-300 mb-1">Name</label>
                            <input
                                type="text"
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Kunal More"
                                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                            />
                        </div>
                    )}

                    <div>
                        <label className="block text-sm text-slate-300 mb-1">Email</label>
                        <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="kunal@example.com"
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                        />
                    </div>

                    <div>
                        <label className="block text-sm text-slate-300 mb-1">Password</label>
                        <input
                            type="password"
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                        />
                    </div>

                    {isRegister && (
                        <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={consentAccepted}
                                onChange={(e) => setConsentAccepted(e.target.checked)}
                                className="mt-0.5 accent-emerald-500"
                            />
                            <span>
                                I consent to storing my trade logs and notes for personal
                                analytics under India&apos;s DPDP Act. I can permanently delete my
                                account and all data anytime.
                            </span>
                        </label>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-semibold text-white transition cursor-pointer"
                    >
                        {loading
                            ? "Please wait..."
                            : isRegister
                                ? "Create Account"
                                : "Sign In"}
                    </button>
                </form>

                <div className="mt-5 text-center text-sm text-slate-400">
                    {isRegister ? "Already have an account?" : "New here?"}{" "}
                    <button
                        type="button"
                        onClick={() => {
                            setIsRegister(!isRegister);
                            setError("");
                        }}
                        className="text-emerald-400 hover:underline font-medium cursor-pointer"
                    >
                        {isRegister ? "Sign In" : "Register"}
                    </button>
                </div>
            </div>
        </div>
    );
}