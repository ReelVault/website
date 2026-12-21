import { ChevronDown, ChevronUp, Clapperboard, User, Users } from "lucide-react";
import { useState } from "react";

import { ApiImage } from "@/components/ui/api-image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AdminSection, AdminTabs } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import type { MetadataEditorRow } from "./types";

const INITIAL_LIMIT = 12;

export function MetadataPeopleSection({ metadata }: { metadata: MetadataEditorRow }) {
	const cast = metadata.cast ?? [];
	const crew = metadata.crew ?? [];

	const [showAllCast, setShowAllCast] = useState(false);
	const [showAllCrew, setShowAllCrew] = useState(false);
	const [peopleTab, setPeopleTab] = useState<"cast" | "crew">(cast.length > 0 ? "cast" : "crew");

	if (cast.length === 0 && crew.length === 0) return null;

	const visibleCast = showAllCast ? cast : cast.slice(0, INITIAL_LIMIT);
	const visibleCrew = showAllCrew ? crew : crew.slice(0, INITIAL_LIMIT);

	return (
		<AdminSection title={m.admin_metadata_cast_crew()}>
			<AdminTabs
				ariaLabel={m.admin_metadata_cast_crew()}
				value={peopleTab}
				onValueChange={setPeopleTab}
				items={[
					{ value: "cast", label: m.admin_metadata_cast_count({ count: cast.length }), icon: Users, disabled: cast.length === 0 },
					{ value: "crew", label: m.admin_metadata_crew_count({ count: crew.length }), icon: Clapperboard, disabled: crew.length === 0 },
				]}
			/>

			{cast.length > 0 && peopleTab === "cast" && (
				<div className="pt-4">
					<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{visibleCast.map((actor) => (
							<PersonCard
								key={actor.data?.id ? `cast-${actor.data.id}` : `cast-${actor.character ?? "actor"}-${actor.data?.name ?? "unknown"}`}
								name={actor.data?.name ?? m.components_unknown_person()}
								detail={actor.character ?? m.admin_metadata_role_unknown()}
								imageId={actor.data?.imageId}
								imageUpdatedAt={actor.data?.updatedAt}
								badge={`#${actor.sortOrder + 1}`}
							/>
						))}
					</div>

					<ExpandToggle
						expanded={showAllCast}
						count={cast.length}
						onToggle={() => setShowAllCast((prev) => !prev)}
						expandLabel={m.admin_metadata_show_all_cast({ castCount: cast.length })}
						collapseLabel={m.admin_metadata_collapse_cast({ INITIAL_LIMIT })}
					/>
				</div>
			)}

			{crew.length > 0 && peopleTab === "crew" && (
				<div className="pt-4">
					<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{visibleCrew.map((member) => (
							<PersonCard
								key={
									member.data?.id
										? `crew-${member.data.id}-${member.job}`
										: `crew-${member.data?.name ?? "unknown"}-${member.job}-${member.department}`
								}
								name={member.data?.name ?? m.components_unknown_person()}
								detail={`${member.job}${member.department ? ` (${member.department})` : ""}`}
								imageId={member.data?.imageId}
								imageUpdatedAt={member.data?.updatedAt}
							/>
						))}
					</div>

					<ExpandToggle
						expanded={showAllCrew}
						count={crew.length}
						onToggle={() => setShowAllCrew((prev) => !prev)}
						expandLabel={m.admin_metadata_show_full_crew({ crewCount: crew.length })}
						collapseLabel={m.admin_metadata_collapse_people({ INITIAL_LIMIT })}
					/>
				</div>
			)}
		</AdminSection>
	);
}

/** The "show all / collapse" control under a people grid; hidden while the list fits. */
function ExpandToggle({
	expanded,
	count,
	onToggle,
	expandLabel,
	collapseLabel,
}: {
	expanded: boolean;
	count: number;
	onToggle: () => void;
	expandLabel: string;
	collapseLabel: string;
}) {
	if (count <= INITIAL_LIMIT) return null;

	return (
		<div className="mt-4 flex justify-center">
			<Button type="button" variant="outline" size="sm" onClick={onToggle}>
				{expanded ? (
					<>
						<ChevronUp className="size-3.5" />
						<span>{collapseLabel}</span>
					</>
				) : (
					<>
						<ChevronDown className="size-3.5" />
						<span>{expandLabel}</span>
					</>
				)}
			</Button>
		</div>
	);
}

function PersonCard({
	name,
	detail,
	imageId,
	imageUpdatedAt,
	badge,
}: {
	name: string;
	detail: string;
	imageId?: string | null;
	imageUpdatedAt?: string | Date | null;
	badge?: string;
}) {
	return (
		<Card variant="subtle" padding="dense" orientation="horizontal" className="items-center gap-3">
			<div className="border-border/80 bg-muted/40 relative size-11 shrink-0 overflow-hidden rounded-lg border">
				{imageId ? (
					<ApiImage
						fileId={imageId}
						cacheKey={imageUpdatedAt ?? undefined}
						alt={name}
						width={60}
						aspectRatio={1}
						className="object-cover"
					/>
				) : (
					<div className="text-muted-foreground/60 flex size-full items-center justify-center">
						<User className="size-5" />
					</div>
				)}
			</div>

			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-1.5">
					<p className="text-foreground truncate text-sm font-medium">{name}</p>
					{badge && <span className="text-muted-foreground shrink-0 font-mono text-xs">{badge}</span>}
				</div>
				<p className="text-muted-foreground truncate text-xs">{detail}</p>
			</div>
		</Card>
	);
}
