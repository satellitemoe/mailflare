"use client";

import { useSyncExternalStore } from "react";
import { useLanguage } from "@/components/language-provider";
import type { TranslationKey } from "@/lib/i18n/types";
import { Select } from "@/design-system";
import { isMessageListDensity, useMessageListDensity } from "@/components/messages/message-list-density";
import {
	isThemePreference,
	readThemePreference,
	saveThemePreference,
	THEME_CHANGED_EVENT,
	type ThemePreference,
} from "@/components/theme-utils";

const OPTIONS: { value: ThemePreference; labelKey: TranslationKey }[] = [
	{ value: "system", labelKey: "settings.theme.system" },
	{ value: "light", labelKey: "settings.theme.light" },
	{ value: "dark", labelKey: "settings.theme.dark" },
];

function subscribeThemePreference(onChange: () => void) {
	window.addEventListener(THEME_CHANGED_EVENT, onChange);
	return () => window.removeEventListener(THEME_CHANGED_EVENT, onChange);
}

const serverThemePreference = (): ThemePreference => "system";

export function AppearanceSettings() {
	const { t } = useLanguage();
	const preference = useSyncExternalStore(subscribeThemePreference, readThemePreference, serverThemePreference);
	const [density, setDensity] = useMessageListDensity();

	return (
		<div className="space-y-3">
			<label className="flex items-start gap-3 rounded-xl bg-neutral-50 p-4">
				<span className="flex-1">
					<span className="block text-sm font-medium text-neutral-900">{t("settings.theme.label")}</span>
					<span className="mt-1 block text-sm text-neutral-500">{t("settings.theme.description")}</span>
				</span>
				<Select
					value={preference}
					aria-label={t("settings.theme.label")}
					className="py-1.5 text-sm text-neutral-900"
					onChange={(event) => {
						const next = event.target.value;
						if (!isThemePreference(next)) return;
						saveThemePreference(next);
					}}
				>
					{OPTIONS.map((option) => <option key={option.value} value={option.value}>{t(option.labelKey)}</option>)}
				</Select>
			</label>
			<label className="flex items-start gap-3 rounded-xl bg-neutral-50 p-4">
				<span className="flex-1">
					<span className="block text-sm font-medium text-neutral-900">{t("settings.listDensity.label")}</span>
					<span className="mt-1 block text-sm text-neutral-500">{t("settings.listDensity.description")}</span>
				</span>
				<Select
					value={density}
					aria-label={t("settings.listDensity.label")}
					className="py-1.5 text-sm text-neutral-900"
					onChange={(event) => {
						const next = event.target.value;
						if (isMessageListDensity(next)) setDensity(next);
					}}
				>
					<option value="default">{t("settings.listDensity.default")}</option>
					<option value="compact">{t("settings.listDensity.compact")}</option>
					<option value="extra-compact">{t("settings.listDensity.extraCompact")}</option>
				</Select>
			</label>
		</div>
	);
}
