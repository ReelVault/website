import { Search } from "lucide-react";
import { type SubmitEvent, useState } from "react";

import { useProviderConfigurations } from "@/client/hooks/use-providers";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

interface IdentifySearchFormProps {
	initialTitle: string;
	initialYear?: number;
	isSearching: boolean;
	onSearchByTitle: (title: string, year?: number) => void;
	onSearchById: (providerId: string, externalId: string) => void;
}

export function IdentifySearchForm({ initialTitle, initialYear, isSearching, onSearchByTitle, onSearchById }: IdentifySearchFormProps) {
	const [title, setTitle] = useState(initialTitle);
	const [year, setYear] = useState<string>(initialYear ? String(initialYear) : "");
	const [searchMode, setSearchMode] = useState<"title" | "externalId">("title");
	const [idProviderId, setIdProviderId] = useState<string>("");
	const [externalId, setExternalId] = useState("");

	const { data: providerConfigurations, isError: providersFailed, refetch: refetchProviders } = useProviderConfigurations();
	const enabledProviders = (providerConfigurations ?? []).filter((provider) => provider.enabled);
	// A failed read without cached configurations leaves the provider select empty: say so and offer a retry instead of a silent no-op Search.
	const providersUnavailable = providersFailed && providerConfigurations === undefined;

	const handleSearch = (e?: SubmitEvent) => {
		e?.preventDefault();
		if (searchMode === "externalId") {
			const value = externalId.trim();
			if (!(idProviderId && value)) return;

			onSearchById(idProviderId, value);

			return;
		}

		if (!title.trim()) return;

		onSearchByTitle(title.trim(), year ? Number(year) : undefined);
	};

	return (
		<form onSubmit={handleSearch} className="space-y-4 pt-2">
			<ToggleGroup
				variant="outline"
				size="sm"
				aria-label={m.components_identify_search_mode()}
				value={[searchMode]}
				onValueChange={(next) => {
					const mode = next[next.length - 1];
					if (mode === "title" || mode === "externalId") setSearchMode(mode);
				}}
				className="w-fit"
			>
				<ToggleGroupItem value="title">{m.admin_analytics_title_column()}</ToggleGroupItem>
				<ToggleGroupItem value="externalId">{m.common_provider_id()}</ToggleGroupItem>
			</ToggleGroup>

			{searchMode === "title" ? (
				<div className="grid gap-3 sm:grid-cols-4">
					<div className="space-y-1.5 sm:col-span-2">
						<Label htmlFor="identify-title">{m.components_reassign_tmdb_title_label()}</Label>
						<Input
							id="identify-title"
							name="identify-title"
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							placeholder={m.identify_placeholder_title()}
						/>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor="identify-year">{m.common_release_year()}</Label>
						<Input
							id="identify-year"
							name="identify-year"
							type="number"
							value={year}
							onChange={(e) => setYear(e.target.value)}
							placeholder={m.identify_placeholder_year()}
						/>
					</div>
					<div className="flex items-end">
						<AsyncButton type="submit" isPending={isSearching} pendingLabel={m.common_searching()} className="w-full gap-2">
							<Search className="size-4" />
							{m.common_search()}
						</AsyncButton>
					</div>
				</div>
			) : (
				<>
					<div className="grid gap-3 sm:grid-cols-5">
						<div className="space-y-1.5 sm:col-span-2">
							<Label htmlFor="identify-id-provider">{m.components_metadata_provider_label()}</Label>
							<Select value={idProviderId} disabled={providersUnavailable} onValueChange={(value) => setIdProviderId(value ?? "")}>
								<SelectTrigger id="identify-id-provider" className="w-full">
									<SelectValue placeholder={m.common_select_service()} />
								</SelectTrigger>
								<SelectContent>
									{enabledProviders.map((provider) => (
										<SelectItem key={provider.id} value={provider.id}>
											{provider.name}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<div className="space-y-1.5 sm:col-span-2">
							<Label htmlFor="identify-external-id">{m.components_identify_title_id_label()}</Label>
							<Input
								id="identify-external-id"
								name="identify-external-id"
								value={externalId}
								onChange={(e) => setExternalId(e.target.value)}
								placeholder={m.components_identify_title_id_label()}
							/>
						</div>
						<div className="flex items-end">
							<AsyncButton
								type="submit"
								isPending={isSearching}
								disabled={providersUnavailable}
								pendingLabel={m.common_searching()}
								className="w-full gap-2"
							>
								<Search className="size-4" />
								{m.common_search()}
							</AsyncButton>
						</div>
					</div>
					{providersUnavailable && (
						<div className="flex items-center gap-2">
							<p className="text-destructive text-sm">{m.components_identify_providers_failed()}</p>
							<Button type="button" variant="outline" size="sm" onClick={() => detach(refetchProviders())}>
								{m.common_try_again()}
							</Button>
						</div>
					)}
				</>
			)}
		</form>
	);
}
