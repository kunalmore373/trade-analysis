const mongoose = require("mongoose");

const reportSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        periodType: { type: String, enum: ["WEEKLY", "MONTHLY"], required: true },
        startDate: { type: Date, required: true },
        endDate: { type: Date, required: true },
        statsSnapshot: { type: mongoose.Schema.Types.Mixed, required: true },
        generatedJson: { type: mongoose.Schema.Types.Mixed, required: true },
    },
    { timestamps: true }
);

module.exports = mongoose.model("Report", reportSchema);