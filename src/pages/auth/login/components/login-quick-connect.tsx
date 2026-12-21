import { useNavigate, useRouter as useTanStackRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { useQuickConnectInitiate } from "@/client/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { QuickConnectRedeemForm } from "./quick-connect-redeem-form";

/** The login page's quick-connect sub-steps. The pairing sub-step is a screen of its own, drawn by the login page. */
export type QuickConnectSubStep = "redeem" | "pair";

/** "quick-connect" step, redeem sub-step: enter a code from another device. */
export function LoginQuickConnectStep({
	redirectUrl,
	onSwitchToPair,
	onBack,
}: {
	redirectUrl?: string;
	onSwitchToPair: () => void;
	onBack: () => void;
}) {
	const navigate = useNavigate();
	const router = useTanStackRouter();
	const quickConnectInitiateMutation = useQuickConnectInitiate();

	const navigateToProfiles = () => {
		detach(
			navigate({
				to: "/auth/profiles",
				search: redirectUrl ? { redirect: redirectUrl } : {},
			}),
		);
		detach(router.invalidate());
	};

	return (
		<div className="mt-10 flex flex-col gap-6">
			<QuickConnectRedeemForm
				onSuccess={navigateToProfiles}
				onSwitchToPair={onSwitchToPair}
				isInitiatingPair={quickConnectInitiateMutation.isPending}
			/>

			<Button tone="muted" type="button" variant="ghost" onClick={onBack}>
				<ArrowLeft className="size-4" />
				{m.auth_back_to_password_login()}
			</Button>
		</div>
	);
}
