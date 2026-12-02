import { cn } from "cn";
import { ImageDown, RefreshCw } from "lucide-react";
import { useRefreshPerson, useRefreshPersonImage } from "@/client/hooks/use-person-data";
import { useViewer } from "@/client/hooks/use-viewer";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

export function PersonHero({ personId, name }: { personId: string; name: string }) {
	const { hasPermission } = useViewer();
	const canManage = hasPermission("metadata.edit");
	const refreshPersonMutation = useRefreshPerson();
	const refreshPersonImageMutation = useRefreshPersonImage();

	return (
		<section className="relative">
			<PageHeader
				contained={false}
				bordered={false}
				kicker={m.web_creator_profile()}
				title={name}
				actions={
					canManage ? (
						<>
							<Button
								variant="outline"
								size="sm"
								onClick={() => refreshPersonMutation.mutate(personId)}
								disabled={refreshPersonMutation.isPending}
							>
								<RefreshCw className={cn("size-3.5", refreshPersonMutation.isPending && "animate-spin")} />
								<span>{m.components_person_refresh_data()}</span>
							</Button>
							<Button
								variant="outline"
								size="sm"
								onClick={() => refreshPersonImageMutation.mutate(personId)}
								disabled={refreshPersonImageMutation.isPending}
							>
								<ImageDown className={cn("size-3.5", refreshPersonImageMutation.isPending && "animate-spin")} />
								<span>{m.components_person_force_photo()}</span>
							</Button>
						</>
					) : undefined
				}
				className="relative z-10"
			/>
			<span
				aria-hidden="true"
				className="text-foreground/2 pointer-events-none absolute -top-10 -left-4 text-[15rem] leading-none font-black select-none"
			>
				{m.web_person_profile_watermark()}
			</span>
		</section>
	);
}
