const RULE_VERSION = "v1.0";

function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
}

function getDayKey(dateVal) {
    const d = new Date(dateVal);
    return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

/**
 * Evaluates the 7 blueprint mistake rules matching Flag.js enum:
 * NO_STOP_LOSS, STOP_LOSS_IGNORED, REVENGE_TRADE, OVERTRADING,
 * OVERSIZED_RISK, EARLY_EXIT, INTRADAY_TURNED_SWING.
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
        const entryDay = getDayKey(t.entryTime);
        const exitDay = t.exitTime ? getDayKey(t.exitTime) : entryDay;

        const countToday = (dailyCount.get(entryDay) || 0) + 1;
        dailyCount.set(entryDay, countToday);

        // 1. NO_STOP_LOSS
        if (t.stopLoss === undefined || t.stopLoss === null) {
            flags.push({
                tradeId: t._id,
                mistakeType: "NO_STOP_LOSS",
                ruleVersion: RULE_VERSION,
                estimatedCost: lossCost,
            });
        }

        // 2. STOP_LOSS_IGNORED (lost > 1.2x planned risk)
        if (t.rMultiple !== null && t.rMultiple !== undefined && t.rMultiple < -1.2) {
            flags.push({
                tradeId: t._id,
                mistakeType: "STOP_LOSS_IGNORED",
                ruleVersion: RULE_VERSION,
                estimatedCost: lossCost,
            });
        }

        // 3. REVENGE_TRADE (entered within coolingOffMinutes after a loss)
        if (lastLossExitTime) {
            const gapMinutes = (new Date(t.entryTime) - lastLossExitTime) / 60000;
            if (gapMinutes >= 0 && gapMinutes < coolingOffMinutes) {
                flags.push({
                    tradeId: t._id,
                    mistakeType: "REVENGE_TRADE",
                    ruleVersion: RULE_VERSION,
                    estimatedCost: lossCost,
                });
            }
        }

        // 4. OVERTRADING (exceeded maxTradesPerDay)
        if (countToday > maxTradesPerDay) {
            flags.push({
                tradeId: t._id,
                mistakeType: "OVERTRADING",
                ruleVersion: RULE_VERSION,
                estimatedCost: lossCost,
            });
        }

        // 5. OVERSIZED_RISK (planned risk > capital * maxRiskPct%)
        if (
            t.riskAmount !== null &&
            t.riskAmount !== undefined &&
            t.riskAmount > maxRiskRupees
        ) {
            flags.push({
                tradeId: t._id,
                mistakeType: "OVERSIZED_RISK",
                ruleVersion: RULE_VERSION,
                estimatedCost: lossCost,
            });
        }

        // 6. EARLY_EXIT (winning trade exited before reaching 50% of planned target move)
        if (
            t.target !== undefined &&
            t.target !== null &&
            t.entryPrice !== undefined &&
            t.exitPrice !== undefined &&
            net > 0
        ) {
            const plannedMove =
                t.side === "B" ? t.target - t.entryPrice : t.entryPrice - t.target;
            const actualMove =
                t.side === "B" ? t.exitPrice - t.entryPrice : t.entryPrice - t.exitPrice;

            if (plannedMove > 0 && actualMove < plannedMove * 0.5) {
                const missedProfit = round2((plannedMove - actualMove) * t.quantity);
                flags.push({
                    tradeId: t._id,
                    mistakeType: "EARLY_EXIT",
                    ruleVersion: RULE_VERSION,
                    estimatedCost: missedProfit,
                });
            }
        }

        // 7. INTRADAY_TURNED_SWING (marked Intraday "I" but exited on a later day)
        if (t.tradeType === "I" && exitDay !== entryDay) {
            flags.push({
                tradeId: t._id,
                mistakeType: "INTRADAY_TURNED_SWING",
                ruleVersion: RULE_VERSION,
                estimatedCost: lossCost,
            });
        }

        // Track last losing trade exit time for the next trade's REVENGE_TRADE check
        if (net < 0 && t.exitTime) {
            lastLossExitTime = new Date(t.exitTime);
        }
    }

    return flags;
}

module.exports = { detectMistakes, RULE_VERSION };