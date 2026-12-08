import crypto from "crypto";
import { getDb } from "@/lib/db";
import { NextRequest } from "next/server";

export interface StaffUserRecord {
  id: string;
  restaurantId: string;
  username: string;
  displayName: string;
  role: "kitchen" | "manager" | "admin";
  isActive: boolean;
  createdAt: string;
}

export interface StaffSessionRecord {
  sessionId: string;
  staffId: string;
  restaurantId: string;
  expiresAt: string;
  user: StaffUserRecord;
}

const SESSION_COOKIE_NAME = "qrder_staff_session";
const SESSION_DURATION_HOURS = 12;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

/**
 * Hash password with scrypt and a cryptographically secure random salt
 */
export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(password, salt, 64);
  return {
    hash: derivedKey.toString("hex"),
    salt,
  };
}

/**
 * Verify password in constant time to prevent timing attacks
 */
export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  try {
    const derivedKey = crypto.scryptSync(password, salt, 64);
    const storedKey = Buffer.from(storedHash, "hex");
    if (derivedKey.length !== storedKey.length) {
      return false;
    }
    return crypto.timingSafeEqual(derivedKey, storedKey);
  } catch {
    return false;
  }
}

/**
 * Create a new staff account in SQLite
 */
export function createStaffUser(params: {
  restaurantId: string;
  username: string;
  password: string;
  displayName: string;
  role?: "kitchen" | "manager" | "admin";
}): StaffUserRecord {
  const db = getDb();
  const cleanUsername = params.username.trim().toLowerCase();

  if (cleanUsername.length < 3) {
    throw new Error("Username must be at least 3 characters");
  }
  if (!params.password || params.password.length < 6) {
    throw new Error("Password must be at least 6 characters");
  }

  const existing = db.prepare("SELECT id FROM staff_users WHERE username = ?").get(cleanUsername);
  if (existing) {
    throw new Error(`Username '${cleanUsername}' is already taken`);
  }

  const { hash, salt } = hashPassword(params.password);
  const id = crypto.randomUUID();
  const role = params.role || "kitchen";

  db.prepare(`
    INSERT INTO staff_users (id, restaurant_id, username, password_hash, salt, display_name, role, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `).run(id, params.restaurantId, cleanUsername, hash, salt, params.displayName.trim(), role);

  return {
    id,
    restaurantId: params.restaurantId,
    username: cleanUsername,
    displayName: params.displayName.trim(),
    role,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Rate limit check: returns true if IP or username is temporarily locked out
 */
export function isRateLimited(username: string, ipAddress?: string): boolean {
  const db = getDb();
  const windowTime = new Date(Date.now() - LOCKOUT_MINUTES * 60 * 1000).toISOString();

  const attempts = db.prepare(`
    SELECT count(*) as count
    FROM staff_login_attempts
    WHERE (username = ? OR ip_address = ?)
      AND success = 0
      AND attempted_at >= ?
  `).get(username.toLowerCase(), ipAddress || "unknown", windowTime) as { count: number };

  return attempts.count >= MAX_FAILED_ATTEMPTS;
}

/**
 * Record a login attempt for rate limiting
 */
export function recordLoginAttempt(username: string, success: boolean, ipAddress?: string): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO staff_login_attempts (id, username, ip_address, success)
    VALUES (?, ?, ?, ?)
  `).run(crypto.randomUUID(), username.toLowerCase(), ipAddress || "unknown", success ? 1 : 0);
}

/**
 * Authenticate staff member credentials
 */
export function authenticateStaff(username: string, password: string, ipAddress?: string): StaffUserRecord {
  const cleanUsername = username.trim().toLowerCase();

  if (isRateLimited(cleanUsername, ipAddress)) {
    throw new Error("Too many failed login attempts. Please wait 15 minutes before retrying.");
  }

  const db = getDb();
  const row = db.prepare(`
    SELECT id, restaurant_id, username, password_hash, salt, display_name, role, is_active, created_at
    FROM staff_users
    WHERE username = ?
  `).get(cleanUsername) as {
    id: string;
    restaurant_id: string;
    username: string;
    password_hash: string;
    salt: string;
    display_name: string;
    role: "kitchen" | "manager" | "admin";
    is_active: number;
    created_at: string;
  } | undefined;

  if (!row || !row.is_active) {
    recordLoginAttempt(cleanUsername, false, ipAddress);
    throw new Error("Invalid username or password");
  }

  const isValid = verifyPassword(password, row.password_hash, row.salt);
  if (!isValid) {
    recordLoginAttempt(cleanUsername, false, ipAddress);
    throw new Error("Invalid username or password");
  }

  recordLoginAttempt(cleanUsername, true, ipAddress);

  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  };
}

/**
 * Create a new unpredictable server-side session in SQLite
 */
export function createStaffSession(staff: StaffUserRecord, ipAddress?: string, userAgent?: string): string {
  const db = getDb();
  const sessionId = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_HOURS * 3600 * 1000).toISOString();

  db.prepare(`
    INSERT INTO staff_sessions (id, staff_id, restaurant_id, ip_address, user_agent, expires_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(sessionId, staff.id, staff.restaurantId, ipAddress || null, userAgent || null, expiresAt);

  return sessionId;
}

/**
 * Validate a session token and return the staff record if active
 */
export function validateSession(sessionId: string): StaffSessionRecord | null {
  if (!sessionId || sessionId.length < 32) return null;

  const db = getDb();
  const now = new Date().toISOString();

  const row = db.prepare(`
    SELECT
      s.id as session_id,
      s.staff_id,
      s.restaurant_id,
      s.expires_at,
      u.id as user_id,
      u.username,
      u.display_name,
      u.role,
      u.is_active,
      u.created_at as user_created_at
    FROM staff_sessions s
    JOIN staff_users u ON s.staff_id = u.id
    WHERE s.id = ? AND s.expires_at > ? AND u.is_active = 1
  `).get(sessionId, now) as {
    session_id: string;
    staff_id: string;
    restaurant_id: string;
    expires_at: string;
    user_id: string;
    username: string;
    display_name: string;
    role: "kitchen" | "manager" | "admin";
    is_active: number;
    user_created_at: string;
  } | undefined;

  if (!row) return null;

  return {
    sessionId: row.session_id,
    staffId: row.staff_id,
    restaurantId: row.restaurant_id,
    expiresAt: row.expires_at,
    user: {
      id: row.user_id,
      restaurantId: row.restaurant_id,
      username: row.username,
      displayName: row.display_name,
      role: row.role,
      isActive: Boolean(row.is_active),
      createdAt: row.user_created_at,
    },
  };
}

/**
 * Revoke session on logout
 */
export function revokeSession(sessionId: string): void {
  const db = getDb();
  db.prepare("DELETE FROM staff_sessions WHERE id = ?").run(sessionId);
}

/**
 * Helper to get session from an incoming NextRequest
 */
export function getStaffSessionFromRequest(request: NextRequest): StaffSessionRecord | null {
  const cookie = request.cookies.get(SESSION_COOKIE_NAME);
  if (!cookie?.value) return null;
  return validateSession(cookie.value);
}

/**
 * Verify CSRF on state-changing requests (PATCH/POST)
 */
export function verifyCsrf(request: NextRequest): boolean {
  // Check custom header present on all fetch calls from staff UI
  const customHeader = request.headers.get("x-qrder-staff");
  if (customHeader === "1") return true;

  // Fallback to origin or sec-fetch-site check
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host && origin.includes(host)) return true;

  return false;
}

export { SESSION_COOKIE_NAME };
