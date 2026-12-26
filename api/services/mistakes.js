const RULE_VERSION = "1.0";

function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
}

function getDayKey(dateVal) {
    const d = new Date(dateVal);
    return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

/**
 * Evaluates 7 deterministic trading mistake rules against verified trades
 * and the user's saved capital + risk rules.
 */
function detectMistakes(rawTrades, user) {
    const trades = [...rawTrades].sort(
        (a, b) => new Date(a.entryTime) - new Date(b.entryTime)
    );

    const capital = Number(user?.capital ?? 100000);
    const maxRiskPct = Number(user?.rules?.maxRiskPct ?? 2);
    const maxTradesPerDay = Number(user?.rules?.maxTradesPerDay ?? 5);
    const coolingOffMinutes = Number(user?.rules?.coolingOffMinutes ?? 15);
    const maxRiskRupees = (capital * maxRiskPct) / 100;

    const flags = [];
    const dailyCount = new Map();
    let lastLossExitTime = null;

    for (const t of trades) {
        const net = Number(t.netPnl || 0);
        const lossCost = net < 0 ? round2(Math.abs(net)) : 0;
        const dayKey = getDayKey(t.entryTime);
        const countToday = (dailyCount.get(dayKey) || 0) + 1;
        dailyCount.set(dayKey, countToday);

        // 1. NO_STOP_LOSS
        if (t.stopLoss === undefined || t.stopLoss === null) {
            flags.push({
                tradeId: t._id,
                ruleCode: "NO_STOP_LOSS",
                ruleVersion: RULE_VERSION,
                severity: "HIGH",
                estimatedCost: lossCost,
                message: `${t.symbol} was entered without a stop-loss.`,
            });
        }

        // 2. BROKE_PLAN
        if (t.followedPlan === false) {
            flags.push({
                tradeId: t._id,
                ruleCode: "BROKE_PLAN",
                ruleVersion: RULE_VERSION,
                severity: "HIGH",
                estimatedCost: lossCost,
                message: `${t.symbol} was marked as not following your trading plan.`,
            });
        }

        // 3. OVERSIZED_RISK
        if (t.riskAmount !== null && t.riskAmount !== undefined && t.riskAmount > maxRiskRupees) {
            flags.push({
                tradeId: t._id,
                ruleCode: "OVERSIZED_RISK",
                ruleVersion: RULE_VERSION,
                severity: "HIGH",
                estimatedCost: lossCost,
                message: `Risk ₹${round2(t.riskAmount)} exceeded your ${maxRiskPct}% limit (₹${round2(maxRiskRupees)}).`,
            });
        }

        // 4. OVERTRADING
        if (countToday > maxTradesPerDay) {
            flags.push({
                tradeId: t._id,
                ruleCode: "OVERTRADING",
                ruleVersion: RULE_VERSION,
                severity: "MEDIUM",
                estimatedCost: lossCost,
                message: `Trade #${countToday} on ${dayKey} exceeded your max of ${maxTradesPerDay}/day.`,
            });
        }

        // 5. REVENGE_TRADE
        if (lastLossExitTime) {
            const gapMinutes = (new Date(t.entryTime) - lastLossExitTime) / 60000; // gets the diff in time between the curr and  last loss trade 
            if (gapMinutes >= 0 && gapMinutes < coolingOffMinutes) { // check if the diff in time is less than coolingOffMin-> Revenge trade 
                flags.push({
                    tradeId: t._id,
                    ruleCode: "REVENGE_TRADE",
                    ruleVersion: RULE_VERSION,
                    severity: "HIGH",
                    estimatedCost: lossCost,
                    message: `Entered ${Math.round(gapMinutes)} min after a loss (cooling-off: ${coolingOffMinutes} min).`,
                });
            }
        }

        // 6. FOMO_ENTRY
        const emotion = String(t.emotionCode || "").toUpperCase();
        if (["FOMO", "GREED", "IMPULSE"].includes(emotion)) {
            flags.push({
                tradeId: t._id,
                ruleCode: "FOMO_ENTRY",
                ruleVersion: RULE_VERSION,
                severity: "MEDIUM",
                estimatedCost: lossCost,
                message: `${t.symbol} was tagged with emotional state "${emotion}".`,
            });
        }

        // 7. SL_VIOLATION (lost more than 1.2x planned risk)
        if (t.rMultiple !== null && t.rMultiple !== undefined && t.rMultiple < -1.2) {
            flags.push({
                tradeId: t._id,
                ruleCode: "SL_VIOLATION",
                ruleVersion: RULE_VERSION,
                severity: "HIGH",
                estimatedCost: lossCost,
                message: `${t.symbol} closed at ${t.rMultiple}R (beyond planned -1R stop-loss).`,
            });
        }

        // Track last losing trade exit time for REVENGE_TRADE check on next trade
        if (net < 0 && t.exitTime) {
            lastLossExitTime = new Date(t.exitTime);
        }
    }

    return flags;
}

module.exports = { detectMistakes, RULE_VERSION };