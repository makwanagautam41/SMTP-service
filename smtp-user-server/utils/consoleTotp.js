import crypto from "crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP_SECONDS = 30;

export function encodeBase32(bytes) {
  let buffer = 0;
  let bits = 0;
  let output = "";

  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      output += BASE32_ALPHABET[(buffer >> bits) & 31];
      buffer &= (1 << bits) - 1;
    }
  }

  if (bits > 0) output += BASE32_ALPHABET[(buffer << (5 - bits)) & 31];
  return output;
}

export function decodeBase32(secret) {
  const normalized = String(secret || "")
    .toUpperCase()
    .replace(/[\s=]/g, "");
  if (!normalized || !/^[A-Z2-7]+$/.test(normalized)) {
    throw new Error("Invalid base32 secret");
  }

  let buffer = 0;
  let bits = 0;
  const output = [];

  for (const character of normalized) {
    buffer = (buffer << 5) | BASE32_ALPHABET.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      output.push((buffer >> bits) & 255);
      buffer &= (1 << bits) - 1;
    }
  }

  return Buffer.from(output);
}

export function generateTotpSecret() {
  return encodeBase32(crypto.randomBytes(20));
}

function codeForCounter(secret, counter) {
  const counterBytes = Buffer.alloc(8);
  counterBytes.writeBigUInt64BE(BigInt(counter));
  const digest = crypto
    .createHmac("sha1", decodeBase32(secret))
    .update(counterBytes)
    .digest();
  const offset = digest[digest.length - 1] & 15;
  const binary =
    ((digest[offset] & 127) << 24) |
    ((digest[offset + 1] & 255) << 16) |
    ((digest[offset + 2] & 255) << 8) |
    (digest[offset + 3] & 255);
  return String(binary % 1_000_000).padStart(6, "0");
}

export function generateTotp(secret, timeMs = Date.now()) {
  const counter = Math.floor(timeMs / (STEP_SECONDS * 1000));
  return codeForCounter(secret, counter);
}

export function verifyTotp(
  secret,
  token,
  { timeMs = Date.now(), window = 1, lastCounter = -1 } = {},
) {
  const normalizedToken = String(token || "");
  if (!/^\d{6}$/.test(normalizedToken)) return null;

  const currentCounter = Math.floor(timeMs / (STEP_SECONDS * 1000));
  const provided = Buffer.from(normalizedToken);

  for (let offset = -window; offset <= window; offset += 1) {
    const counter = currentCounter + offset;
    if (counter < 0 || counter <= lastCounter) continue;

    const expected = Buffer.from(codeForCounter(secret, counter));
    if (crypto.timingSafeEqual(provided, expected)) return counter;
  }

  return null;
}
