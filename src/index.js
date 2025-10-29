require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const morgan = require("morgan");
const cors = require("cors");
const { redis } = require("./utils/cache");
const { uploadLimiter, downloadLimiter } = require("./middleware/rateLimit");
const fileRoutes = require("./routes/files");

const app = express();
app.use(cors({ origin: "http://localhost:3000" }));
app.use(express.json());
app.use(morgan("dev"));

// Rate Limiting
app.use("/upload", uploadLimiter);
app.use("/download", downloadLimiter);

// Routes
// app.use("/", fileRoutes);
app.use("/api", fileRoutes); // ✅ all endpoints start with /api

// Health Check
app.get("/health", (req, res) => {
  res.json({ status: "ok", redis: redis.status });
});

// Connect MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB connected");
    const PORT = process.env.PORT || 4000;
    app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err);
  });
