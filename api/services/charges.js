/**
 * Standard NSE Equity charge rates (modeled on discount-broker equity schedules).
 * All rates are decimal fractions (e.g. 0.0003 = 0.03%).
 */
const NSE_RATES = {
    I: {
        // Intraday
        brokeragePct: 0.0003,
        brokerageCapPerLeg: 20,
        sttSellOnly: true,
        sttPct: 0.00025, // 0.025% on sell leg only
        exchangeTxnPct: 0.0000297, // 0.00297% NSE
        sebiPct: 0.000001, // ₹10 per crore
        stampBuyPct: 0.00003, // 0.003% on buy leg only
        gstPct: 0.18,
    },
    S: {
        // Swing / Delivery
        brokeragePct: 0,
        brokerageCapPerLeg: 0,
        sttSellOnly: false,
        sttPct: 0.001, // 0.1% on buy AND sell legs
        exchangeTxnPct: 0.0000297, // 0.00297% NSE
        sebiPct: 0.000001, // ₹10 per crore
        stampBuyPct: 0.00015, // 0.015% on buy leg only
        gstPct: 0.18,
    },
};

function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Computes deterministic Indian charges, P&L, riskAmount, and rMultiple for a closed trade.
 */
function computeTradeMetrics({
    side,
    tradeType,
    quantity,
    entryPrice,
    exitPrice,
    stopLoss,
}) {
    const s = String(side).toUpperCase();
    const type = String(tradeType).toUpperCase() === "S" ? "S" : "I";
    const qty = Number(quantity);
    const entry = Number(entryPrice);
    const exit = Number(exitPrice);

    const rates = NSE_RATES[type];

    // For Buy (long): buy at entry, sell at exit. For Sell (short): sell at entry, buy at exit.
    const buyValue = (s === "B" ? entry : exit) * qty;
    const sellValue = (s === "B" ? exit : entry) * qty;
    const turnover = buyValue + sellValue;

    const buyBrokerage = Math.min(rates.brokerageCapPerLeg, buyValue * rates.brokeragePct);
    const sellBrokerage = Math.min(rates.brokerageCapPerLeg, sellValue * rates.brokeragePct);
    const brokerage = buyBrokerage + sellBrokerage;

    const stt = rates.sttSellOnly
        ? sellValue * rates.sttPct
        : turnover * rates.sttPct;

    const exchangeTxn = turnover * rates.exchangeTxnPct;
    const sebi = turnover * rates.sebiPct;
    const stampDuty = buyValue * rates.stampBuyPct;
    const gst = (brokerage + exchangeTxn + sebi) * rates.gstPct;

    const totalCharges = round2(
        brokerage + stt + exchangeTxn + sebi + stampDuty + gst
    );

    const grossPnl = round2(
        s === "B" ? (exit - entry) * qty : (entry - exit) * qty
    );
    const netPnl = round2(grossPnl - totalCharges);

    let riskAmount = null;
    let rMultiple = null;
    if (stopLoss !== undefined && stopLoss !== null && stopLoss !== "") {
        const sl = Number(stopLoss);
        const perShareRisk = Math.abs(entry - sl);
        if (perShareRisk > 0) {
            riskAmount = round2(perShareRisk * qty);
            rMultiple = round2(grossPnl / riskAmount);
        }
    }

    return {
        charges: totalCharges,
        grossPnl,
        netPnl,
        riskAmount,
        rMultiple,
        breakdown: {
            brokerage: round2(brokerage),
            stt: round2(stt),
            exchangeTxn: round2(exchangeTxn),
            sebi: round2(sebi),
            stampDuty: round2(stampDuty),
            gst: round2(gst),
        },
    };
}

module.exports = { computeTradeMetrics, NSE_RATES };