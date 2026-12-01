import type { LicenseStatus } from "./types";

const DEVELOPMENT_INSTANCE_ID = "00000000-0000-4000-8000-000000000001";
const bypassDatabases = new WeakSet<object>();

export function isLicenseBypassEnabled(env: Pick<CloudflareEnv, "MAILFLARE_LICENSE_BYPASS">): boolean {
	return env.MAILFLARE_LICENSE_BYPASS === "true";
}

export function getLicenseBypassStatus(): LicenseStatus {
	return {
		plan: "team",
		state: "active",
		features: ["*"],
		seatLimit: null,
		instanceId: DEVELOPMENT_INSTANCE_ID,
		instanceUrl: null,
		active: true,
		activatedAt: null,
		validatedAt: null,
	};
}

/** Mark a request-local database handle so low-level mailbox authorization can honor the env flag. */
export function markLicenseBypassDatabase<T extends object>(db: T, enabled: boolean): T {
	if (enabled) bypassDatabases.add(db);
	return db;
}

export function isLicenseBypassDatabase(db: object): boolean {
	return bypassDatabases.has(db);
}
