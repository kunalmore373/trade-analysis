const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        passwordHash: { type: String, required: true },
        capital: { type: Number, default: 100000, min: 1 },
        consentAcceptedAt: { type: Date, required: true },
        rules: {
            maxTradesPerDay: { type: Number, default: 5, min: 1 },
            maxRiskPct: { type: Number, default: 2.0, min: 0.1 },
            coolingOffMinutes: { type: Number, default: 15, min: 0 },
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);