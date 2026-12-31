"use client";

import {
  ALLOWED_SIGNUP_EMAIL_DOMAIN,
  APPROVAL_STATUSES,
  DEPARTMENTS,
  canDisableAccount,
  canUpdateAccountRole,
  clearLoginFailures,
  canAccessResetPassword,
  createResetRecord,
  createSaltedPasswordHash,
  createSignupOtpRecord,
  getLoginLockStatus,
  isAccountApproved,
  isAccountEnabled,
  isAccountVerified,
  isAllowedSignupEmail,
  migrateAccountsToHashed,
  recordLoginFailure,
  verifyResetOtpRecord,
  verifySaltedPasswordHash,
  verifySignupOtpRecord,
} from "./authLogic";

export { ALLOWED_SIGNUP_EMAIL_DOMAIN, APPROVAL_STATUSES, DEPARTMENTS, isAllowedSignupEmail };

const ACCOUNTS_KEY = "zenops_demo_auth_accounts_v1";
const SESSION_KEY = "zenops_demo_auth_session_v1";
const RESET_KEY = "zenops_demo_auth_reset_v1";
const SIGNUP_OTP_KEY = "zenops_demo_auth_signup_otp_v1";
const LOCK_KEY = "zenops_demo_auth_locks_v1";

/**
 * Seeded demo accounts (pre-hashed at runtime with salted SHA-256 — never persisted as plain text).
 * `password` is kept only in-memory for the UI one-click demo fill hint.
 */
export const DEMO_ACCOUNTS = [
  {
    userId: "usr-17",
    role: "Admin",
    label: "Platform Admin",
    name: "Karthik Narayanan",
    email: "admin@zendev.example",
    password: "ZenOps@2026",
  },
  {
    userId: "usr-04",
    role: "Incident Manager",
    label: "Incident Manager",
    name: "Neha Sharma",
    email: "im@zendev.example",
    password: "ZenOps@2026",
  },
  {
    userId: "usr-07",
    role: "Major Incident Manager",
    label: "Major Incident Manager",
    name: "Vikramaditya Rao",
    email: "mim@zendev.example",
    password: "ZenOps@2026",
  },
  {
    userId: "usr-08",
    role: "Resolver",
    label: "Resolver Engineer",
    name: "Arjun Venkatesh",
    email: "resolver@zendev.example",
    password: "ZenOps@2026",
  },
  {
    userId: "usr-05",
    role: "Service Desk Agent",
    label: "Service Desk Agent",
    name: "Pooja Menon",
    email: "agent@zendev.example",
    password: "ZenOps@2026",
  },
  {
    userId: "usr-01",
    role: "Requester",
    label: "Requester (Portal)",
    name: "Ananya Iyer",
    email: "requester@zendev.example",
    password: "ZenOps@2026",
  },
];

export function evaluatePasswordStrength(password = "") {
  const rules = [
    { id: "len", label: "At least 8 characters", met: password.length >= 8 },
    { id: "upper", label: "One uppercase letter", met: /[A-Z]/.test(password) },
    { id: "lower", label: "One lowercase letter", met: /[a-z]/.test(password) },
    { id: "num", label: "One number", met: /\d/.test(password) },
    { id: "special", label: "One special character", met: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = rules.filter((r) => r.met).length;
  const label =
    score === 0 ? "Enter a password" : score <= 2 ? "Weak" : score <= 3 ? "Fair" : score === 4 ? "Good" : "Strong";
  return { score, max: rules.length, label, rules, isValid: score >= 4 && password.length >= 8 };
}

function readJson(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function ensureStoredAccounts() {
  const raw = readJson(ACCOUNTS_KEY, null);
  if (!Array.isArray(raw) || raw.length === 0) {
    const seeded = DEMO_ACCOUNTS.map(({ password, ...rest }) => ({
      ...rest,
      passwordHash: createSaltedPasswordHash(password),
      verified: true,
      approvalStatus: APPROVAL_STATUSES.APPROVED,
      enabled: true,
    }));
    writeJson(ACCOUNTS_KEY, seeded);
    return seeded;
  }

  // Migrate any plain-text stored passwords immediately (existing accounts default to verified, approved, enabled)
  const { accounts: migrated, changed } = migrateAccountsToHashed(raw);

  // Ensure all default demo accounts exist in the hashed store
  const byEmail = new Map(migrated.map((a) => [a.email.toLowerCase(), a]));
  let added = false;
  for (const demo of DEMO_ACCOUNTS) {
    const key = demo.email.toLowerCase();
    if (!byEmail.has(key)) {
      const { password, ...rest } = demo;
      byEmail.set(key, {
        ...rest,
        passwordHash: createSaltedPasswordHash(password),
        verified: true,
        approvalStatus: APPROVAL_STATUSES.APPROVED,
        enabled: true,
      });
      added = true;
    }
  }
  const finalList = Array.from(byEmail.values());
  if (changed || added) {
    writeJson(ACCOUNTS_KEY, finalList);
  }
  return finalList;
}

export function getAllAccounts() {
  return ensureStoredAccounts();
}

export function verifyDemoCredentials(email, password) {
  const normalized = String(email || "").trim().toLowerCase();
  const locks = readJson(LOCK_KEY, {});
  const lockStatus = getLoginLockStatus(locks, normalized);
  if (lockStatus.locked) {
    const mins = Math.ceil(lockStatus.remainingMs / 60_000);
    return {
      ok: false,
      locked: true,
      error: `Account temporarily locked after 5 failed attempts. Try again in ${mins} minute(s).`,
    };
  }

  const account = getAllAccounts().find((a) => a.email.toLowerCase() === normalized);
  const valid = account && verifySaltedPasswordHash(password, account.passwordHash);
  if (!valid) {
    const res = recordLoginFailure(locks, normalized);
    writeJson(LOCK_KEY, res.lockMap);
    if (res.locked) {
      return {
        ok: false,
        locked: true,
        error: "Account locked for 5 minutes after 5 failed login attempts.",
      };
    }
    const left = Math.max(0, 5 - res.attempts);
    return {
      ok: false,
      error: account
        ? `Incorrect password. ${left} attempt(s) remaining before lockout.`
        : `Invalid email or password. ${left} attempt(s) remaining before lockout.`,
    };
  }

  if (!isAccountEnabled(account)) {
    return {
      ok: false,
      disabled: true,
      email: account.email,
      error: "Your account has been disabled by an Admin.",
    };
  }

  if (!isAccountVerified(account)) {
    return {
      ok: false,
      unverified: true,
      email: account.email,
      error: "Please verify your email address before signing in.",
    };
  }

  if (!isAccountApproved(account)) {
    const rejected = account.approvalStatus === APPROVAL_STATUSES.REJECTED;
    return {
      ok: false,
      pendingApproval: !rejected,
      rejected,
      email: account.email,
      error: rejected
        ? "Your signup request was rejected by an Admin."
        : "Your account is waiting for Admin approval.",
    };
  }

  writeJson(LOCK_KEY, clearLoginFailures(locks, normalized));
  const { passwordHash, ...safeAccount } = account;
  return { ok: true, account: safeAccount };
}

export function registerDemoAccount({ name, email, department, phone = "", password, acceptedTerms = false }) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!isAllowedSignupEmail(normalized)) {
    return {
      ok: false,
      error: `Please use your company email ending in @${ALLOWED_SIGNUP_EMAIL_DOMAIN}.`,
    };
  }
  const dept = String(department || "").trim();
  if (!dept) {
    return { ok: false, error: "Please select your department." };
  }
  if (!acceptedTerms) {
    return { ok: false, error: "Please accept the Terms to create an account." };
  }
  const existingList = getAllAccounts();
  if (existingList.some((a) => a.email.toLowerCase() === normalized)) {
    return { ok: false, error: "An account with this work email already exists." };
  }
  const newAccount = {
    userId: `usr-ext-${Date.now()}`,
    role: "Requester", // Always Requester for self-service signups
    label: "Requester (Portal)",
    name: String(name || "").trim(),
    email: normalized,
    department: dept,
    phone: String(phone || "").trim(),
    acceptedTerms: true,
    verified: false,
    approvalStatus: APPROVAL_STATUSES.PENDING,
    enabled: true,
    passwordHash: createSaltedPasswordHash(password),
    createdAt: new Date().toISOString(),
  };
  writeJson(ACCOUNTS_KEY, [...existingList, newAccount]);
  const verification = startSignupVerification(normalized);
  const { passwordHash, ...safeAccount } = newAccount;
  return { ok: true, account: safeAccount, verification };
}

export function startSignupVerification(email) {
  const normalized = String(email || "").trim().toLowerCase();
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const record = createSignupOtpRecord(normalized, otp);
  writeJson(SIGNUP_OTP_KEY, record);
  return { email: record.email, otp, purpose: record.purpose, expiresAt: record.expiresAt };
}

export function getSignupOtpState() {
  return readJson(SIGNUP_OTP_KEY, null);
}

export function verifySignupOtp(code) {
  const record = getSignupOtpState();
  const res = verifySignupOtpRecord(record, code);
  if (!res.ok) {
    if (res.record) writeJson(SIGNUP_OTP_KEY, res.record);
    return res;
  }

  const accounts = getAllAccounts();
  const normalized = res.record.email.toLowerCase();
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === normalized);
  if (idx < 0) {
    return { ok: false, error: "Account not found. Please sign up again." };
  }
  accounts[idx] = { ...accounts[idx], verified: true };
  writeJson(ACCOUNTS_KEY, accounts);

  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(SIGNUP_OTP_KEY);
    } catch {
      // ignore
    }
  }
  const { passwordHash, ...safeAccount } = accounts[idx];
  return { ok: true, account: safeAccount };
}

export function updateAccountProfile({ email, name, phone = "", department = "" }) {
  const accounts = getAllAccounts();
  const normalized = String(email || "").trim().toLowerCase();
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === normalized);
  if (idx < 0) return { ok: false, error: "Account not found." };
  const cleanName = String(name || "").trim();
  if (!cleanName) return { ok: false, error: "Name cannot be empty." };
  const cleanDept = String(department || "").trim();
  const cleanPhone = String(phone || "").trim();

  const prev = {
    name: accounts[idx].name,
    phone: accounts[idx].phone || "",
    department: accounts[idx].department || "",
  };
  accounts[idx] = {
    ...accounts[idx],
    name: cleanName,
    phone: cleanPhone,
    department: cleanDept,
  };
  writeJson(ACCOUNTS_KEY, accounts);

  const session = readJson(SESSION_KEY, null);
  if (session && session.email.toLowerCase() === normalized) {
    writeJson(SESSION_KEY, { ...session, name: cleanName });
  }
  const { passwordHash, ...safeAccount } = accounts[idx];
  return { ok: true, account: safeAccount, prev };
}

export function changeAccountPassword({ email, currentPassword, newPassword }) {
  const accounts = getAllAccounts();
  const normalized = String(email || "").trim().toLowerCase();
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === normalized);
  if (idx < 0) return { ok: false, error: "Account not found." };
  if (!verifySaltedPasswordHash(currentPassword, accounts[idx].passwordHash)) {
    return { ok: false, error: "Current password is incorrect." };
  }
  const strength = evaluatePasswordStrength(newPassword);
  if (!strength.isValid) {
    return { ok: false, error: "New password must meet at least 4 rules including 8+ characters." };
  }
  accounts[idx] = {
    ...accounts[idx],
    passwordHash: createSaltedPasswordHash(newPassword),
  };
  writeJson(ACCOUNTS_KEY, accounts);
  return { ok: true };
}

export function extendAuthSession() {
  const session = readJson(SESSION_KEY, null);
  if (!session || !session.email) return null;
  const expiresAt = Date.now() + (session.remember ? 30 : 1) * 86400_000;
  const next = { ...session, expiresAt };
  writeJson(SESSION_KEY, next);
  return next;
}

export function saveAuthSession(account, remember = false) {
  const expiresAt = Date.now() + (remember ? 30 : 1) * 86400_000;
  writeJson(SESSION_KEY, {
    userId: account.userId || "usr-01",
    email: account.email,
    name: account.name,
    role: account.role,
    remember: Boolean(remember),
    expiresAt,
  });
}

export function listSafeAccounts() {
  return getAllAccounts().map(({ passwordHash, ...rest }) => rest);
}

export function approveAccount(email) {
  const accounts = getAllAccounts();
  const normalized = String(email || "").trim().toLowerCase();
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === normalized);
  if (idx < 0) return { ok: false, error: "Account not found." };
  const prev = accounts[idx].approvalStatus || APPROVAL_STATUSES.APPROVED;
  accounts[idx] = { ...accounts[idx], approvalStatus: APPROVAL_STATUSES.APPROVED };
  writeJson(ACCOUNTS_KEY, accounts);
  const { passwordHash, ...safeAccount } = accounts[idx];
  return { ok: true, account: safeAccount, oldValue: prev, newValue: APPROVAL_STATUSES.APPROVED };
}

export function rejectAccount(email) {
  const accounts = getAllAccounts();
  const normalized = String(email || "").trim().toLowerCase();
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === normalized);
  if (idx < 0) return { ok: false, error: "Account not found." };
  const prev = accounts[idx].approvalStatus || APPROVAL_STATUSES.APPROVED;
  accounts[idx] = { ...accounts[idx], approvalStatus: APPROVAL_STATUSES.REJECTED };
  writeJson(ACCOUNTS_KEY, accounts);
  const { passwordHash, ...safeAccount } = accounts[idx];
  return { ok: true, account: safeAccount, oldValue: prev, newValue: APPROVAL_STATUSES.REJECTED };
}

export function updateAccountRole(email, nextRole) {
  const accounts = getAllAccounts();
  const normalized = String(email || "").trim().toLowerCase();
  const guard = canUpdateAccountRole(accounts, normalized, nextRole);
  if (!guard.ok) return guard;
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === normalized);
  const prev = accounts[idx].role;
  accounts[idx] = { ...accounts[idx], role: nextRole, label: nextRole };
  writeJson(ACCOUNTS_KEY, accounts);
  const { passwordHash, ...safeAccount } = accounts[idx];
  return { ok: true, account: safeAccount, oldValue: prev, newValue: nextRole };
}

export function setAccountEnabled(email, enabled) {
  const accounts = getAllAccounts();
  const normalized = String(email || "").trim().toLowerCase();
  if (!enabled) {
    const guard = canDisableAccount(accounts, normalized);
    if (!guard.ok) return guard;
  }
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === normalized);
  if (idx < 0) return { ok: false, error: "Account not found." };
  const prev = accounts[idx].enabled !== false ? "enabled" : "disabled";
  accounts[idx] = { ...accounts[idx], enabled: Boolean(enabled) };
  writeJson(ACCOUNTS_KEY, accounts);
  const { passwordHash, ...safeAccount } = accounts[idx];
  return {
    ok: true,
    account: safeAccount,
    oldValue: prev,
    newValue: enabled ? "enabled" : "disabled",
  };
}

export function getAuthSession() {
  const session = readJson(SESSION_KEY, null);
  if (!session || !session.email) return null;
  if (session.expiresAt && Date.now() > session.expiresAt) {
    clearAuthSession();
    return null;
  }
  // If an Admin disabled or rejected the account, sign out immediately
  const acct = getAllAccounts().find((a) => a.email.toLowerCase() === session.email.toLowerCase());
  if (acct && (!isAccountEnabled(acct) || !isAccountApproved(acct))) {
    clearAuthSession();
    return null;
  }
  return acct ? { ...session, name: acct.name, role: acct.role } : session;
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function startPasswordReset(email) {
  const normalized = String(email || "").trim().toLowerCase();
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const record = createResetRecord(normalized, otp);
  writeJson(RESET_KEY, record);
  return { email: record.email, otp, expiresAt: record.expiresAt };
}

export function getResetState() {
  return readJson(RESET_KEY, null);
}

export function canResetPasswordNow() {
  return canAccessResetPassword(getResetState());
}

export function verifyDemoOtp(code) {
  const record = getResetState();
  const res = verifyResetOtpRecord(record, code);
  if (res.record) {
    writeJson(RESET_KEY, res.record);
  }
  return res;
}

export function completePasswordReset(newPassword) {
  const state = getResetState();
  if (!canAccessResetPassword(state)) {
    return { ok: false, error: "Please verify your OTP before resetting your password." };
  }
  const accounts = getAllAccounts();
  const normalized = state.email.toLowerCase();
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === normalized);
  const newHash = createSaltedPasswordHash(newPassword);

  if (idx >= 0) {
    accounts[idx] = { ...accounts[idx], passwordHash: newHash };
  } else {
    accounts.push({
      userId: `usr-ext-${Date.now()}`,
      role: "Requester",
      label: "Requester (Portal)",
      name: normalized.split("@")[0],
      email: normalized,
      passwordHash: newHash,
    });
  }
  writeJson(ACCOUNTS_KEY, accounts);
  // One-use: remove reset record immediately after successful reset
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(RESET_KEY);
    } catch {
      // ignore
    }
  }
  return { ok: true, email: normalized };
}
