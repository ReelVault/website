import { cn } from "cn";
import { Search, X } from "lucide-react";
import type { ChangeEvent, Ref } from "react";

import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { m } from "@/paraglide/messages";

/** The one search field: icon, text, optional busy spinner and clear button. */
export function SearchInput({
	value,
	onChange,
	placeholder = m.web_search_titles(),
	ariaLabel = m.web_search_library_aria(),
	id,
	autoFocus,
	isBusy = false,
	tone = "primary",
	showClear = true,
	className,
	inputRef,
	clearAriaLabel = m.components_search_clear(),
	onClear,
}: {
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
	ariaLabel?: string;
	id?: string;
	autoFocus?: boolean;
	/** Shows a spinner in place of the clear button while results load. */
	isBusy?: boolean;
	/** Primary icon on catalog surfaces, muted inside admin filter bars. */
	tone?: "primary" | "muted";
	showClear?: boolean;
	className?: string;
	inputRef?: Ref<HTMLInputElement>;
	clearAriaLabel?: string;
	onClear?: () => void;
}) {
	const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
		onChange(event.target.value);
	};

	return (
		<InputGroup className={className}>
			<InputGroupAddon>
				<Search className={cn("size-4", tone === "primary" ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
			</InputGroupAddon>
			<InputGroupInput
				ref={inputRef}
				id={id}
				name="catalog-search"
				autoComplete="off"
				autoFocus={autoFocus}
				aria-label={ariaLabel}
				type="text"
				inputMode="search"
				enterKeyHint="search"
				placeholder={placeholder}
				value={value}
				onChange={handleChange}
			/>
			{showClear && (isBusy || value) && (
				<InputGroupAddon align="inline-end">
					{isBusy ? (
						<Spinner aria-label={m.components_search_loading()} />
					) : (
						<InputGroupButton
							size="icon-sm"
							aria-label={clearAriaLabel}
							onClick={() => {
								onChange("");
								onClear?.();
							}}
						>
							<X aria-hidden="true" />
						</InputGroupButton>
					)}
				</InputGroupAddon>
			)}
		</InputGroup>
	);
}
