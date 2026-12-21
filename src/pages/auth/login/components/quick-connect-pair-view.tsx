import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";

import { QuickConnectPairPanel } from "../../quick-connect/components/quick-connect-pair-panel";
import { useQuickConnectPairing } from "../../quick-connect/hooks/use-quick-connect-pairing";
import { buildQuickConnectUrl } from "../../quick-connect/quick-connect-link";

interface QuickConnectPairViewProps {
	onAuthenticated: () => void;
	onSwitchToRedeem: () => void;
}

/** The sign-in pairing screen: the QR and the code with its countdown. The login page draws the top bar and the surface. */
export function QuickConnectPairView({ onAuthenticated, onSwitchToRedeem }: QuickConnectPairViewProps) {
	const { pairCode, pairExpiresAt, isExpired, isPending, error, retry, startPairing } = useQuickConnectPairing({
		enabled: true,
		isUserLoading: false,
		hasUser: false,
		urlRedeem: "",
		onSuccess: onAuthenticated,
	});

	const origin = typeof window !== "undefined" ? window.location.origin : "";

	return (
		<div className="flex flex-col gap-6 text-center">
			<Card variant="accent" padding="roomy">
				<QuickConnectPairPanel
					qrUrl={buildQuickConnectUrl({ origin, kind: "pair", code: pairCode })}
					pairCode={pairCode}
					pairExpiresAt={pairExpiresAt}
					isExpired={isExpired}
					isPending={isPending}
					error={error}
					errorTitle={m.auth_initialization_error()}
					onRetry={retry}
					codeLabel={m.auth_pairing_code()}
					pendingLabel={m.auth_generating_code()}
					placeholder={m.auth_pair_code_placeholder()}
				/>
			</Card>

			<div className="flex flex-col gap-2">
				{/* autoFocus: TV/D-pad starts from the computed focus (instead of waiting for the first keypress). */}
				<Button type="button" variant="outline" autoFocus onClick={startPairing} disabled={isPending}>
					<RefreshCw className="size-4" />
					{m.auth_generate_new_code()}
				</Button>

				<Button type="button" variant="ghost" onClick={onSwitchToRedeem}>
					{m.auth_enter_code_other_device()}
				</Button>
			</div>
		</div>
	);
}
