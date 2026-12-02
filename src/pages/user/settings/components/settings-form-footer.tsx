import type { ReactNode } from "react";

export function SettingsFormFooter({ children }: { children: ReactNode }) {
	return <div className="border-border mt-12 flex flex-col gap-3 border-t pt-8 sm:flex-row sm:items-center sm:justify-end">{children}</div>;
}
