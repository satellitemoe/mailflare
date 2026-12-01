import assert from "node:assert/strict";
import test from "node:test";
import { loadApp } from "./helpers/real-db.mjs";

const { app, newDatabase } = await loadApp("license-bypass", `
	export { getLicenseStatus, getLicenseEntitlements, activateLicense, validateLicense, deactivateLicense } from "./src/lib/licenses/service.ts";
	export { isLicenseBypassEnabled } from "./src/lib/licenses/bypass.ts";
	export { isTeamMailboxSharingEnabled } from "./src/lib/mailboxes/access-utils.ts";
	export { getAccountSeatError } from "./src/lib/licenses/seats.ts";
	export { getMailboxAccessLevel } from "./src/lib/mailboxes/access.ts";
`);

const expectedStatus = {
	plan: "team",
	state: "active",
	features: ["*"],
	seatLimit: null,
	instanceId: "00000000-0000-4000-8000-000000000001",
	instanceUrl: null,
	active: true,
	activatedAt: null,
	validatedAt: null,
};

test("only the exact string true enables the bypass", () => {
	for (const value of [undefined, "false", "TRUE", "True", "1", "yes", ""]) {
		assert.equal(app.isLicenseBypassEnabled({ MAILFLARE_LICENSE_BYPASS: value }), false, String(value));
	}
	assert.equal(app.isLicenseBypassEnabled({ MAILFLARE_LICENSE_BYPASS: "true" }), true);
});

test("status, entitlements and license actions bypass database and Paymug", async (t) => {
	const env = Object.defineProperty({}, "DB", { get() { throw new Error("D1 must not be accessed"); } });
	env.MAILFLARE_LICENSE_BYPASS = "true";
	const realFetch = globalThis.fetch;
	let requests = 0;
	globalThis.fetch = async () => { requests++; throw new Error("Paymug must not be called"); };
	t.after(() => { globalThis.fetch = realFetch; });

	assert.deepEqual(await app.getLicenseStatus(env), expectedStatus);
	assert.deepEqual(await app.getLicenseEntitlements(env), {
		plan: "team",
		canCustomizeBranding: true,
		canManageAccounts: true,
		canShareMailboxes: true,
		accountSeatLimit: null,
		canForwardEmail: true,
	});
	assert.equal(await app.getAccountSeatError(env), null);
	assert.deepEqual(await app.activateLicense(env, "ignored", "https://local.test", "pro"), expectedStatus);
	assert.deepEqual(await app.validateLicense(env, "ignored", "https://local.test"), expectedStatus);
	assert.deepEqual(await app.deactivateLicense(env), expectedStatus);
	assert.equal(requests, 0);
});

test("bypass unlocks shared mailbox access while preserving user permissions", async (t) => {
	const { env } = await newDatabase(t, `
		INSERT INTO users (id, email, password_hash, name, role, created_at) VALUES
			('admin', 'admin@example.com', 'hash', 'Admin', 'admin', 1),
			('delegate', 'delegate@example.com', 'hash', 'Delegate', 'user', 1);
		INSERT INTO domains (id, user_id, hostname, zone_id, status, created_at) VALUES ('domain-1', 'admin', 'example.com', 'zone-1', 'active', 1);
		INSERT INTO mailboxes (id, user_id, domain_id, local_part, type, created_at) VALUES ('mb-team', 'admin', 'domain-1', 'team', 'shared', 1);
		INSERT INTO mailbox_access (id, mailbox_id, user_id, permission, created_at) VALUES ('grant-1', 'mb-team', 'delegate', 'read_only', 1);
		INSERT INTO license_settings (id, instance_id, plan, state, updated_at) VALUES ('default', 'real-instance', 'community', 'inactive', 1);
	`);
	env.MAILFLARE_LICENSE_BYPASS = "true";
	const access = await app.getMailboxAccessLevel(app.getDb(env), { id: "delegate", role: "user" }, "mb-team");
	assert.equal(access?.canRead, true);
	assert.equal(access?.canManage, false);
});

test("license actions leave persisted data intact and disabling bypass restores its real status", async (t) => {
	const { env, sqlite } = await newDatabase(t, `
		INSERT INTO license_settings (id, instance_id, instance_url, license_key_hash, plan, state, features, seat_limit, activated_at, validated_at, updated_at)
		VALUES ('default', 'real-instance', 'https://real.test', 'real-hash', 'pro', 'active', '["branding"]', 7, 100, 200, 300);
	`);
	const before = sqlite.prepare("SELECT * FROM license_settings WHERE id = 'default'").get();
	env.MAILFLARE_LICENSE_BYPASS = "true";
	assert.equal(await app.isTeamMailboxSharingEnabled(app.getDb(env)), true);
	await app.activateLicense(env, "fake", "https://local.test", "team");
	await app.validateLicense(env, "fake", "https://local.test");
	await app.deactivateLicense(env);
	assert.deepEqual(sqlite.prepare("SELECT * FROM license_settings WHERE id = 'default'").get(), before);

	env.MAILFLARE_LICENSE_BYPASS = "false";
	assert.deepEqual(await app.getLicenseStatus(env), {
		plan: "pro", state: "active", features: ["branding"], seatLimit: 7,
		instanceId: "real-instance", instanceUrl: "https://real.test", active: true,
		activatedAt: new Date(100_000), validatedAt: new Date(200_000),
	});
	assert.equal(await app.isTeamMailboxSharingEnabled(app.getDb(env)), false);
	assert.deepEqual(sqlite.prepare("SELECT * FROM license_settings WHERE id = 'default'").get(), before);
});
