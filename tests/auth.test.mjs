import test from "node:test";
import assert from "node:assert/strict";
import {
  ALLOWED_SIGNUP_EMAIL_DOMAIN,
  APPROVAL_STATUSES,
  LOGIN_LOCK_MS,
  MAX_LOGIN_ATTEMPTS,
  MAX_OTP_ATTEMPTS,
  OTP_PURPOSES,
  OTP_TTL_MS,
  canAccessResetPassword,
  canDisableAccount,
  canUpdateAccountRole,
  clearLoginFailures,
  consumeResetRecord,
  countActiveAdmins,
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
} from "../src/lib/auth/authLogic.js";

test("salted password hashing never stores plain text and uses unique salts", () => {
  const h1 = createSaltedPasswordHash("ZenOps@2026");
  const h2 = createSaltedPasswordHash("ZenOps@2026");
  assert.ok(h1.startsWith("s256$"));
  assert.notEqual(h1, h2);
  assert.equal(h1.includes("ZenOps@2026"), false);
  assert.equal(verifySaltedPasswordHash("ZenOps@2026", h1), true);
  assert.equal(verifySaltedPasswordHash("WrongPass!1", h1), false);
});

test("migrateAccountsToHashed removes plain-text password and adds salted hash", () => {
  const legacy = [{ email: "user@zendev.example", role: "Requester", password: "OldPlainPassword1!" }];
  const { accounts, changed } = migrateAccountsToHashed(legacy);
  assert.equal(changed, true);
  assert.equal("password" in accounts[0], false);
  assert.equal(verifySaltedPasswordHash("OldPlainPassword1!", accounts[0].passwordHash), true);

  // Idempotent on second run
  const second = migrateAccountsToHashed(accounts);
  assert.equal(second.changed, false);
});

test("account locks for 5 minutes after 5 failed logins and clears on expiry/success", () => {
  const t0 = 1_700_000_000_000;
  let locks = {};
  for (let i = 1; i < MAX_LOGIN_ATTEMPTS; i++) {
    const res = recordLoginFailure(locks, "admin@zendev.example", t0);
    locks = res.lockMap;
    assert.equal(res.locked, false);
  }
  const lockedRes = recordLoginFailure(locks, "admin@zendev.example", t0);
  locks = lockedRes.lockMap;
  assert.equal(lockedRes.locked, true);
  assert.equal(getLoginLockStatus(locks, "admin@zendev.example", t0 + 60_000).locked, true);
  assert.equal(getLoginLockStatus(locks, "admin@zendev.example", t0 + LOGIN_LOCK_MS + 1).locked, false);

  const cleared = clearLoginFailures(locks, "admin@zendev.example");
  assert.equal(getLoginLockStatus(cleared, "admin@zendev.example", t0 + 1000).locked, false);
});

test("OTP expires in 5 minutes, enforces 5 attempts, is one-use, and blocks unverified reset", () => {
  const t0 = 1_700_000_000_000;
  let rec = createResetRecord("admin@zendev.example", "123456", t0);
  assert.equal(rec.expiresAt - t0, OTP_TTL_MS);
  assert.equal(canAccessResetPassword(rec, t0), false);

  // Expired after 5 minutes
  const expired = verifyResetOtpRecord(rec, "123456", t0 + OTP_TTL_MS + 1);
  assert.equal(expired.ok, false);

  // 5 wrong attempts block further verification
  let attRec = createResetRecord("admin@zendev.example", "654321", t0);
  for (let i = 0; i < MAX_OTP_ATTEMPTS; i++) {
    const bad = verifyResetOtpRecord(attRec, "000000", t0 + 1000);
    assert.equal(bad.ok, false);
    attRec = bad.record;
  }
  assert.equal(verifyResetOtpRecord(attRec, "654321", t0 + 2000).ok, false);

  // Valid verify -> allowed -> consumed -> blocked
  const okRes = verifyResetOtpRecord(rec, "123456", t0 + 1000);
  assert.equal(okRes.ok, true);
  assert.equal(canAccessResetPassword(okRes.record, t0 + 2000), true);
  const used = consumeResetRecord(okRes.record);
  assert.equal(canAccessResetPassword(used, t0 + 3000), false);
});

test("signup OTP and password-reset OTP are strictly separated by purpose", () => {
  const t0 = 1_700_000_000_000;
  const signupOtp = createSignupOtpRecord("new@zendev.example", "112233", t0);
  const resetOtp = createResetRecord("new@zendev.example", "445566", t0);

  assert.equal(signupOtp.purpose, OTP_PURPOSES.SIGNUP);
  assert.equal(resetOtp.purpose, OTP_PURPOSES.RESET);

  // Signup OTP must NOT verify password reset or unlock reset screen
  assert.equal(verifyResetOtpRecord(signupOtp, "112233", t0 + 1000).ok, false);
  assert.equal(canAccessResetPassword({ ...signupOtp, verified: true }, t0 + 1000), false);

  // Reset OTP must NOT verify signup
  assert.equal(verifySignupOtpRecord(resetOtp, "445566", t0 + 1000).ok, false);

  // Each works for its own purpose
  assert.equal(verifySignupOtpRecord(signupOtp, "112233", t0 + 1000).ok, true);
  assert.equal(verifyResetOtpRecord(resetOtp, "445566", t0 + 1000).ok, true);
});

test("isAccountVerified treats legacy/demo accounts as verified and blocks explicit false", () => {
  assert.equal(isAccountVerified({ email: "demo@zendev.example" }), true);
  assert.equal(isAccountVerified({ email: "demo@zendev.example", verified: true }), true);
  assert.equal(isAccountVerified({ email: "new@zendev.example", verified: false }), false);
  assert.equal(isAccountVerified(null), false);

  // Migration preserves explicit verified: false while defaulting legacy accounts to true
  const mixed = [
    { email: "old@zendev.example", role: "Requester", password: "OldPlainPassword1!" },
    { email: "pending@zendev.example", role: "Requester", passwordHash: createSaltedPasswordHash("Abc@1234"), verified: false },
  ];
  const { accounts, changed } = migrateAccountsToHashed(mixed);
  assert.equal(changed, true);
  assert.equal(accounts[0].verified, true);
  assert.equal(accounts[1].verified, false);
  assert.equal(migrateAccountsToHashed(accounts).changed, false);
});

test("isAllowedSignupEmail restricts new signups to configured company domain", () => {
  assert.equal(ALLOWED_SIGNUP_EMAIL_DOMAIN, "zendev.example");
  assert.equal(isAllowedSignupEmail("ananya@zendev.example"), true);
  assert.equal(isAllowedSignupEmail("ANANYA@ZENDEV.EXAMPLE"), true);
  assert.equal(isAllowedSignupEmail("ananya@gmail.com"), false);
  assert.equal(isAllowedSignupEmail("ananya@sub.zendev.example"), false);
  assert.equal(isAllowedSignupEmail("@zendev.example"), false);
});

test("approval/enabled defaults and last-active-Admin guards work correctly", () => {
  const hash = createSaltedPasswordHash("ZenOps@2026");
  const legacy = [{ email: "old@zendev.example", role: "Admin", password: "OldPassword1!" }];
  const { accounts: migrated } = migrateAccountsToHashed(legacy);
  assert.equal(migrated[0].verified, true);
  assert.equal(migrated[0].approvalStatus, APPROVAL_STATUSES.APPROVED);
  assert.equal(migrated[0].enabled, true);

  assert.equal(isAccountApproved({ approvalStatus: APPROVAL_STATUSES.PENDING }), false);
  assert.equal(isAccountApproved({ approvalStatus: APPROVAL_STATUSES.REJECTED }), false);
  assert.equal(isAccountApproved({ email: "demo@zendev.example" }), true);
  assert.equal(isAccountEnabled({ enabled: false }), false);
  assert.equal(isAccountEnabled({ email: "demo@zendev.example" }), true);

  const singleAdmin = [
    { email: "a1@zendev.example", role: "Admin", passwordHash: hash, verified: true, approvalStatus: "approved", enabled: true },
    { email: "r1@zendev.example", role: "Requester", passwordHash: hash, verified: true, approvalStatus: "approved", enabled: true },
  ];
  assert.equal(countActiveAdmins(singleAdmin), 1);
  assert.equal(canDisableAccount(singleAdmin, "a1@zendev.example").ok, false);
  assert.equal(canUpdateAccountRole(singleAdmin, "a1@zendev.example", "Requester").ok, false);
  assert.equal(canDisableAccount(singleAdmin, "r1@zendev.example").ok, true);

  const twoAdmins = [
    ...singleAdmin,
    { email: "a2@zendev.example", role: "Admin", passwordHash: hash, verified: true, approvalStatus: "approved", enabled: true },
  ];
  assert.equal(countActiveAdmins(twoAdmins), 2);
  assert.equal(canDisableAccount(twoAdmins, "a1@zendev.example").ok, true);
  assert.equal(canUpdateAccountRole(twoAdmins, "a1@zendev.example", "Resolver").ok, true);
});
