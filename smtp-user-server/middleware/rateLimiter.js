import rateLimit from "express-rate-limit";

const skipPreflight = (req) => req.method === "OPTIONS";

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  skip: skipPreflight,
  message: {
    success: false,
    message: "Too many authentication attempts, please try again later",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  skip: skipPreflight,
  message: {
    success: false,
    message: "Too many verification code requests. Please wait before trying again.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const emailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  skip: skipPreflight,
  message: {
    success: false,
    message: "Too many email requests, please try again later",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  skip: skipPreflight,
  message: {
    success: false,
    message: "Too many API requests, please try again later",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  skip: skipPreflight,
  message: {
    success: false,
    message: "Too many requests, please try again later",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
