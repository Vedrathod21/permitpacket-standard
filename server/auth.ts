/**
 * Local scrypt-hashed user authentication & HMAC-SHA256 Bearer session tokens.
 * - Zero hardcoded passwords or credentials.
 * - First-run admin setup (/api/auth/setup) locks atomically once claimed or when
 *   ADMIN_PASSCODE env var is configured.
 * - Tokens are verified strictly server-side using crypto.timingSafeEqual.
 * - Enforce auth globally by setting REQUIRE_AUTH=true; defaults to false so
 *   sandbox previews stay frictionless while signed-in users get real server-enforced RBAC.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { UserRole } from "../src/permitpacket/index";
import { resolveDataRoot } from "./paths";

const DATA_ROOT = resolveDataRoot();
const USERS_FILE = path.join(DATA_ROOT, "users.json");

// Use SESSION_SECRET from env when configured; otherwise generate an ephemeral in-memory secret
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString("hex");
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  salt: string;
  password_hash: string;
  created_at: string;
}

export interface AuthenticatedPrincipal {
  user_id: string;
  email: string;
  name: string;
  role: UserRole;
}

function ensureDir() {
  if (!fs.existsSync(DATA_ROOT)) fs.mkdirSync(DATA_ROOT, { recursive: true });
}

function loadUsers(): StoredUser[] {
  if (!fs.existsSync(USERS_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(USERS_FILE, "utf-8"));
    return Array.isArray(parsed) ? (parsed as StoredUser[]) : [];
  } catch {
    return [];
  }
}

function saveUsers(users: StoredUser[]): void {
  ensureDir();
  const tmp = `${USERS_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(users, null, 2), "utf-8");
  fs.renameSync(tmp, USERS_FILE);
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, Buffer.from(saltHex, "hex"), 64).toString("hex");
}

function verifyPassword(password: string, saltHex: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashPassword(password, saltHex), "hex");
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac("sha256", SESSION_SECRET).update(payloadB64).digest("base64url");
}

export function issueSessionToken(principal: AuthenticatedPrincipal): string {
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ ...principal, exp }), "utf-8").toString("base64url");
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(authHeader?: string): AuthenticatedPrincipal | null {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = signPayload(payloadB64);
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf-8")) as AuthenticatedPrincipal & { exp?: number };
    if (!decoded.exp || Date.now() > decoded.exp) return null;
    if (!decoded.email || !decoded.role) return null;
    return {
      user_id: decoded.user_id,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role,
    };
  } catch {
    return null;
  }
}

export function isAuthRequired(): boolean {
  return process.env.REQUIRE_AUTH?.trim().toLowerCase() === "true";
}

export function getAuthStatus() {
  const users = loadUsers();
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE?.trim());
  return {
    require_auth: isAuthRequired(),
    has_admin: users.some((u) => u.role === "admin") || envPasscodeSet,
    user_count: users.length,
    env_admin_configured: envPasscodeSet,
    setup_available: !envPasscodeSet && !users.some((u) => u.role === "admin"),
  };
}

export function claimInitialAdmin(params: { email: string; name: string; password: string }): {
  ok: true;
  token: string;
  user: AuthenticatedPrincipal;
} | { ok: false; status: number; error: string } {
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE?.trim());
  if (envPasscodeSet) {
    return { ok: false, status: 403, error: "Admin passcode is managed via ADMIN_PASSCODE environment variable." };
  }
  const users = loadUsers();
  if (users.some((u) => u.role === "admin")) {
    return { ok: false, status: 409, error: "Initial admin account has already been claimed." };
  }
  const email = params.email.trim().toLowerCase();
  const name = params.name.trim();
  const password = params.password;
  if (!email || !email.includes("@")) {
    return { ok: false, status: 400, error: "Valid email address is required." };
  }
  if (!name) {
    return { ok: false, status: 400, error: "Name is required." };
  }
  if (!password || password.length < 8) {
    return { ok: false, status: 400, error: "Password must be at least 8 characters." };
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const user: StoredUser = {
    id: `USR-${crypto.randomBytes(6).toString("hex").toUpperCase()}`,
    email,
    name: name.slice(0, 100),
    role: "admin",
    salt,
    password_hash: hashPassword(password, salt),
    created_at: new Date().toISOString(),
  };
  users.push(user);
  saveUsers(users);

  const principal: AuthenticatedPrincipal = {
    user_id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
  return { ok: true, token: issueSessionToken(principal), user: principal };
}

export function authenticateUser(emailRaw: string, password: string): {
  ok: true;
  token: string;
  user: AuthenticatedPrincipal;
} | { ok: false; error: string } {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !password) {
    return { ok: false, error: "Email and password are required." };
  }

  // Env ADMIN_PASSCODE always overrides claimed fallback admin account
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    const a = Buffer.from(password);
    const b = Buffer.from(envPasscode);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      const principal: AuthenticatedPrincipal = {
        user_id: "USR-ENV-ADMIN",
        email,
        name: "Administrator",
        role: "admin",
      };
      return { ok: true, token: issueSessionToken(principal), user: principal };
    }
  }

  const users = loadUsers();
  const found = users.find((u) => u.email === email);
  if (!found || !verifyPassword(password, found.salt, found.password_hash)) {
    return { ok: false, error: "Invalid email or password." };
  }

  const principal: AuthenticatedPrincipal = {
    user_id: found.id,
    email: found.email,
    name: found.name,
    role: found.role,
  };
  return { ok: true, token: issueSessionToken(principal), user: principal };
}

const VALID_ROLES = new Set<UserRole>(["applicant", "reviewer", "admin", "auditor"]);

export function createUserByAdmin(params: { email: string; name: string; password: string; role: string }): {
  ok: true;
  user: AuthenticatedPrincipal;
} | { ok: false; status: number; error: string } {
  const email = params.email.trim().toLowerCase();
  const name = params.name.trim();
  const role = params.role as UserRole;
  if (!email || !email.includes("@")) return { ok: false, status: 400, error: "Valid email is required." };
  if (!name) return { ok: false, status: 400, error: "Name is required." };
  if (!params.password || params.password.length < 8) {
    return { ok: false, status: 400, error: "Password must be at least 8 characters." };
  }
  if (!VALID_ROLES.has(role)) return { ok: false, status: 400, error: "Invalid role." };

  const users = loadUsers();
  if (users.some((u) => u.email === email)) {
    return { ok: false, status: 409, error: "A user with that email already exists." };
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const user: StoredUser = {
    id: `USR-${crypto.randomBytes(6).toString("hex").toUpperCase()}`,
    email,
    name: name.slice(0, 100),
    role,
    salt,
    password_hash: hashPassword(params.password, salt),
    created_at: new Date().toISOString(),
  };
  users.push(user);
  saveUsers(users);

  return {
    ok: true,
    user: { user_id: user.id, email: user.email, name: user.name, role: user.role },
  };
}

export function listPublicUsers(): AuthenticatedPrincipal[] {
  return loadUsers().map((u) => ({
    user_id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
  }));
}
