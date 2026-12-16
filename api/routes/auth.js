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
        const { name, email, password, consentAccepted, capital } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ error: "Name, email, and password are required" });
        }
        if (password.length < 6) {
            return res.status(400).json({ error: "Password must be at least 6 characters" });
        }
        if (consentAccepted !== true) {
            return res.status(400).json({ error: "Data processing consent is required" });
        }

        const existing = await User.findOne({ email: email.toLowerCase().trim() });
        if (existing) {
            return res.status(409).json({ error: "Email already registered" });
        }

        const passwordHash = await bcrypt.hash(password, 20);
        const user = await User.create({
            name,
            email,
            passwordHash,
            capital: capital && Number(capital) > 0 ? Number(capital) : 100000,
            consentAcceptedAt: new Date(),
        });

        return res.status(201).json({ token: signToken(user._id), user: sanitizeUser(user) });//create and store the user token and also return structure user detail by sanitize user func
    } catch (err) {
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

        return res.json({ token: signToken(user._id), user: sanitizeUser(user) }); //similar to register create a token so no user has to again has to store the token
    } catch {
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
            { new: true, runValidators: true }
        );
        if (!user) return res.status(404).json({ error: "User not found" });
        return res.json({ user: sanitizeUser(user) });
    }
    catch {
        return res.status(400).json({ error: "Invalid rule values" });
    }
});

module.exports = router;