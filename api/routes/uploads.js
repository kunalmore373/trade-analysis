const express = require("express");
const multer = require("multer");
const Upload = require("../models/Upload");
const requireAuth = require("../middleware/auth");
const { extractTradesFromImage } = require("../services/aiClient");

const router = express.Router();
router.use(requireAuth);

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB max
    fileFilter: (req, file, cb) => {
        if (!ALLOWED_MIMES.has(file.mimetype)) {
            return cb(new Error("Only JPEG, PNG, and WebP images are allowed"));
        }
        cb(null, true);
    },
});

// GET /api/uploads — list upload history for current user
router.get("/", async (req, res) => {
    try {
        const uploads = await Upload.find({ userId: req.userId })
            .sort({ createdAt: -1 })
            .limit(20);
        return res.json({ count: uploads.length, uploads });
    } catch (err) {
        console.error("GET /api/uploads error:", err.message);
        return res.status(500).json({ error: "Failed to fetch uploads" });
    }
});

// POST /api/uploads — receive photo, send to FastAPI OCR, return extracted rows
router.post("/", (req, res) => {
    upload.single("file")(req, res, async (multerErr) => {
        if (multerErr) {
            return res.status(400).json({ error: multerErr.message });
        }
        if (!req.file) {
            return res.status(400).json({ error: "Image file is required (field name: file)" });
        }

        let uploadDoc;
        try {
            uploadDoc = await Upload.create({
                userId: req.userId,
                status: "PENDING",
                provider: "gemini",
            });

            const ocrResult = await extractTradesFromImage({
                buffer: req.file.buffer,
                filename: req.file.originalname,
                mimeType: req.file.mimetype,
            });

            uploadDoc.status = "EXTRACTED";
            uploadDoc.rawReading = ocrResult;
            await uploadDoc.save();

            return res.status(201).json({
                uploadId: uploadDoc._id,
                originalName: req.file.originalname,
                status: uploadDoc.status,
                ocr: ocrResult,
            });
        } catch (err) {
            console.error("POST /api/uploads error:", err.message);
            if (uploadDoc) {
                uploadDoc.status = "FAILED";
                uploadDoc.errorMessage = err.message;
                await uploadDoc.save().catch(() => { });
            }
            return res.status(502).json({
                error: err.message || "OCR extraction failed",
            });
        }
    });
});

module.exports = router;