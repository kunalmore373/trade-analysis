const mongoose = require("mongoose");

const flagSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        tradeId: { type: mongoose.Schema.Types.ObjectId, ref: "Trade", required: true, index: true },
        mistakeType: {
            type: String,
            enum: [
                "NO_STOP_LOSS",
                "STOP_LOSS_IGNORED",
                "REVENGE_TRADE",
                "OVERTRADING",
                "OVERSIZED_RISK",
                "EARLY_EXIT",
                "INTRADAY_TURNED_SWING",
            ],
            required: true,
        },
        ruleVersion: { type: String, default: "v1.0" },
        estimatedCost: { type: Number, default: 0 },
    },
    { timestamps: true }
);

module.exports = mongoose.model("Flag", flagSchema);