/**
 * Pure JS Auth Logic (salted SHA-256 hashing, lockout, OTP expiry/attempts/one-use, migration).
 * Zero path aliases, zero Node built-ins, zero React imports — runs in both browser and `node --test`.
 */

export const MAX_LOGIN_ATTEMPTS = 5;
export const LOGIN_LOCK_MS = 5 * 60_000; // 5 minutes
export const OTP_TTL_MS = 5 * 60_000; // 5 minutes
export const MAX_OTP_ATTEMPTS = 5;
export const OTP_PURPOSES = {
  RESET: "reset",
  SIGNUP: "signup",
};
export const APPROVAL_STATUSES = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
};
export const ALLOWED_SIGNUP_EMAIL_DOMAIN = "zendev.example";

export const DEPARTMENTS = [
  "IT",
  "Engineering",
  "Finance",
  "HR",
  "Operations",
  "Sales",
  "Customer Support",
  "Security",
  "Other",
];

/* Compact pure-JS SHA-256 (FIPS 180-4) for synchronous salted hashing in browser & Node */
function rightRotate(value, amount) {
  return (value >>> amount) | (value << (32 - amount));
}

function sha256Hex(ascii) {
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = "";
  const words = [];
  const asciiBitLength = ascii.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};

  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  ascii += "\x80";
  while ((ascii.length % 64) - 56) ascii += "\x00";
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}

export function generateSalt(bytes = 12) {
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const arr = new Uint8Array(bytes);
    globalThis.crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  let out = "";
  for (let i = 0; i < bytes * 2; i++) {
    out += Math.floor(Math.random() * 16).toString(16);
  }
  return out;
}

export function createSaltedPasswordHash(password, salt = generateSalt()) {
  const digest = sha256Hex(`${salt}:${String(password)}`);
  return `s256$${salt}$${digest}`;
}

export function verifySaltedPasswordHash(password, storedHash) {
  if (!storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "s256") return false;
  const [, salt, expectedDigest] = parts;
  return sha256Hex(`${salt}:${String(password)}`) === expectedDigest;
}

export function isAllowedSignupEmail(email = "", domain = ALLOWED_SIGNUP_EMAIL_DOMAIN) {
  const normalized = String(email || "").trim().toLowerCase();
  const expected = String(domain || "").trim().toLowerCase();
  if (!normalized || !normalized.includes("@") || !expected) return false;
  const parts = normalized.split("@");
  return parts.length === 2 && parts[0].length > 0 && parts[1] === expected;
}

export function isAccountVerified(account) {
  return Boolean(account && account.verified !== false);
}

export function isAccountApproved(account) {
  if (!account) return false;
  const status = account.approvalStatus;
  if (status === APPROVAL_STATUSES.PENDING || status === APPROVAL_STATUSES.REJECTED) {
    return false;
  }
  return true;
}

export function isAccountEnabled(account) {
  return Boolean(account && account.enabled !== false);
}

export function isAccountActiveAdmin(account) {
  return Boolean(
    account &&
      account.role === "Admin" &&
      isAccountVerified(account) &&
      isAccountApproved(account) &&
      isAccountEnabled(account)
  );
}

export function countActiveAdmins(accounts = []) {
  return (Array.isArray(accounts) ? accounts : []).filter(isAccountActiveAdmin).length;
}

export function canUpdateAccountRole(accounts = [], targetEmail = "", nextRole = "") {
  const key = String(targetEmail || "").trim().toLowerCase();
  const target = (Array.isArray(accounts) ? accounts : []).find(
    (a) => String(a?.email || "").trim().toLowerCase() === key
  );
  if (!target) return { ok: false, error: "Account not found." };
  if (isAccountActiveAdmin(target) && nextRole !== "Admin" && countActiveAdmins(accounts) <= 1) {
    return { ok: false, error: "Cannot demote the last active Admin." };
  }
  return { ok: true };
}

export function canDisableAccount(accounts = [], targetEmail = "") {
  const key = String(targetEmail || "").trim().toLowerCase();
  const target = (Array.isArray(accounts) ? accounts : []).find(
    (a) => String(a?.email || "").trim().toLowerCase() === key
  );
  if (!target) return { ok: false, error: "Account not found." };
  if (isAccountActiveAdmin(target) && countActiveAdmins(accounts) <= 1) {
    return { ok: false, error: "Cannot disable the last active Admin." };
  }
  return { ok: true };
}

/**
 * Migrate any plain-text `{ password }` accounts to salted `{ passwordHash }`.
 * Never keeps `password` on the returned records.
 * Existing accounts without explicit flags are treated as verified, approved, and enabled.
 */
export function migrateAccountsToHashed(accounts = []) {
  let changed = false;
  const migrated = (Array.isArray(accounts) ? accounts : []).map((acct) => {
    if (!acct || typeof acct !== "object") return acct;
    const needsHash = !acct.passwordHash || "password" in acct;
    const needsVerified = typeof acct.verified !== "boolean";
    const needsApproval = !acct.approvalStatus;
    const needsEnabled = typeof acct.enabled !== "boolean";
    if (!needsHash && !needsVerified && !needsApproval && !needsEnabled) return acct;
    changed = true;
    const { password, ...rest } = acct;
    return {
      ...rest,
      passwordHash: rest.passwordHash || createSaltedPasswordHash(password || ""),
      verified: typeof rest.verified === "boolean" ? rest.verified : true,
      approvalStatus: rest.approvalStatus || APPROVAL_STATUSES.APPROVED,
      enabled: typeof rest.enabled === "boolean" ? rest.enabled : true,
    };
  });
  return { accounts: migrated, changed };
}

/* Login lockout (5 wrong attempts => 5 min lock) */
export function getLoginLockStatus(lockMap = {}, email = "", nowMs = Date.now()) {
  const key = String(email || "").trim().toLowerCase();
  const entry = lockMap?.[key];
  if (!entry) return { locked: false, attempts: 0, remainingMs: 0 };
  if (entry.lockedUntil && nowMs < entry.lockedUntil) {
    return {
      locked: true,
      attempts: entry.attempts || MAX_LOGIN_ATTEMPTS,
      remainingMs: entry.lockedUntil - nowMs,
    };
  }
  if (entry.lockedUntil && nowMs >= entry.lockedUntil) {
    return { locked: false, attempts: 0, remainingMs: 0 };
  }
  return { locked: false, attempts: entry.attempts || 0, remainingMs: 0 };
}

export function recordLoginFailure(lockMap = {}, email = "", nowMs = Date.now()) {
  const key = String(email || "").trim().toLowerCase();
  const current = getLoginLockStatus(lockMap, key, nowMs);
  const attempts = current.attempts + 1;
  const locked = attempts >= MAX_LOGIN_ATTEMPTS;
  const nextEntry = {
    attempts,
    lockedUntil: locked ? nowMs + LOGIN_LOCK_MS : null,
  };
  return {
    lockMap: { ...(lockMap || {}), [key]: nextEntry },
    locked,
    attempts,
    remainingMs: locked ? LOGIN_LOCK_MS : 0,
  };
}

export function clearLoginFailures(lockMap = {}, email = "") {
  const key = String(email || "").trim().toLowerCase();
  if (!lockMap || !(key in lockMap)) return lockMap || {};
  const next = { ...lockMap };
  delete next[key];
  return next;
}

/* OTP lifecycle (5 min expiry, 5 attempts, one use, purpose-isolated) */
export function createOtpRecord(email, otp, purpose = OTP_PURPOSES.RESET, nowMs = Date.now()) {
  return {
    email: String(email || "").trim().toLowerCase(),
    purpose: purpose === OTP_PURPOSES.SIGNUP ? OTP_PURPOSES.SIGNUP : OTP_PURPOSES.RESET,
    otpHash: createSaltedPasswordHash(otp),
    demoOtp: otp,
    expiresAt: nowMs + OTP_TTL_MS,
    attempts: 0,
    maxAttempts: MAX_OTP_ATTEMPTS,
    verified: false,
    used: false,
  };
}

export function createResetRecord(email, otp, nowMs = Date.now()) {
  return createOtpRecord(email, otp, OTP_PURPOSES.RESET, nowMs);
}

export function createSignupOtpRecord(email, otp, nowMs = Date.now()) {
  return createOtpRecord(email, otp, OTP_PURPOSES.SIGNUP, nowMs);
}

function verifyOtpRecordForPurpose(record, code, expectedPurpose, nowMs = Date.now()) {
  if (!record || record.used) {
    return { ok: false, error: "Verification session expired or already used. Request a new code.", record };
  }
  const actualPurpose = record.purpose || OTP_PURPOSES.RESET;
  if (actualPurpose !== expectedPurpose) {
    return {
      ok: false,
      error: "This verification code cannot be used for this action. Request a new code.",
      record,
    };
  }
  if (nowMs > record.expiresAt) {
    return { ok: false, error: "Verification code expired (5-minute limit). Please resend.", record };
  }
  if ((record.attempts || 0) >= (record.maxAttempts || MAX_OTP_ATTEMPTS)) {
    return { ok: false, error: "Maximum OTP attempts (5) reached. Please resend a new code.", record };
  }
  const matches = verifySaltedPasswordHash(String(code || "").trim(), record.otpHash);
  if (!matches) {
    const nextAttempts = (record.attempts || 0) + 1;
    const left = Math.max(0, (record.maxAttempts || MAX_OTP_ATTEMPTS) - nextAttempts);
    return {
      ok: false,
      error: left === 0
        ? "Maximum OTP attempts (5) reached. Please resend a new code."
        : `Invalid verification code. ${left} attempt(s) remaining.`,
      record: { ...record, attempts: nextAttempts },
    };
  }
  return { ok: true, record: { ...record, verified: true } };
}

export function verifyResetOtpRecord(record, code, nowMs = Date.now()) {
  return verifyOtpRecordForPurpose(record, code, OTP_PURPOSES.RESET, nowMs);
}

export function verifySignupOtpRecord(record, code, nowMs = Date.now()) {
  return verifyOtpRecordForPurpose(record, code, OTP_PURPOSES.SIGNUP, nowMs);
}

export function canAccessResetPassword(record, nowMs = Date.now()) {
  if (!record || record.used || !record.verified) return false;
  if (record.purpose && record.purpose !== OTP_PURPOSES.RESET) return false;
  return nowMs <= record.expiresAt;
}

export function consumeResetRecord(record) {
  return record ? { ...record, used: true } : null;
}
