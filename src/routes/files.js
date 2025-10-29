const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");
const File = require("../models/File");
const { getCache, setCache } = require("../utils/cache");

const router = express.Router();
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, "..", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const maxSize = Number(process.env.MAX_UPLOAD_SIZE_BYTES || 500 * 1024 * 1024);
const upload = multer({ storage, limits: { fileSize: maxSize } });

// 📤 POST /upload
router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const fileData = await File.create({
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
    });

    await setCache("recent_files", null, 1);
    res.status(201).json({ message: "File uploaded", file: fileData });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Upload failed" });
  }
});

// 📋 GET /files
router.get("/files", async (req, res) => {
  try {
    const cacheKey = "file_list";
    const cached = await getCache(cacheKey);

    if (cached) {
      return res.json({ cached: true, files: cached });
    }

    const files = await File.find().sort({ uploadedAt: -1 }).lean();
    await setCache(cacheKey, files, 30);
    res.json({ cached: false, files });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch files" });
  }
});

// 📥 GET /download/:id
router.get("/download/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const fileData = await File.findById(id);
    if (!fileData) return res.status(404).json({ error: "File not found" });

    const filePath = path.join(UPLOAD_DIR, fileData.filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: "File missing" });

    res.setHeader("Content-Type", fileData.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${fileData.originalName}"`);

    const stat = fs.statSync(filePath);
    const range = req.headers.range;
    if (range) {
      const [startStr, endStr] = range.replace(/bytes=/, "").split("-");
      const start = parseInt(startStr, 10);
      const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
      res.status(206);
      res.setHeader("Content-Range", `bytes ${start}-${end}/${stat.size}`);
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Length", end - start + 1);
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.setHeader("Content-Length", stat.size);
      fs.createReadStream(filePath).pipe(res);
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Download failed" });
  }
});

module.exports = router;
