require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const connectDB = require("./config/db");
const { rateLimit } = require("express-rate-limit");
const authRoutes = require("./routes/auth");

// Register all 5 models & indexes on startup
require("./models/User");
require("./models/Upload");
require("./models/Trade");
require("./models/Flag");
require("./models/Report");

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));

//rate limitting function 
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, //time window (15min)
    max: 30, // max request 30 per 15 min 
    message: { error: "Too many auth requests, please try again later." },
});

//auth routes
app.use("/api/auth", authLimiter, authRoutes);
app.get("/api/health", (req, res) => {
    res.json({ status: "ok", db: "connected" });
});

//trade routes
app.use("/api/trades", require("./routes/trades"));
app.use("/api/account", require("./routes/account"));

//upload route
app.use("/api/uploads", require("./routes/uploads"));

// stats routes 
app.use("/api/stats", require("./routes/stats"));

//flags routes
app.use("/api/flags", require("./routes/flags"));

const PORT = process.env.PORT || 5000;

connectDB()
    .then(() => {
        app.listen(PORT, () => console.log(`Express API running on port ${PORT}`));
    })
    .catch((err) => {
        console.error("Failed to connect to MongoDB:", err.message);
        process.exit(1);
    });