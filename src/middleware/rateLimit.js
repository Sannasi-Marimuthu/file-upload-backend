const rateLimit = require("express-rate-limit");

const uploadLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 uploads per minute
  message: "Too many uploads, please try again later.",
});

const downloadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100, // 100 downloads per minute
  message: "Too many download requests, please try again later.",
});

module.exports = { uploadLimiter, downloadLimiter };
