import { ParaglideMessage } from "@inlang/paraglide-js-react";
import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";
import { QuickConnectPairPanel } from "../../quick-connect/components/quick-connect-pair-panel";
import { useQuickConnectPairing } from "../../quick-connect/hooks/use-quick-connect-pairing";

interface QuickConnectPairViewProps {
	onAuthenticated: () => void;
	onSwitchToRedeem: () => void;
}

type BoldMarkupRenderer = (props: { children?: ReactNode }) => ReactNode;

// Module-level renderers keep the markup object identity stable across renders.
const boldInstructionsMarkup: { devices: BoldMarkupRenderer; route: BoldMarkupRenderer } = {
	devices: ({ children }) => <strong>{children}</strong>,
	route: ({ children }) => <strong>{children}</strong>,
};

export function QuickConnectPairView({ onAuthenticated, onSwitchToRedeem }: QuickConnectPairViewProps) {
	const { pairCode, pairExpiresAt, isExpired, isPending, error, startPairing } = useQuickConnectPairing({
		enabled: true,
		isUserLoading: false,
		hasUser: false,
		urlRedeem: "",
		onSuccess: onAuthenticated,
	});

	return (
		<div className="flex flex-col gap-6 text-center">
			<QuickConnectPairPanel
				qrUrl={pairCode ? `${typeof window !== "undefined" ? window.location.origin : ""}/quick-connect?code=${pairCode}` : ""}
				pairCode={pairCode}
				pairExpiresAt={pairExpiresAt}
				isExpired={isExpired}
				isPending={isPending}
				error={error}
				errorTitle={m.auth_initialization_error()}
				codeLabel={m.auth_pairing_code()}
				pendingLabel={m.auth_generating_code()}
				placeholder="--- ---"
			/>

			<Card size="xs" variant="subtle" padding="compact" className="gap-1.5 text-left">
				<p className="text-foreground font-semibold">{m.auth_how_to_connect()}</p>
				<p>{m.auth_scan_qr_step()}</p>
				<p>
					<ParaglideMessage message={m.auth_confirm_code_instructions} markup={boldInstructionsMarkup} />
				</p>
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
