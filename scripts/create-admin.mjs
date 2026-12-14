// Creates the admin user, or resets its password, from ADMIN_EMAIL and ADMIN_PASSWORD.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!email || !password || password.length < 12) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (12 characters or more) in .env.");
  process.exit(1);
}

const db = new PrismaClient();
const hash = await bcrypt.hash(password, 12);
await db.user.upsert({ where: { email }, update: { password: hash }, create: { email, password: hash, name: "Admin" } });
await db.$disconnect();
console.log("Admin user is ready.");
