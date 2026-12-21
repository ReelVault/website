import { cn } from "cn";
import { Check, Languages } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { m } from "@/paraglide/messages";
import { getAppLocale, setAppLocale } from "@/utils/locale";
import { SUPPORTED_LOCALES } from "@/utils/locales";

export function NavbarLocaleSwitcher() {
	const current = getAppLocale();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				aria-label={m.navbar_language()}
				render={<Button variant="ghost" size="icon" />}
				className="flex shrink-0 items-center justify-center"
			>
				<Languages className="size-5" aria-hidden="true" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				{SUPPORTED_LOCALES.map((locale) => {
					const Icon = locale.icon;

					return (
						<DropdownMenuItem key={locale.code} disabled={locale.code === current} onClick={() => setAppLocale(locale.code)}>
							<Icon />
							{locale.label}
						</DropdownMenuItem>
					);
				})}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** Locale choices inside the mobile navigation sheet, below xl where the navbar icon is hidden. */
export function NavbarMobileLocaleSwitcher() {
	const current = getAppLocale();

	return (
		<div className="border-border/60 mt-1 flex flex-col gap-1 border-t px-4 pt-3">
			<fieldset className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
				<legend className="text-muted-foreground flex items-center gap-2 px-3 pb-1 text-xs font-semibold tracking-wider uppercase">
					<Languages className="size-4" aria-hidden="true" />
					{m.navbar_language()}
				</legend>
				<div className="grid grid-cols-2 gap-1">
					{SUPPORTED_LOCALES.map((locale) => {
						const Icon = locale.icon;
						const isCurrent = locale.code === current;

						return (
							<button
								key={locale.code}
								type="button"
								aria-pressed={isCurrent}
								onClick={() => setAppLocale(locale.code)}
								className={cn(
									"hover:bg-muted/50 flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm transition-colors",
									isCurrent ? "bg-muted/60 text-foreground font-semibold" : "text-muted-foreground hover:text-foreground",
								)}
							>
								<Icon className="h-3.5 w-5 shrink-0 rounded-[2px]" aria-hidden="true" />
								<span className="truncate">{locale.label}</span>
								{isCurrent && <Check className="text-primary ml-auto size-4 shrink-0" aria-hidden="true" />}
							</button>
						);
					})}
				</div>
			</fieldset>
		</div>
	);
}
