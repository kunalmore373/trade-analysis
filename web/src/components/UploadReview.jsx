import { useEffect, useState } from "react";
import { apiFetch } from "../api";

// use to directly compare the extracted ocr data 
const COLUMNS = [
    { key: "entry_time", label: "Entry Time", type: "text" },
    { key: "symbol", label: "Symbol", type: "text" },
    { key: "side", label: "Side (B/S)", type: "text" },
    { key: "trade_type", label: "Type (I/S)", type: "text" },
    { key: "quantity", label: "Qty", type: "number" },
    { key: "entry_price", label: "Entry ₹", type: "number" },
    { key: "stop_loss", label: "SL ₹", type: "number" },
    { key: "target", label: "Target ₹", type: "number" },
    { key: "exit_time", label: "Exit Time", type: "text" },
    { key: "exit_price", label: "Exit ₹", type: "number" },
    { key: "setup_code", label: "Setup", type: "text" },
    { key: "emotion_code", label: "Emotion", type: "text" },
    { key: "followed_plan", label: "Plan (Y/N)", type: "text" },
    { key: "note", label: "Note", type: "text" },
];

export default function UploadReview({ onSaved }) {
    const [file, setFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState("");
    const [uploadId, setUploadId] = useState(null);
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [statusMsg, setStatusMsg] = useState("");

    useEffect(() => {
        if (!file) {
            setPreviewUrl("");
            return;
        }
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    function handleFileChange(e) {
        const selected = e.target.files?.[0];
        if (!selected) return;
        setFile(selected);
        setUploadId(null);
        setRows([]);
        setError("");
        setStatusMsg("");
    }

    // func calling the backend and collecting the OCR data 
    async function handleExtract() {
        if (!file) return;
        setLoading(true);
        setError("");
        setStatusMsg("");

        try {
            const formData = new FormData();
            formData.append("file", file);


            // calls the express endpoint with sharing the image from frontend
            const data = await apiFetch("/api/uploads", {
                method: "POST",
                body: formData,
            });

            // upddate the upload id
            setUploadId(data.uploadId);
            // store the recieved data 
            setRows(data.ocr?.rows || []);
            // display the data 
            setStatusMsg(
                `Extracted ${data.ocr?.rows?.length || 0} trade(s) from ${data.originalName}. Please review highlighted fields before saving.`
            );
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    function updateCell(rowIndex, key, value) {
        setRows((prev) =>
            prev.map((row, idx) =>
                idx === rowIndex ? { ...row, [key]: value } : row
            )
        );
    }

    function removeRow(rowIndex) {
        setRows((prev) => prev.filter((_, idx) => idx !== rowIndex));
    }

    function isFlagged(row, key) {
        const unclear = row.unclear_fields || [];
        const doubtful = row.doubtful_fields || [];
        return unclear.includes(key) || doubtful.includes(key);
    }

    async function handleConfirmSave() {
        if (!uploadId || rows.length === 0) return;
        setSaving(true);
        setError("");
        try {
            await apiFetch("/api/trades/bulk", {
                method: "POST",
                body: JSON.stringify({ uploadId, rows }),
            });
            if (onSaved) onSaved();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="space-y-6">
            {/* Upload Bar */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-lg font-semibold text-white">
                        Upload Notebook Photo
                    </h2>
                    <p className="text-sm text-slate-400">
                        JPEG, PNG, or WebP (max 8 MB). Use dummy pages while on the free tier.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleFileChange}
                        className="text-sm text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-100 hover:file:bg-slate-700 cursor-pointer"
                    />
                    <button
                        type="button"
                        disabled={!file || loading}
                        onClick={handleExtract}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-medium text-white text-sm cursor-pointer"
                    >
                        {loading ? "Extracting..." : "Extract Trades"}
                    </button>
                </div>
            </div>

            {error && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/40 text-red-300 text-sm">
                    {error}
                </div>
            )}

            {statusMsg && (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-sm">
                    {statusMsg}
                </div>
            )}

            {/* Side-by-Side Review Workspace */}
            {(previewUrl || rows.length > 0) && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* Left: Original Photo Preview */}
                    <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2 lg:sticky lg:top-4">
                        <div className="flex items-center justify-between text-xs text-slate-400">
                            <span>Original Notebook Page</span>
                            {uploadId && <span className="font-mono">Upload ready</span>}
                        </div>
                        {previewUrl ? (
                            <img
                                src={previewUrl}
                                alt="Notebook preview"
                                className="w-full rounded-lg border border-slate-800 object-contain max-h-[70vh]"
                            />
                        ) : (
                            <p className="text-sm text-slate-500">No image selected.</p>
                        )}
                    </div>

                    {/* Right: Editable Extracted Rows */}
                    <div className="lg:col-span-7 space-y-4">
                        {rows.length === 0 ? (
                            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 text-sm text-slate-400">
                                Click <strong className="text-white">Extract Trades</strong> to
                                run OpenCV + Gemini Vision on this photo.
                            </div>
                        ) : (
                            <>
                                {rows.map((row, rIdx) => {
                                    const flagCount =
                                        (row.unclear_fields?.length || 0) +
                                        (row.doubtful_fields?.length || 0);

                                    return (
                                        <div
                                            key={rIdx}
                                            className={`bg-slate-900 border rounded-xl p-4 space-y-3 ${flagCount > 0
                                                ? "border-amber-500/60"
                                                : "border-slate-800"
                                                }`}
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-semibold text-white text-sm">
                                                        Row #{rIdx + 1}
                                                    </span>
                                                    {flagCount > 0 && (
                                                        <span className="px-2 py-0.5 rounded text-xs bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                                            Check: {[...(row.unclear_fields || []), ...(row.doubtful_fields || [])].join(", ")}
                                                        </span>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => removeRow(rIdx)}
                                                    className="text-xs text-rose-400 hover:underline cursor-pointer"
                                                >
                                                    Remove
                                                </button>
                                            </div>

                                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                                                {COLUMNS.map((col) => {
                                                    const flagged = isFlagged(row, col.key);
                                                    return (
                                                        <div
                                                            key={col.key}
                                                            className={
                                                                col.key === "note" ? "col-span-2 sm:col-span-3" : ""
                                                            }
                                                        >
                                                            <label
                                                                className={`block mb-1 ${flagged
                                                                    ? "text-amber-300 font-semibold"
                                                                    : "text-slate-400"
                                                                    }`}
                                                            >
                                                                {col.label}
                                                                {flagged ? " ⚠" : ""}
                                                            </label>
                                                            <input
                                                                type={col.type}
                                                                value={row[col.key] ?? ""}
                                                                onChange={(e) =>
                                                                    updateCell(rIdx, col.key, e.target.value)
                                                                }
                                                                className={`w-full px-2.5 py-1.5 rounded-lg bg-slate-800 text-white border focus:outline-none ${flagged
                                                                    ? "border-amber-500 ring-1 ring-amber-500/40"
                                                                    : "border-slate-700 focus:border-emerald-500"
                                                                    }`}
                                                            />
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })}

                                <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-3 text-sm">

                                    <button
                                        type="button"
                                        disabled={saving || !uploadId || rows.length === 0}
                                        onClick={handleConfirmSave}
                                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium cursor-pointer whitespace-nowrap"
                                    >
                                        {saving ? "Saving..." : `Confirm & Save ${rows.length} Trade(s)`}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}