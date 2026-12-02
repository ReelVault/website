import { cn } from "cn";
import type { HTMLAttributes, ReactNode } from "react";
import { PageHeader } from "@/components/page-header";
import { SectionHeading } from "@/components/section-heading";

/** Account pages use the site's page header: the title names the page, the description sits under it. */
export function UserPageHeader({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
	return (
		<PageHeader title={title} actions={action} contained={false} className="mb-0">
			<p className="cinema-copy">{description}</p>
		</PageHeader>
	);
}

export function UserSurface({ children, className, ...props }: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
	return (
		<section className={cn("cinema-surface p-5 sm:p-7", className)} {...props}>
			{children}
		</section>
	);
}

export function UserSectionTitle({ title, description }: { title: string; description?: string | undefined }) {
	return (
		<div className="mb-5">
			<SectionHeading title={title} description={description} />
		</div>
	);
}
