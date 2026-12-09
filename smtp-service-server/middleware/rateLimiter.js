import rateLimit, { ipKeyGenerator } from "express-rate-limit";

const skipPreflight = (req) => req.method === "OPTIONS";

export const emailSendLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  skip: skipPreflight,
  message: {
    success: false,
    error: "Too many email send requests, please try again later",
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: ipKeyGenerator,
});

export const emailStatusLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  skip: skipPreflight,
  message: {
    success: false,
    error: "Too many status requests, please try again later",
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: ipKeyGenerator,
});

export const generalApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  skip: skipPreflight,
  message: {
    success: false,
    error: "Too many API requests, please try again later",
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: ipKeyGenerator,
});