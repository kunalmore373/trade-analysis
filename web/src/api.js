const API_BASE = import.meta.env.VITE_API_URL || "";

export function getToken() {
    return localStorage.getItem("tj_token");
}

export function setToken(token) {
    if (token) localStorage.setItem("tj_token", token);
    else localStorage.removeItem("tj_token");
}

export async function apiFetch(path, options = {}) {
    const token = getToken();
    const headers = {
        ...(options.body && !(options.body instanceof FormData)
            ? { "Content-Type": "application/json" }
            : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
    };

    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
}