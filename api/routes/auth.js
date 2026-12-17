const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const requireAuth = require("../middleware/auth");

const router = express.Router();

function signToken(userId) {
    return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function sanitizeUser(user) {
    return {
        id: user._id,
        name: user.name,
        email: user.email,
        capital: user.capital,
        rules: user.rules,
        consentAcceptedAt: user.consentAcceptedAt,
    };
}

// POST /api/auth/register
router.post("/register", async (req, res) => {
    try {
        const { name, email, password, consentAccepted } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ error: "Name, email, and password are required" });
        }
        if (password.length < 6) {
            return res.status(400).json({ error: "Password must be at least 6 characters" });
        }
        if (!consentAccepted) {
            return res.status(400).json({ error: "DPDP data consent is required to register" });
        }

        const cleanEmail = email.toLowerCase().trim();
        const existing = await User.findOne({ email: cleanEmail });
        if (existing) {
            return res.status(409).json({ error: "Email is already registered" });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const user = await User.create({
            name: name.trim(),
            email: cleanEmail,
            passwordHash,
            consentAcceptedAt: new Date(),
        });

        return res.status(201).json({ token: signToken(user._id), user: sanitizeUser(user) });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ error: "Email is already registered" });
        }
        console.error("Register error:", err.message);
        return res.status(500).json({ error: "Registration failed" });
    }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: "Email and password are required" });
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() });
        if (!user) {
            return res.status(401).json({ error: "Invalid credentials" });
        }

        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) {
            return res.status(401).json({ error: "Invalid credentials" });
        }

        return res.json({ token: signToken(user._id), user: sanitizeUser(user) });
    } catch (err) {
        console.error("Login error:", err.message);
        return res.status(500).json({ error: "Login failed" });
    }
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req, res) => {
    //use to send user detail using user id 
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json({ user: sanitizeUser(user) });
});

// PUT /api/auth/rules
router.put("/rules", requireAuth, async (req, res) => {
    try {
        const { capital, maxTradesPerDay, maxRiskPct, coolingOffMinutes } = req.body;
        const updates = {};
        if (capital !== undefined && Number(capital) > 0) updates.capital = Number(capital);//store capital if it is valid
        if (maxTradesPerDay !== undefined && Number(maxTradesPerDay) >= 1) { //store max trades per day if valid 
            updates["rules.maxTradesPerDay"] = Number(maxTradesPerDay);
        }
        if (maxRiskPct !== undefined && Number(maxRiskPct) > 0) {//store max Risk pct if valid 
            updates["rules.maxRiskPct"] = Number(maxRiskPct);
        }
        if (coolingOffMinutes !== undefined && Number(coolingOffMinutes) >= 0) { //store cooling off min if valid
            updates["rules.coolingOffMinutes"] = Number(coolingOffMinutes);
        }

        const user = await User.findByIdAndUpdate(
            req.userId,
            { $set: updates },
            { returnDocument: "after", runValidators: true }
        );
        if (!user) return res.status(404).json({ error: "User not found" });
        return res.json({ user: sanitizeUser(user) });
    }
    catch {
        return res.status(400).json({ error: "Invalid rule values" });
    }
});

module.exports = router;