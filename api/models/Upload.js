const mongoose = require("mongoose");

const uploadSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        status: {
            type: String,
            enum: ["PENDING", "EXTRACTED", "VERIFIED", "FAILED"],
            default: "PENDING",
        },
        provider: { type: String, default: "gemini" },
        rawReading: { type: mongoose.Schema.Types.Mixed, default: null },
        correctedReading: { type: mongoose.Schema.Types.Mixed, default: null },
        errorMessage: { type: String, default: null },
    },
    { timestamps: true }
);

module.exports = mongoose.model("Upload", uploadSchema);