const express = require("express");
const User = require("../models/User");
const Trade = require("../models/Trade");
const Upload = require("../models/Upload");
const Flag = require("../models/Flag");
const Report = require("../models/Report");
const requireAuth = require("../middleware/auth");

const router = express.Router();

// DELETE /api/account — Cascading delete across all 5 collections
// use to delete the user account and its data 
router.delete("/", requireAuth, async (req, res) => {
    try {
        const userId = req.userId;

        const [tradesRes, uploadsRes, flagsRes, reportsRes] = await Promise.all([
            Trade.deleteMany({ userId }),
            Upload.deleteMany({ userId }),
            Flag.deleteMany({ userId }),
            Report.deleteMany({ userId }),
        ]);

        const userRes = await User.findByIdAndDelete(userId);
        if (!userRes) {
            return res.status(404).json({ error: "User not found" });
        }

        return res.json({
            message: "Account and all associated data deleted",
            deleted: {
                user: 1,
                trades: tradesRes.deletedCount,
                uploads: uploadsRes.deletedCount,
                flags: flagsRes.deletedCount,
                reports: reportsRes.deletedCount,
            },
        });
    } catch (err) {
        console.error("DELETE /api/account error:", err.message);
        return res.status(500).json({ error: "Failed to delete account" });
    }
});

module.exports = router;