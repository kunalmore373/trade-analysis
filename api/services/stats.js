function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
}

function buildGroupStats(trades, keyFn) {
    const map = new Map();

    for (const t of trades) {
        const key = keyFn(t);
        if (!map.has(key)) {
            map.set(key, {
                key,
                trades: 0,
                wins: 0,
                losses: 0,
                grossPnl: 0,
                charges: 0,
                netPnl: 0,
                rSum: 0,
                rCount: 0,
            });
        }

        const g = map.get(key);
        const net = Number(t.netPnl || 0);
        g.trades += 1;
        if (net > 0) g.wins += 1;
        else if (net < 0) g.losses += 1;
        g.grossPnl += Number(t.grossPnl || 0);
        g.charges += Number(t.charges || 0);
        g.netPnl += net;

        if (t.rMultiple !== null && t.rMultiple !== undefined) {
            g.rSum += Number(t.rMultiple);
            g.rCount += 1;
        }
    }

    return Array.from(map.values())
        .map((g) => ({
            key: g.key,
            trades: g.trades,
            wins: g.wins,
            losses: g.losses,
            winRatePct: g.trades > 0 ? round2((g.wins / g.trades) * 100) : 0,
            grossPnl: round2(g.grossPnl),
            charges: round2(g.charges),
            netPnl: round2(g.netPnl),
            avgR: g.rCount > 0 ? round2(g.rSum / g.rCount) : null,
        }))
        .sort((a, b) => b.netPnl - a.netPnl);
}

/**
 * Computes deterministic portfolio stats, equity curve, drawdown, and breakdowns.
 * Expects trades sorted chronologically (oldest -> newest) or sorts them internally.
 */
function computeStats(rawTrades) {
    const trades = [...rawTrades].sort(
        (a, b) => new Date(a.entryTime) - new Date(b.entryTime)
    );

    let wins = 0;
    let losses = 0;
    let breakeven = 0;
    let grossPnl = 0;
    let totalCharges = 0;
    let netPnl = 0;
    let totalWinNet = 0;
    let totalLossNetAbs = 0;
    let rSum = 0;
    let rCount = 0;

    let cumNet = 0;
    let peak = 0;
    let maxDrawdown = 0;

    const equityCurve = [];

    for (const t of trades) {
        const gross = Number(t.grossPnl || 0);
        const chg = Number(t.charges || 0);
        const net = Number(t.netPnl || 0);

        grossPnl += gross;
        totalCharges += chg;
        netPnl += net;

        if (net > 0) {
            wins += 1;
            totalWinNet += net;
        } else if (net < 0) {
            losses += 1;
            totalLossNetAbs += Math.abs(net);
        } else {
            breakeven += 1;
        }

        if (t.rMultiple !== null && t.rMultiple !== undefined) {
            rSum += Number(t.rMultiple);
            rCount += 1;
        }

        cumNet = round2(cumNet + net);
        if (cumNet > peak) peak = cumNet;
        const dd = round2(peak - cumNet);
        if (dd > maxDrawdown) maxDrawdown = dd;

        equityCurve.push({
            tradeId: t._id,
            entryTime: t.entryTime,
            symbol: t.symbol,
            netPnl: round2(net),
            cumNetPnl: cumNet,
        });
    }

    const totalTrades = trades.length;

    return {
        summary: {
            totalTrades,
            wins,
            losses,
            breakeven,
            winRatePct: totalTrades > 0 ? round2((wins / totalTrades) * 100) : 0,
            grossPnl: round2(grossPnl),
            totalCharges: round2(totalCharges),
            netPnl: round2(netPnl),
            avgWin: wins > 0 ? round2(totalWinNet / wins) : 0,
            avgLoss: losses > 0 ? round2(-totalLossNetAbs / losses) : 0,
            profitFactor:
                totalLossNetAbs > 0
                    ? round2(totalWinNet / totalLossNetAbs)
                    : totalWinNet > 0
                        ? null // infinite (no losing trades yet)
                        : 0,
            avgR: rCount > 0 ? round2(rSum / rCount) : null,
            maxDrawdown: round2(maxDrawdown),
        },
        equityCurve,
        breakdowns: {
            bySetup: buildGroupStats(trades, (t) => t.setupCode || "UNKNOWN"),
            byEmotion: buildGroupStats(trades, (t) => t.emotionCode || "UNKNOWN"),
            byTradeType: buildGroupStats(trades, (t) =>
                t.tradeType === "S" ? "SWING" : "INTRADAY"
            ),
            byFollowedPlan: buildGroupStats(trades, (t) =>
                t.followedPlan ? "FOLLOWED" : "BROKEN"
            ),
        },
    };
}

module.exports = { computeStats };