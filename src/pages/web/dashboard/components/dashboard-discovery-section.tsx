import { Link } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";
import { SectionHeading } from "@/components/section-heading";
import { Button } from "@/components/ui/button";
import { DashboardCarousel } from "./dashboard-carousel";

interface DashboardDiscoverySectionProps {
	title: string;
	description?: string;
	/** "See all" target and label. */
	action: { label: string; to: string };
	items: ComponentProps<typeof DashboardCarousel>["items"];
	query: ComponentProps<typeof DashboardCarousel>["query"];
	errorTitle: string;
	errorDescription?: ReactNode;
	emptyTitle: string;
	emptyDescription: string;
}

/** A titled dashboard shelf; hidden when its query settled without results. */
export function DashboardDiscoverySection({ title, description, action, items, query, ...copy }: DashboardDiscoverySectionProps) {
	if (!(query.isPending || query.isError) && items.length === 0) {
		return null;
	}

	return (
		<section className="flex flex-col gap-6">
			<SectionHeading
				title={title}
				description={description}
				action={
					<Button variant="ghost" tone="muted" nativeButton={false} render={<Link to={action.to} />}>
						{action.label}
					</Button>
				}
			/>
			<DashboardCarousel items={items} query={query} {...copy} />
		</section>
	);
}
