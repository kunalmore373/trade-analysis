const express = require("express");
const mongoose = require("mongoose");
const Trade = require("../models/Trade");
const requireAuth = require("../middleware/auth");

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
//use to update any values of the trade schemas 
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ error: "Invalid trade ID" });
        }

        //ONLY GIVEN FIELDS ARE ALLOWED TO UPDATE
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
        //create a empty list where we will store all req fields has to be updated 
        for (const key of allowedFields) {
            if (req.body[key] !== undefined) {
                updates[key] = req.body[key];
            }
        }

        //formatting the stored values of fields need to be updated 
        if (updates.symbol) {
            updates.symbol = String(updates.symbol).trim().toUpperCase().replace(/\s+/g, "");
        }

        //log and update the updated time 
        if (updates.entryTime) updates.entryTime = new Date(updates.entryTime);
        if (updates.followedPlan !== undefined) {
            updates.followedPlan = parseFollowedPlan(updates.followedPlan);
        }

        //update in database
        const trade = await Trade.findOneAndUpdate(
            { _id: req.params.id, userId: req.userId },
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!trade) {
            return res.status(404).json({ error: "Trade not found" });
        }

        return res.json({ trade });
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