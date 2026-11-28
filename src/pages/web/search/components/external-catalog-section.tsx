import { Link } from "@tanstack/react-router";
import { Film, Send, Tv } from "lucide-react";
import type { PluginSearchItem, PluginSearchProvider } from "@/client/hooks/use-plugin-ui";
import { isPluginSearchItemRequestable, isPluginSearchItemRequested } from "@/client/utils/plugin-search-state";
import { SectionHeading } from "@/components/section-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { m } from "@/paraglide/messages";

function itemKey(item: PluginSearchItem): string {
	return `${item.providerId}:${item.externalId}`;
}

const EXTERNAL_CARD_CLASS = "group flex w-full min-w-0 flex-col gap-3 outline-none";

function ExternalCardArtwork({ item, requested }: { item: PluginSearchItem; requested: boolean }) {
	return (
		<div className="bg-card ring-primary/0 ring-offset-background relative aspect-2/3 w-full overflow-hidden rounded-xl ring-offset-2 transition-[box-shadow,transform] duration-200 group-hover:scale-[1.01] group-hover:ring-2 group-focus-visible:ring-2">
			{item.imageUrl ? (
				<img
					src={item.imageUrl}
					alt={item.title}
					loading="lazy"
					referrerPolicy="no-referrer"
					className="size-full object-cover grayscale"
				/>
			) : (
				<span className="flex size-full items-center justify-center">
					{item.mediaType === "tv_show" ? (
						<Tv aria-hidden="true" className="text-muted-foreground size-8" />
					) : (
						<Film aria-hidden="true" className="text-muted-foreground size-8" />
					)}
				</span>
			)}
			{requested && (
				<Badge variant="glass" className="absolute top-2 left-2">
					{m.components_search_plugin_requested()}
				</Badge>
			)}
		</div>
	);
}

function ExternalCardText({ item }: { item: PluginSearchItem }) {
	return (
		<div className="flex min-w-0 flex-col gap-0.5 px-1">
			<h3 className="text-foreground group-hover:text-primary line-clamp-2 text-sm font-semibold tracking-tight transition-colors">
				{item.title}
			</h3>
			<p className="text-muted-foreground text-xs">
				{item.mediaType === "movie" ? m.common_movie_word() : m.common_series_word()}
				{item.year !== undefined ? ` · ${item.year}` : ""}
			</p>
		</div>
	);
}

function ExternalRequestButton({
	item,
	isRequesting,
	onRequest,
	className,
}: {
	item: PluginSearchItem;
	isRequesting: boolean;
	onRequest: (item: PluginSearchItem) => void;
	className: string;
}) {
	return (
		<Button
			shape="pill"
			type="button"
			size="icon-sm"
			aria-label={`${m.components_search_plugin_request()}: ${item.title}`}
			className={className}
			disabled={isRequesting}
			onClick={() => onRequest(item)}
		>
			{isRequesting ? <Spinner size="sm" aria-hidden="true" /> : <Send aria-hidden="true" className="size-3.5" />}
		</Button>
	);
}

function ExternalCatalogCard({
	provider,
	item,
	requestEndpoint,
	isRequesting,
	onRequest,
}: {
	provider: PluginSearchProvider;
	item: PluginSearchItem;
	requestEndpoint: string | undefined;
	isRequesting: boolean;
	onRequest: (item: PluginSearchItem) => void;
}) {
	const requested = isPluginSearchItemRequested(item.state);
	const requestable = isPluginSearchItemRequestable(item.state);
	const content = (
		<>
			<ExternalCardArtwork item={item} requested={requested} />
			<ExternalCardText item={item} />
		</>
	);

	return (
		<div className="relative w-full min-w-0">
			{provider.itemPagePath ? (
				<Link
					to="/plugins/$pluginId/page/$pagePath"
					params={{ pluginId: provider.pluginId, pagePath: provider.itemPagePath }}
					search={{ providerId: item.providerId, externalId: item.externalId, mediaType: item.mediaType }}
					className={EXTERNAL_CARD_CLASS}
				>
					{content}
				</Link>
			) : (
				<div className={EXTERNAL_CARD_CLASS}>{content}</div>
			)}
			{requestEndpoint && requestable && (
				<ExternalRequestButton item={item} isRequesting={isRequesting} onRequest={onRequest} className="absolute top-2 right-2 z-10" />
			)}
		</div>
	);
}

export function ExternalCatalogSection({
	provider,
	items,
	requestEndpoint,
	requestingItem,
	isRequesting,
	onRequest,
}: {
	provider: PluginSearchProvider;
	items: PluginSearchItem[];
	requestEndpoint: string | undefined;
	requestingItem: PluginSearchItem | null;
	isRequesting: boolean;
	onRequest: (item: PluginSearchItem) => void;
}) {
	if (items.length === 0) return null;

	const requestingKey = isRequesting && requestingItem ? itemKey(requestingItem) : null;

	return (
		<section className="flex flex-col gap-6">
			<SectionHeading title={m.components_search_plugin_heading()} />
			<div className="poster-shelf">
				{items.map((item) => (
					<ExternalCatalogCard
						key={itemKey(item)}
						provider={provider}
						item={item}
						requestEndpoint={requestEndpoint}
						isRequesting={requestingKey === itemKey(item)}
						onRequest={onRequest}
					/>
				))}
			</div>
		</section>
	);
}
