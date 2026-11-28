import type { ReactNode } from "react";
import { SectionHeading } from "@/components/section-heading";
import { SimpleAnimation } from "@/components/simple-animation";

/**
 * A details page section: the shared heading followed by its content.
 */
export function DetailsSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
	return (
		<SimpleAnimation direction="up" duration={280}>
			<section className="flex flex-col gap-6">
				<SectionHeading title={title} action={action} />
				{children}
			</section>
		</SimpleAnimation>
	);
}
