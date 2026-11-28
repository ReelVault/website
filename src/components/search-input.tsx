import { Search, X } from "lucide-react";
import type { ChangeEvent } from "react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { m } from "@/paraglide/messages";

/** The catalog search field (library toolbar, search page): icon, text, a busy spinner and a clear button. */
export function SearchInput({
	value,
	onChange,
	placeholder = m.web_search_titles(),
	ariaLabel = m.web_search_library_aria(),
	id,
	autoFocus,
	isBusy = false,
}: {
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
	ariaLabel?: string;
	id?: string;
	autoFocus?: boolean;
	/** Shows a spinner in place of the clear button while results load. */
	isBusy?: boolean;
}) {
	const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
		onChange(event.target.value);
	};

	return (
		<InputGroup>
			<InputGroupAddon>
				<Search className="text-primary size-4" aria-hidden="true" />
			</InputGroupAddon>
			<InputGroupInput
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
			{(isBusy || value) && (
				<InputGroupAddon align="inline-end">
					{isBusy ? (
						<Spinner aria-label={m.components_search_loading()} />
					) : (
						<InputGroupButton size="icon-sm" aria-label={m.components_search_clear()} onClick={() => onChange("")}>
							<X aria-hidden="true" />
						</InputGroupButton>
					)}
				</InputGroupAddon>
			)}
		</InputGroup>
	);
}
