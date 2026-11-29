import { Search, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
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
		<InputGroup className="sm:max-w-sm">
			<InputGroupAddon>
				<Search className="text-primary size-4" aria-hidden="true" />
			</InputGroupAddon>
			<InputGroupInput
				ref={inputRef}
				id="user-settings-search"
				type="text"
				inputMode="search"
				autoComplete="off"
				aria-label={m.user_settings_search_aria()}
				placeholder={m.user_settings_search_placeholder()}
				value={value}
				onChange={(event) => onChange(event.target.value)}
			/>
			{value !== "" && (
				<InputGroupAddon align="inline-end">
					<InputGroupButton
						size="icon-sm"
						aria-label={m.user_settings_search_clear()}
						onClick={() => {
							onChange("");
							inputRef.current?.focus();
						}}
					>
						<X aria-hidden="true" />
					</InputGroupButton>
				</InputGroupAddon>
			)}
		</InputGroup>
	);
}
