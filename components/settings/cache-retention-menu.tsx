"use client";

import type { CacheRetention } from "@earendil-works/pi-ai";
import { useT } from "@/components/i18n";
import { DEFAULT_LOCALE, translate, type Locale, type MessageKey } from "@/src/core";

const OPTIONS: readonly {
	value: CacheRetention | undefined;
	compact: MessageKey;
	label: MessageKey;
	description: MessageKey;
}[] = [
	{ value: undefined, compact: "settings.cache.defaultCompact", label: "settings.cache.defaultLabel", description: "settings.cache.defaultDescription" },
	{ value: "none", compact: "settings.cache.noneCompact", label: "settings.cache.noneLabel", description: "settings.cache.noneDescription" },
	{ value: "short", compact: "settings.cache.shortCompact", label: "settings.cache.shortLabel", description: "settings.cache.shortDescription" },
	{ value: "long", compact: "settings.cache.longCompact", label: "settings.cache.longLabel", description: "settings.cache.longDescription" },
];

/** The trigger's text ("Cache: short"). Pure — exported for tests. */
export function cacheRetentionLabel(value: CacheRetention | undefined, locale: Locale = DEFAULT_LOCALE): string {
	const option = OPTIONS.find((candidate) => candidate.value === value)!;
	return translate(locale, "settings.cache.compact", { value: translate(locale, option.compact) });
}

export function CacheRetentionMenu({ value, onPick }: {
	value: CacheRetention | undefined;
	onPick: (value: CacheRetention | undefined) => void;
}) {
	const t = useT();
	return <>
		<div className="border-b border-border px-2 pb-2">
			<p className="text-card-foreground">{t("settings.cache.title")}</p>
			<p className="mt-1 text-muted-foreground">{t("settings.cache.hint")}</p>
		</div>
		{OPTIONS.map((option) => <button
			key={option.value ?? "default"}
			type="button"
			data-testid={`cache-retention-option-${option.value ?? "default"}`}
			aria-pressed={value === option.value}
			onClick={() => onPick(option.value)}
			className={`rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted ${value === option.value ? "bg-muted/60" : ""}`}
		>
			<span className="flex justify-between gap-2 text-card-foreground"><span>{t(option.label)}</span>{value === option.value && <span aria-hidden>✓</span>}</span>
			<span className="mt-1 block text-muted-foreground">{t(option.description)}</span>
		</button>)}
	</>;
}
