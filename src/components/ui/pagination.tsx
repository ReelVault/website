import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

function Pagination({ className, ...props }: ComponentProps<"nav">) {
	return (
		<nav
			aria-label={m.common_pagination_aria()}
			data-slot="pagination"
			className={cn("mx-auto flex w-full justify-center", className)}
			{...props}
		/>
	);
}

function PaginationContent({ className, ...props }: ComponentProps<"ul">) {
	return <ul data-slot="pagination-content" className={cn("flex items-center gap-0.5", className)} {...props} />;
}

function PaginationItem({ ...props }: ComponentProps<"li">) {
	return <li data-slot="pagination-item" {...props} />;
}

type PaginationLinkProps = {
	isActive?: boolean;
} & Pick<ComponentProps<typeof Button>, "size"> &
	ComponentProps<"button">;

// A real button: these controls page the list in place, so they have no href and `disabled` works natively.
function PaginationLink({ className, isActive, size = "icon", ...props }: PaginationLinkProps) {
	return (
		<Button
			variant={isActive ? "outline" : "ghost"}
			size={size}
			className={cn(className)}
			aria-current={isActive ? "page" : undefined}
			data-slot="pagination-link"
			data-active={isActive}
			{...props}
		/>
	);
}

function PaginationPrevious({
	className,
	text = m.common_previous(),
	...props
}: ComponentProps<typeof PaginationLink> & { text?: string }) {
	return (
		<PaginationLink aria-label={m.common_previous_page_aria()} size="default" className={cn("pl-1.5!", className)} {...props}>
			<ChevronLeftIcon data-icon="inline-start" />
			<span className="hidden sm:block">{text}</span>
		</PaginationLink>
	);
}

function PaginationNext({ className, text = m.common_next(), ...props }: ComponentProps<typeof PaginationLink> & { text?: string }) {
	return (
		<PaginationLink aria-label={m.common_next_page_aria()} size="default" className={cn("pr-1.5!", className)} {...props}>
			<span className="hidden sm:block">{text}</span>
			<ChevronRightIcon data-icon="inline-end" />
		</PaginationLink>
	);
}

export { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious };
