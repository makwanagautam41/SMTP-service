import assert from "node:assert/strict";
import test from "node:test";
import {
  decodeBase32,
  encodeBase32,
  generateTotp,
  generateTotpSecret,
  verifyTotp,
} from "./consoleTotp.js";

test("base32 encoding round-trips bytes", () => {
  const source = Buffer.from("SMTPLite security");
  assert.deepEqual(decodeBase32(encodeBase32(source)), source);
});

test("TOTP matches the RFC 6238 SHA-1 test vector", () => {
  const secret = encodeBase32(Buffer.from("12345678901234567890"));
  assert.equal(generateTotp(secret, 59_000), "287082");
  assert.equal(verifyTotp(secret, "287082", { timeMs: 59_000 }), 1);
});

test("TOTP rejects malformed, invalid, and already-used codes", () => {
  const secret = generateTotpSecret();
  const timeMs = 1_700_000_000_000;
  const code = generateTotp(secret, timeMs);
  const counter = Math.floor(timeMs / 30_000);
  const differentCode = code === "000000" ? "000001" : "000000";

  assert.equal(verifyTotp(secret, "12345x", { timeMs }), null);
  assert.equal(
    verifyTotp(secret, differentCode, { timeMs, window: 0 }),
    null,
  );
  assert.equal(
    verifyTotp(secret, code, { timeMs, window: 0, lastCounter: counter }),
    null,
  );
  assert.equal(decodeBase32(secret).length, 20);
});
