import type { MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Copy, Eye, Shield } from "lucide-react";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { defineFields } from "@/client/utils/fields";
import { isAdminUser } from "@/components/auth/admin-access";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Badge } from "@/components/ui/badge";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuGroup,
	ContextMenuItem,
	ContextMenuLabel,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { m } from "@/paraglide/messages";
import { getYearFromDate } from "@/utils/date-utils";
import { getMetadataBackdrop } from "@/utils/metadata-utils";
import { ApiImage } from "../ui/api-image";
import { copyTitleId, copyTitleLink } from "./use-metadata-card-actions";

const collectionFields = defineFields<MetadataWithRelation>()(
	"id",
	"title",
	"releaseDate",
	"images.imageType",
	"images.data.id",
	"images.data.updatedAt",
);

export function CollectionCard({
	highlight,
	metadata,
}: {
	highlight: boolean;
	metadata: RequireFields<MetadataWithRelation, typeof collectionFields>;
}) {
	const { user } = useCurrentUser();
	const isAdmin = isAdminUser(user);
	const backdropId = getMetadataBackdrop(metadata)?.id;

	const handleCopyLink = () => copyTitleLink(metadata.id);
	const handleCopyId = () => copyTitleId(metadata.id);

	return (
		<ContextMenu>
			<ContextMenuTrigger>
				<Link
					key={metadata.id}
					to="/details/$id"
					params={{ id: metadata.id }}
					className={cn(
						"group focus-visible:ring-primary relative block overflow-hidden rounded-xl border transition-[border-color,box-shadow,transform] duration-200 outline-none hover:scale-[1.01] focus-visible:ring-2",
						highlight
							? "border-primary ring-primary/30 ring-offset-background shadow-md ring-2 ring-offset-2"
							: "border-border/70 hover:border-primary/50 hover:shadow-lg",
					)}
				>
					<AspectRatio ratio={16 / 9}>
						<ApiImage
							fileId={backdropId}
							cacheKey={getMetadataBackdrop(metadata)?.updatedAt}
							alt={metadata.title}
							width={400}
							aspectRatio={16 / 9}
							className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
						/>

						<div className="from-background/95 via-background/40 absolute inset-0 bg-linear-to-t to-transparent" />

						<div className="absolute bottom-0 left-0 w-full p-4">
							<div className="flex items-end justify-between gap-2">
								<p
									className={cn("line-clamp-2 leading-tight font-bold transition-colors duration-200", {
										"text-primary text-lg": highlight,
										"text-foreground group-hover:text-primary text-base": !highlight,
									})}
								>
									{metadata.title}
								</p>
								<Badge variant={highlight ? "default" : "glass"}>{getYearFromDate(metadata.releaseDate)}</Badge>
							</div>
						</div>

						{highlight && <Badge className="absolute top-3 right-3">{m.components_now_playing_short()}</Badge>}
					</AspectRatio>
				</Link>
			</ContextMenuTrigger>

			<ContextMenuContent className="w-64">
				<ContextMenuGroup>
					<ContextMenuLabel className="truncate">{metadata.title}</ContextMenuLabel>
				</ContextMenuGroup>
				<ContextMenuSeparator />
				<ContextMenuGroup>
					<ContextMenuItem render={<Link to="/details/$id" params={{ id: metadata.id }} />} className="cursor-pointer">
						<Eye aria-hidden="true" className="text-muted-foreground size-4" />
						<span>{m.common_details()}</span>
					</ContextMenuItem>
					<ContextMenuItem onClick={handleCopyLink} className="cursor-pointer">
						<Copy aria-hidden="true" className="text-muted-foreground size-4" />
						<span>{m.common_copy_link()}</span>
					</ContextMenuItem>
				</ContextMenuGroup>

				{isAdmin && (
					<>
						<ContextMenuSeparator />
						<ContextMenuGroup>
							<ContextMenuLabel className="flex items-center">
								<Shield className="size-3" />
								{m.common_admin_tools()}
							</ContextMenuLabel>
							<ContextMenuItem onClick={handleCopyId} className="cursor-pointer">
								<Copy aria-hidden="true" className="text-muted-foreground size-4" />
								<span>{m.common_copy_id()}</span>
							</ContextMenuItem>
						</ContextMenuGroup>
					</>
				)}
			</ContextMenuContent>
		</ContextMenu>
	);
}
