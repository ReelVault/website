import { useEffect, useRef } from "react";

import { SearchInput } from "@/components/search-input";
import { m } from "@/paraglide/messages";

/** User settings filter. `/` focuses it from anywhere on the page, Escape clears it. */
export function SettingsSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			const target = event.target;
			const isEditing =
				target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

			if (event.key === "/" && !isEditing && !event.altKey && !event.ctrlKey && !event.metaKey) {
				event.preventDefault();
				inputRef.current?.focus();

				return;
			}

			if (event.key === "Escape" && document.activeElement === inputRef.current) onChange("");
		};

		document.addEventListener("keydown", handleKeyDown);

		return () => document.removeEventListener("keydown", handleKeyDown);
	}, [onChange]);

	return (
		<SearchInput
			inputRef={inputRef}
			id="user-settings-search"
			value={value}
			onChange={onChange}
			ariaLabel={m.user_settings_search_aria()}
			placeholder={m.user_settings_search_placeholder()}
			clearAriaLabel={m.user_settings_search_clear()}
			onClear={() => inputRef.current?.focus()}
			className="sm:max-w-sm"
		/>
	);
}
