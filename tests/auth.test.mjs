import test from "node:test";
import assert from "node:assert/strict";
import {
  LOGIN_LOCK_MS,
  MAX_LOGIN_ATTEMPTS,
  MAX_OTP_ATTEMPTS,
  OTP_TTL_MS,
  canAccessResetPassword,
  clearLoginFailures,
  consumeResetRecord,
  createResetRecord,
  createSaltedPasswordHash,
  getLoginLockStatus,
  migrateAccountsToHashed,
  recordLoginFailure,
  verifyResetOtpRecord,
  verifySaltedPasswordHash,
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
