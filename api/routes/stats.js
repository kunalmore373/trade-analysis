const express = require("express");
const Trade = require("../models/Trade");
const requireAuth = require("../middleware/auth");
const { computeStats } = require("../services/stats");

const router = express.Router();
router.use(requireAuth);

// GET /api/stats?from=2026-12-01&to=2026-12-31&tradeType=I
router.get("/", async (req, res) => {
    try {
        const filter = { userId: req.userId, verified: true };
        const { from, to, tradeType } = req.query;

        if (tradeType) {
            filter.tradeType = String(tradeType).trim().toUpperCase();
        }
        if (from || to) {
            filter.entryTime = {};
            if (from) filter.entryTime.$gte = new Date(from);
            if (to) filter.entryTime.$lte = new Date(to);
        }

        const trades = await Trade.find(filter).sort({ entryTime: 1 }).lean();
        const stats = computeStats(trades);

        return res.json(stats);
    } catch (err) {
        console.error("GET /api/stats error:", err.message);
        return res.status(500).json({ error: "Failed to compute stats" });
    }
});

module.exports = router;