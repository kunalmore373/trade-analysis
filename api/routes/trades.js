const express = require("express");
const mongoose = require("mongoose");
const Trade = require("../models/Trade");
const Upload = require("../models/Upload");
const requireAuth = require("../middleware/auth");
const { computeTradeMetrics } = require("../services/charges");

const router = express.Router();

// Protect every /api/trades route
router.use(requireAuth);

function parseFollowedPlan(val) {
    if (typeof val === "boolean") return val;
    if (typeof val === "string") {
        const u = val.trim().toUpperCase();
        if (u === "Y" || u === "TRUE") return true;
        if (u === "N" || u === "FALSE") return false;
    }
    return undefined;
}

function parseTradeDate(val) {
    if (!val) return null;
    if (val instanceof Date) return val;
    const s = String(val).trim();

    // Match OCR format: "DD/MM HH:MM" (e.g. "12/12 09:20")
    const m = s.match(/^(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})$/);
    if (m) {
        const year = new Date().getFullYear();
        const [, day, month, hour, min] = m;
        return new Date(year, Number(month) - 1, Number(day), Number(hour), Number(min));
    }

    const parsed = new Date(s);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

// GET /api/trades?symbol=RELIANCE&tradeType=I&setupCode=BO&from=2026-12-01&to=2026-12-31
// use for filtering the trades based on symbol, tradetype , setupcode , verified and from/to dates
// so in req it will recieve the data on which filter will be applied 
// for eg :- req -> {symbol=RELIANCE&tradeType=I&setupCode=BO&from=2026-12-01&to=2026-12-31}
router.get("/", async (req, res) => {
    try {
        const filter = { userId: req.userId };
        const { symbol, tradeType, setupCode, verified, from, to } = req.query;

        if (symbol) {
            filter.symbol = String(symbol).trim().toUpperCase().replace(/\s+/g, "");
        }
        if (tradeType) {
            filter.tradeType = String(tradeType).trim().toUpperCase();
        }
        if (setupCode) {
            filter.setupCode = String(setupCode).trim().toUpperCase();
        }
        if (verified !== undefined) {
            filter.verified = verified === "true";
        }
        if (from || to) {
            filter.entryTime = {};
            if (from) filter.entryTime.$gte = new Date(from);
            if (to) filter.entryTime.$lte = new Date(to);
        }

        const trades = await Trade.find(filter).sort({ entryTime: -1 });
        return res.json({ count: trades.length, trades });
    } catch (err) {
        console.error("GET /api/trades error:", err.message);
        return res.status(500).json({ error: "Failed to fetch trades" });
    }
});


// POST /api/trades/bulk — save user-verified OCR rows & mark upload VERIFIED
router.post("/bulk", async (req, res) => {
    try {
        const { uploadId, rows } = req.body;

        if (!uploadId || !mongoose.Types.ObjectId.isValid(uploadId)) {
            return res.status(400).json({ error: "Valid uploadId is required" });
        }
        if (!Array.isArray(rows) || rows.length === 0) {
            return res.status(400).json({ error: "At least one trade row is required" });
        }

        const uploadDoc = await Upload.findOne({ _id: uploadId, userId: req.userId });
        if (!uploadDoc) {
            return res.status(404).json({ error: "Upload not found" });
        }

        //convert the date and time to javascript data so mongodb can access it
        const docs = rows.map((r, i) => {
            const entryTime = parseTradeDate(r.entry_time ?? r.entryTime);
            const exitTime = parseTradeDate(r.exit_time ?? r.exitTime);
            if (!entryTime || !exitTime) {
                throw new Error(`Row #${i + 1}: invalid entry or exit time (use DD/MM HH:MM)`);
            }


            // convert Y/N from OCR to boolean 
            const followedPlan = parseFollowedPlan(r.followed_plan ?? r.followedPlan);
            if (followedPlan === undefined) {
                throw new Error(`Row #${i + 1}: followed_plan must be Y or N`);
            }

            const side = String(r.side || "").trim().toUpperCase();
            const tradeType = String(r.trade_type ?? r.tradeType ?? "").trim().toUpperCase();
            const quantity = Number(r.quantity);
            const entryPrice = Number(r.entry_price ?? r.entryPrice);
            const exitPrice = Number(r.exit_price ?? r.exitPrice);
            const stopLoss =
                r.stop_loss !== undefined && r.stop_loss !== null && r.stop_loss !== ""
                    ? Number(r.stop_loss)
                    : undefined;

            const metrics = computeTradeMetrics({
                side,
                tradeType,
                quantity,
                entryPrice,
                exitPrice,
                stopLoss,
            });

            return {
                userId: req.userId,
                uploadId: uploadDoc._id,
                verified: true,
                entryTime,
                exitTime,
                symbol: String(r.symbol || "").trim().toUpperCase().replace(/\s+/g, ""),
                side: String(r.side || "").trim().toUpperCase(),
                tradeType: String(r.trade_type ?? r.tradeType ?? "").trim().toUpperCase(),
                quantity: Number(r.quantity),
                entryPrice: Number(r.entry_price ?? r.entryPrice),
                exitPrice: Number(r.exit_price ?? r.exitPrice),
                stopLoss:
                    r.stop_loss !== undefined && r.stop_loss !== null && r.stop_loss !== ""
                        ? Number(r.stop_loss)
                        : undefined,
                target:
                    r.target !== undefined && r.target !== null && r.target !== ""
                        ? Number(r.target)
                        : undefined,
                setupCode: String(r.setup_code ?? r.setupCode ?? "").trim().toUpperCase(),
                emotionCode: String(r.emotion_code ?? r.emotionCode ?? "").trim().toUpperCase(),
                followedPlan,
                note: r.note ? String(r.note).trim() : "",
                charges: metrics.charges,
                grossPnl: metrics.grossPnl,
                netPnl: metrics.netPnl,
                riskAmount: metrics.riskAmount,
                rMultiple: metrics.rMultiple,
            };
        });

        const saved = await Trade.insertMany(docs, { runValidators: true });

        uploadDoc.status = "VERIFIED";
        uploadDoc.correctedReading = rows;
        await uploadDoc.save();

        return res.status(201).json({
            message: `Saved ${saved.length} verified trade(s)`,
            count: saved.length,
            uploadId: uploadDoc._id,
            trades: saved,
        });
    } catch (err) {
        if (err.name === "ValidationError" || err.message.startsWith("Row #")) {
            return res.status(400).json({ error: err.message });
        }
        console.error("POST /api/trades/bulk error:", err.message);
        return res.status(500).json({ error: "Failed to save verified trades" });
    }
});

// POST /api/trades (Manual Trade Entry)
// use to create or make an entry of trade manually 
router.post("/", async (req, res) => {
    try {
        const {
            entryTime,
            symbol,
            side,
            tradeType,
            quantity,
            entryPrice,
            stopLoss,
            target,
            exitTime,
            exitPrice,
            setupCode,
            emotionCode,
            followedPlan,
            note,
        } = req.body;

        if (!entryTime || !symbol || !side || !tradeType || !quantity || !entryPrice) {
            return res.status(400).json({
                error: "entryTime, symbol, side, tradeType, quantity, and entryPrice are required",
            });
        }

        const metrics = computeTradeMetrics({
            side: String(side).trim().toUpperCase(),
            tradeType: String(tradeType).trim().toUpperCase(),
            quantity: Number(quantity),
            entryPrice: Number(entryPrice),
            exitPrice: Number(exitPrice),
            stopLoss: stopLoss !== undefined && stopLoss !== null && stopLoss !== "" ? Number(stopLoss) : undefined,
        });

        const trade = await Trade.create({
            userId: req.userId,
            entryTime: new Date(entryTime),
            symbol: String(symbol).trim().toUpperCase().replace(/\s+/g, ""),
            side: String(side).trim().toUpperCase(),
            tradeType: String(tradeType).trim().toUpperCase(),
            quantity: Number(quantity),
            entryPrice: Number(entryPrice),
            stopLoss: stopLoss !== undefined && stopLoss !== null ? Number(stopLoss) : undefined,
            target: target !== undefined && target !== null ? Number(target) : undefined,
            exitTime: exitTime ? new Date(exitTime) : undefined,
            exitPrice: exitPrice !== undefined && exitPrice !== null ? Number(exitPrice) : undefined,
            setupCode: setupCode ? String(setupCode).trim().toUpperCase() : undefined,
            emotionCode: emotionCode ? String(emotionCode).trim().toUpperCase() : undefined,
            followedPlan: parseFollowedPlan(followedPlan),
            note: note ? String(note).trim() : "",
            source: "manual",
            verified: true,
            charges: metrics.charges,
            grossPnl: metrics.grossPnl,
            netPnl: metrics.netPnl,
            riskAmount: metrics.riskAmount,
            rMultiple: metrics.rMultiple,
        });

        return res.status(201).json({ trade });
    } catch (err) {
        if (err.name === "ValidationError") {
            return res.status(400).json({ error: err.message });
        }
        console.error("POST /api/trades error:", err.message);
        return res.status(500).json({ error: "Failed to create trade" });
    }
});

// PUT /api/trades/:id
// use to update any values of the trade schema and recompute charges/PnL
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ error: "Invalid trade ID" });
        }

        // ONLY GIVEN FIELDS ARE ALLOWED TO UPDATE
        const allowedFields = [
            "entryTime",
            "symbol",
            "side",
            "tradeType",
            "quantity",
            "entryPrice",
            "stopLoss",
            "target",
            "exitTime",
            "exitPrice",
            "setupCode",
            "emotionCode",
            "followedPlan",
            "note",
            "verified",
        ];

        const updates = {};
        for (const key of allowedFields) {
            if (req.body[key] !== undefined) {
                updates[key] = req.body[key];
            }
        }

        if (updates.symbol) {
            updates.symbol = String(updates.symbol).trim().toUpperCase().replace(/\s+/g, "");
        }
        if (updates.entryTime) updates.entryTime = new Date(updates.entryTime);
        if (updates.exitTime) updates.exitTime = new Date(updates.exitTime);
        if (updates.followedPlan !== undefined) {
            updates.followedPlan = parseFollowedPlan(updates.followedPlan);
        }

        const existing = await Trade.findOne({
            _id: req.params.id,
            userId: req.userId,
        });

        if (!existing) {
            return res.status(404).json({ error: "Trade not found" });
        }

        Object.assign(existing, updates);

        const metrics = computeTradeMetrics({
            side: existing.side,
            tradeType: existing.tradeType,
            quantity: existing.quantity,
            entryPrice: existing.entryPrice,
            exitPrice: existing.exitPrice,
            stopLoss: existing.stopLoss,
        });

        existing.charges = metrics.charges;
        existing.grossPnl = metrics.grossPnl;
        existing.netPnl = metrics.netPnl;
        existing.riskAmount = metrics.riskAmount;
        existing.rMultiple = metrics.rMultiple;

        await existing.save();

        return res.json({ trade: existing });
    } catch (err) {
        if (err.name === "ValidationError") {
            return res.status(400).json({ error: err.message });
        }
        console.error("PUT /api/trades/:id error:", err.message);
        return res.status(500).json({ error: "Failed to update trade" });
    }
});

// DELETE /api/trades/:id
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ error: "Invalid trade ID" });
        }

        const deleted = await Trade.findOneAndDelete({
            _id: req.params.id,
            userId: req.userId,
        });

        if (!deleted) {
            return res.status(404).json({ error: "Trade not found" });
        }

        return res.json({ message: "Trade deleted", id: deleted._id });
    } catch (err) {
        console.error("DELETE /api/trades/:id error:", err.message);
        return res.status(500).json({ error: "Failed to delete trade" });
    }
});

module.exports = router;