const mongoose = require("mongoose");

const tradeSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        uploadId: { type: mongoose.Schema.Types.ObjectId, ref: "Upload", default: null },
        verified: { type: Boolean, default: true },
        entryTime: { type: Date, required: true },
        exitTime: { type: Date, required: true },
        symbol: { type: String, required: true, uppercase: true, trim: true },
        side: { type: String, enum: ["B", "S"], required: true },
        tradeType: { type: String, enum: ["I", "S"], required: true },
        quantity: { type: Number, required: true, min: 1 },
        entryPrice: { type: Number, required: true, min: 0.01 },
        stopLoss: { type: Number, default: null },
        target: { type: Number, default: null },
        exitPrice: { type: Number, required: true, min: 0.01 },
        setupCode: { type: String, required: true, uppercase: true, trim: true },
        emotionCode: { type: String, required: true, uppercase: true, trim: true },
        followedPlan: { type: Boolean, required: true },
        note: { type: String, default: "", trim: true },
        charges: { type: Number, default: 0 },
        grossPnl: { type: Number, default: 0 },
        netPnl: { type: Number, default: 0 },
        riskAmount: { type: Number, default: null },
        rMultiple: { type: Number, default: null },
    },
    { timestamps: true }
);

tradeSchema.index({ userId: 1, entryTime: -1 });

module.exports = mongoose.model("Trade", tradeSchema);