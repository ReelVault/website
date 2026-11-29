import type { RecommendationReason } from "@reelvault/sdk";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { m } from "@/paraglide/messages";
import { formatRecommendationReason } from "../utils/recommendation-reason";

/** The server's own explanation, shown verbatim (formatted from its kind) with an accessible name. */
export function RecommendationReasonDialog({
	title,
	reason,
	open,
	onOpenChange,
}: {
	title: string;
	reason: RecommendationReason | undefined;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{m.web_why_this_title()}</DialogTitle>
					<DialogDescription>{m.web_why_this_description({ title })}</DialogDescription>
				</DialogHeader>
				{reason && <p className="text-foreground text-sm font-medium">{formatRecommendationReason(reason)}</p>}
			</DialogContent>
		</Dialog>
	);
}
