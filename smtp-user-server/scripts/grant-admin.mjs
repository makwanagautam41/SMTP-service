#!/usr/bin/env node
/**
 * Grant full administrative console access to a specific email address.
 *
 * Usage:
 *   npm run grant-admin -- smtplitee@gmail.com
 *   npm run grant-admin -- someone@example.com --create
 *
 * Without --create the account must already exist and be verified. With
 * --create a verified account is created and a one-time password is printed
 * to stdout. Store that password immediately; it is not recoverable.
 */
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import User from "../models/User.js";

dotenv.config();

const args = process.argv.slice(2);
const email = String(args.find((arg) => !arg.startsWith("--")) || "")
  .trim()
  .toLowerCase();
const create = args.includes("--create");
const roleArg = args.find((arg) => arg.startsWith("--role="));
const role = roleArg ? roleArg.split("=")[1] : "administrative";

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: npm run grant-admin -- <email> [--create] [--role=administrative]");
  process.exit(1);
}

if (!["employee", "admin", "administrative"].includes(role)) {
  console.error("Role must be employee, admin, or administrative.");
  process.exit(1);
}

if (!process.env.MONGO_URI) {
  console.error("MONGO_URI is required in smtp-user-server/.env");
  process.exit(1);
}

async function main() {
  await mongoose.connect(process.env.MONGO_URI);

  let user = await User.findOne({ email });
  let generatedPassword = null;

  if (!user) {
    if (!create) {
      console.error(
        `No account found for ${email}. Register it first, or pass --create to provision it.`
      );
      await mongoose.disconnect();
      process.exit(1);
    }
    generatedPassword = `Smtp!${crypto.randomBytes(9).toString("base64url")}9`;
    user = await User.create({
      name: "SMTPLite Administrator",
      email,
      password: await bcrypt.hash(generatedPassword, 12),
      isVerified: true,
      role,
      adminAccess: true,
    });
  } else {
    user.role = role;
    user.adminAccess = true;
    user.isVerified = true;
    await user.save({ validateBeforeSave: false });
  }

  console.log(`\nAdministrative access granted`);
  console.log(`  email: ${user.email}`);
  console.log(`  role:  ${user.role}`);
  console.log(`  id:    ${user._id}`);
  if (generatedPassword) {
    console.log(`  one-time password: ${generatedPassword}`);
    console.log(`  Change this password immediately after the first sign-in.`);
  }
  console.log(
    `\nConsole login requires this password plus a one-time code sent to the same email.`
  );

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Failed to grant admin access:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
