import type { ComponentProps } from "react";

import { AppErrorState } from "@/components/app-states";
import type { MetadataCard } from "@/components/cards/metadata-card";
import { PosterRow, PosterRowSkeleton } from "@/components/cards/poster-row";

import { DetailsSection } from "./details-section";

type RailMetadata = ComponentProps<typeof MetadataCard>["metadata"];

interface DetailsRailProps {
	title: string;
	items: RailMetadata[];
	isLoading: boolean;
	isError: boolean;
	/** Whether the query already holds data; a failed refetch keeps the cached row instead of replacing it. */
	hasData: boolean;
	onRetry: () => void;
	errorMessage: string;
	loadingLabel: string;
}

/** A titled row of title cards with its loading and retry states; renders nothing without items. */
export function DetailsRail({ title, items, isLoading, isError, hasData, onRetry, errorMessage, loadingLabel }: DetailsRailProps) {
	if (isError && !hasData) {
		return (
			<DetailsSection title={title}>
				<AppErrorState title={errorMessage} onRetry={onRetry} />
			</DetailsSection>
		);
	}

	if (isLoading) {
		return (
			<DetailsSection title={title}>
				<PosterRowSkeleton label={loadingLabel} />
			</DetailsSection>
		);
	}

	if (items.length === 0) {
		return null;
	}

	return (
		<DetailsSection title={title}>
			<PosterRow items={items} label={title} />
		</DetailsSection>
	);
}
