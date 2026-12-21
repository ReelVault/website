import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "@/components/ui/button";

import { DashboardCarousel } from "./dashboard-carousel";
import DashboardSectionTitle from "./dashboard-section-title";

interface DashboardDiscoverySectionProps {
	icon: LucideIcon;
	category: string;
	title: string;
	subtitle: string;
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
export function DashboardDiscoverySection({
	icon,
	category,
	title,
	subtitle,
	action,
	items,
	query,
	...copy
}: DashboardDiscoverySectionProps) {
	if (!(query.isPending || (query.isError && query.data === undefined)) && items.length === 0) {
		return null;
	}

	return (
		<section className="flex flex-col gap-6 sm:gap-8">
			<DashboardSectionTitle icon={icon} category={category} title={title} subtitle={subtitle}>
				<Button variant="ghost" tone="muted" nativeButton={false} render={<Link to={action.to} />}>
					{action.label}
				</Button>
			</DashboardSectionTitle>
			<DashboardCarousel items={items} label={title} query={query} {...copy} />
		</section>
	);
}
