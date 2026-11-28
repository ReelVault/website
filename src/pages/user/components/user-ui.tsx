import { cn } from "cn";
import type { HTMLAttributes, ReactNode } from "react";
import { SectionHeading } from "@/components/section-heading";

export function UserPageHeader({
	eyebrow,
	title,
	description,
	action,
}: {
	eyebrow: string;
	title: string;
	description: string;
	action?: ReactNode;
}) {
	return (
		<header className="border-border/60 flex flex-col gap-6 border-b pb-8 sm:flex-row sm:items-end sm:justify-between">
			<div className="flex min-w-0 flex-col gap-2">
				<p className="cinema-kicker">{eyebrow}</p>
				<h1 className="cinema-title">{title}</h1>
				<p className="cinema-copy mt-1">{description}</p>
			</div>
			{action && <div className="shrink-0">{action}</div>}
		</header>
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
