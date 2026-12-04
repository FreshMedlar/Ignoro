import type { Metadata } from "next";
import { JetBrains_Mono, Source_Sans_3 } from "next/font/google";
import { connection } from "next/server";
import "katex/dist/katex.min.css";
import "./globals.css";
import { AppShell, SidebarProvider } from "@/components/sidebar";
import { ActivityProvider } from "@/components/activity-dock";
import { ServerEventsProvider } from "@/components/server-events";
import { AppearanceProvider } from "@/components/settings/appearance";
import { LocaleProvider } from "@/components/i18n";
import { LanguageGate } from "@/components/language-gate";
import UpdateBanner from "@/components/update-banner";
import { PluginsProvider } from "@/components/plugins";
import { readBoot } from "@/src/server";

// Chrome = JetBrains Mono, teaching prose = Source Sans 3, titles = CMU
// Serif (the bundled lh-cmu @font-face in globals.css — no CDN).
const ui = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });
const prose = Source_Sans_3({ subsets: ["latin"], variable: "--font-sans3" });

export const metadata: Metadata = {
	title: "Ignoro",
	description: "Ignoro — a teacher agent with a memory: adaptive sessions, practice, and a knowledge graph of what you know.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
	// The theme AND the UI language are server-rendered — the theme's class and
	// its color variables, <html lang> — so no first frame ever shows the wrong
	// theme or announces the wrong language. connection(): the record and the
	// theme files are per-machine disk state — without it a prerendered route
	// (settings) would bake the BUILD machine's record.
	await connection();
	const { appearance, theme, vars, locale, firstRun } = readBoot();
	return (
		<html
			lang={locale}
			className={`${theme.mode} ${ui.variable} ${prose.variable}`}
			style={vars as React.CSSProperties}
			suppressHydrationWarning
		>
			<body className="min-h-dvh antialiased">
				{/* The notification channel rides OUTSIDE everything: sidebar, dock,
					 and pages all subscribe as the polls retire (push S3, 2026-10-02). */}
				<ServerEventsProvider>
					<PluginsProvider>
						<LocaleProvider initialLocale={locale}>
							<AppearanceProvider initialAppearance={appearance} initialTheme={theme}>
								<SidebarProvider>
									<ActivityProvider>
										<AppShell>
											{/* First run: the language choice precedes everything else. It
											    renders INSIDE the shell because its dialog registers on the
											    shell's interaction-layers stack; outside it the hook throws
											    and a fresh install gets a 500 instead of the app. */}
											{firstRun && <LanguageGate />}
											{children}
										</AppShell>
									</ActivityProvider>
								</SidebarProvider>
							</AppearanceProvider>
						</LocaleProvider>
					</PluginsProvider>
				</ServerEventsProvider>
				{/* Auto-update banner (Wave C): fixed card, Electron-only pushes. */}
				<UpdateBanner />
			</body>
		</html>
	);
}
