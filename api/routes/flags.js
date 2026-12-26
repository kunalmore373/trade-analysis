const express = require("express");
const User = require("../models/User");
const Trade = require("../models/Trade");
const Flag = require("../models/Flag");
const requireAuth = require("../middleware/auth");
const { detectMistakes, RULE_VERSION } = require("../services/mistakes");

const router = express.Router();
router.use(requireAuth);

// GET /api/flags — list stored mistake flags for current user
// use when user require to get all violation(flags) made by user 
router.get("/", async (req, res) => {
    try {
        const flags = await Flag.find({ userId: req.userId })
            .sort({ createdAt: -1 })
            .lean();

        const totalEstimatedCost =
            Math.round(
                flags.reduce((sum, f) => sum + Number(f.estimatedCost || 0), 0) * 100
            ) / 100;

        return res.json({
            count: flags.length,
            totalEstimatedCost,
            ruleVersion: RULE_VERSION,
            flags,
        });
    } catch (err) {
        console.error("GET /api/flags error:", err.message);
        return res.status(500).json({ error: "Failed to fetch flags" });
    }
});

// POST /api/flags/scan — recompute all flags from verified trades and persist
router.post("/scan", async (req, res) => {
    try {
        const user = await User.findById(req.userId).lean();
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }

        const trades = await Trade.find({ userId: req.userId, verified: true })
            .sort({ entryTime: 1 })
            .lean();

        const detected = detectMistakes(trades, user);

        // Replace old flags for this user so scans are idempotent
        await Flag.deleteMany({ userId: req.userId });

        const saved =
            detected.length > 0
                ? await Flag.insertMany(
                    detected.map((f) => ({
                        userId: req.userId,
                        tradeId: f.tradeId,
                        ruleCode: f.ruleCode,
                        ruleVersion: f.ruleVersion,
                        severity: f.severity,
                        estimatedCost: f.estimatedCost,
                        message: f.message,
                    }))
                )
                : [];

        const totalEstimatedCost =
            Math.round(
                saved.reduce((sum, f) => sum + Number(f.estimatedCost || 0), 0) * 100
            ) / 100;

        return res.json({
            scannedTrades: trades.length,
            count: saved.length,
            totalEstimatedCost,
            ruleVersion: RULE_VERSION,
            flags: saved,
        });
    } catch (err) {
        console.error("POST /api/flags/scan error:", err.message);
        return res.status(500).json({ error: "Failed to scan mistakes" });
    }
});

module.exports = router;