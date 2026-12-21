import { Link } from "@tanstack/react-router";
import { User } from "lucide-react";

import type { useAdminPeople } from "@/client/hooks/use-admin-people";
import { PersonContextMenuContent } from "@/components/cards/person-card";
import { ApiImage } from "@/components/ui/api-image";
import { Card } from "@/components/ui/card";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { m } from "@/paraglide/messages";

type PersonItem = ReturnType<typeof useAdminPeople>["people"][number];

interface PersonCardProps {
	person: PersonItem;
	selected: boolean;
	onToggleSelect: (id: string) => void;
	onRefresh: (id: string) => void;
	onRefreshImage: (id: string) => void;
}

export function PersonCard({ person, selected, onToggleSelect, onRefresh, onRefreshImage }: PersonCardProps) {
	return (
		<ContextMenu>
			<ContextMenuTrigger>
				{/* The checkbox sits outside the link, so selecting a person does not open the profile. */}
				<div className="relative">
					<label className="bg-background/85 absolute top-2 left-2 z-10 flex size-7 cursor-pointer items-center justify-center rounded-md shadow-xs">
						<input
							type="checkbox"
							className="accent-primary size-4"
							checked={selected}
							onChange={() => onToggleSelect(person.id)}
							aria-label={m.admin_people_select_person_named({ name: person.name })}
						/>
					</label>
					<Link to="/person/$id" params={{ id: person.id }} preloadDelay={250} className="group block rounded-xl">
						<Card padding="none" className="h-full">
							<div className="bg-muted/40 relative aspect-2/3 w-full overflow-hidden">
								{person.imageId ? (
									<ApiImage
										fileId={person.imageId}
										alt={person.name}
										width={220}
										aspectRatio={2 / 3}
										sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 16vw"
										zoom
										className="size-full object-cover"
									/>
								) : (
									<div className="text-muted-foreground/50 flex h-full w-full items-center justify-center">
										<User className="size-12" />
									</div>
								)}
							</div>
							<div className="border-border/60 border-t px-3 py-2.5 text-center">
								<h3 className="text-foreground group-hover:text-primary truncate text-sm font-semibold tracking-tight" title={person.name}>
									{person.name}
								</h3>
							</div>
						</Card>
					</Link>
				</div>
			</ContextMenuTrigger>
			<PersonContextMenuContent personId={person.id} personName={person.name} onRefresh={onRefresh} onRefreshImage={onRefreshImage} />
		</ContextMenu>
	);
}
