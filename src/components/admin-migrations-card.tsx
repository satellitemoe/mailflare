"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CircleX, Database } from "@/components/icons";
import { useLanguage } from "@/components/language-provider";
import { Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/design-system";
import { applyDatabaseMigrations, getMigrationStatus } from "./admin-migrations-card-utils";
import type { MigrationStatusResponse } from "./admin-migrations-card-types";

export function AdminMigrationsCard() {
	const { t } = useLanguage();
	const [error, setError] = useState("");
	const [status, setStatus] = useState<MigrationStatusResponse>();
	const [isChecking, setIsChecking] = useState(true);
	const [isMigrating, setIsMigrating] = useState(false);

	useEffect(() => {
		let active = true;
		getMigrationStatus()
			.then((nextStatus) => {
				if (active) setStatus(nextStatus);
			})
			.catch((statusError) => {
				if (active) setError(statusError instanceof Error ? statusError.message : t("update.migrationCheckFailed"));
			})
			.finally(() => {
				if (active) setIsChecking(false);
			});
		return () => { active = false; };
	}, [t]);

	async function handleMigrate() {
		setError("");
		setIsMigrating(true);
		try {
			setStatus(await applyDatabaseMigrations());
		} catch (migrationError) {
			setError(migrationError instanceof Error ? migrationError.message : t("update.migrateFailed"));
		} finally {
			setIsMigrating(false);
		}
	}

	return (
		<Card className="rounded-3xl border-0 bg-surface p-6">
			<CardHeader className="flex-row items-center gap-4 space-y-0 py-0">
				<div className="flex h-10 w-10 items-center justify-center rounded-full bg-warning-tint text-warning">
					<Database className="h-5 w-5" />
				</div>
				<div>
					<CardTitle className="text-base">{t("update.title")}</CardTitle>
					<p className="mt-1 text-sm text-fg-muted">{t("update.description")}</p>
				</div>
			</CardHeader>
			<CardContent className="space-y-5 pt-5">
				{isChecking && <Skeleton className="h-16 w-full rounded-2xl" />}
				{!isChecking && !!status?.pending.length && (
					<div className="flex items-center gap-3 rounded-2xl border border-line-subtle px-4 py-4">
						<Database className={`h-4 w-4 shrink-0 text-warning ${isMigrating ? "animate-pulse" : ""}`} />
						<p className="text-sm text-fg-body">{t("update.pendingMigrations", { count: status.pending.length })}</p>
						<Button type="button" variant="outline" size="sm" className="ml-auto shrink-0" onClick={handleMigrate} disabled={isMigrating}>
							{isMigrating ? t("update.updatingDatabase") : t("update.updateDatabase")}
						</Button>
					</div>
				)}
				{!isChecking && status?.ready && (
					<div className="flex items-center gap-3 rounded-2xl border border-line-subtle px-4 py-4">
						<CheckCircle2 className="h-4 w-4 shrink-0 text-success-accent" />
						<p className="text-sm text-fg-body">{t("update.databaseUpToDate")}</p>
					</div>
				)}
				{error && <p role="alert" className="text-sm text-danger">{error}</p>}
			</CardContent>
		</Card>
	);
}
