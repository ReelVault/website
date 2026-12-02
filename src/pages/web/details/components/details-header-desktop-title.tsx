import { Link } from "@tanstack/react-router";
import { Fragment } from "react";
import { useDetailsViewPreferences } from "@/client/hooks/use-details-view-preferences";
import { PageHeader } from "@/components/page-header";
import type { DetailsMetaChipId } from "@/utils/details-view-preferences";
import { DetailsMultipleFilesBadge } from "./details-multiple-files-badge";

interface DetailsHeaderDesktopTitleProps {
	title: string;
	originalTitle?: string | null;
	year?: string | number | null;
	genres?: Array<{ id: string; name: string }> | null;
	metadataId: string;
}

// One metadata line: items are separated by a dot. The dot sits before every item except the first,
// and an item with nothing to show (no versions badge) is hidden, so no dangling dot remains.
const metaItemClass = "text-muted-foreground text-sm empty:hidden before:mx-2 before:content-['·'] first:before:hidden";

export function DetailsHeaderDesktopTitle({ title, originalTitle, year, genres, metadataId }: DetailsHeaderDesktopTitleProps) {
	const layout = useDetailsViewPreferences();

	const renderItem = (id: DetailsMetaChipId) => {
		if (id === "year") {
			return year && year !== "N/A" ? (
				<span key="year" className={metaItemClass}>
					{year}
				</span>
			) : null;
		}

		if (id === "genres") {
			return genres && genres.length > 0 ? (
				<span key="genres" className={metaItemClass}>
					{genres.map((genre, index) => (
						<Fragment key={genre.id}>
							{index > 0 ? ", " : null}
							<Link to="/genres/$id" params={{ id: genre.id }} className="hover:text-foreground transition-colors hover:underline">
								{genre.name}
							</Link>
						</Fragment>
					))}
				</span>
			) : null;
		}

		return (
			<span key="versions" className={metaItemClass}>
				<DetailsMultipleFilesBadge metadataId={metadataId} />
			</span>
		);
	};

	return (
		<PageHeader contained={false} bordered={false} title={title} titleClassName="min-[2000px]:text-7xl" className="mb-6 hidden lg:block">
			{originalTitle && originalTitle.trim() !== "" && originalTitle.toLowerCase() !== title.toLowerCase() && (
				<p className="text-muted-foreground text-base font-medium italic sm:text-lg">{originalTitle}</p>
			)}

			<div className="flex flex-wrap items-center gap-y-1">{layout.metaOrder.map(renderItem)}</div>
		</PageHeader>
	);
}
