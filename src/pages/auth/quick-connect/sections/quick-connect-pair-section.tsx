import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";

import { QuickConnectPairPanel } from "../components/quick-connect-pair-panel";

interface QuickConnectPairSectionProps {
	pairCode: string;
	pairExpiresAt: number;
	isExpired: boolean;
	qrUrl: string;
	isPending: boolean;
	error: Error | null;
	onRetry: () => void;
	onStartPairing: () => void;
	onSwitchToRedeem: () => void;
}

/** Signed-out pairing: the QR and code that a signed-in device approves. */
export function QuickConnectPairSection({
	pairCode,
	pairExpiresAt,
	isExpired,
	qrUrl,
	isPending,
	error,
	onRetry,
	onStartPairing,
	onSwitchToRedeem,
}: QuickConnectPairSectionProps) {
	return (
		<Card padding="roomy" className="items-center text-center">
			<h2 className="font-heading text-base font-semibold">{m.auth_quick_connect_scan_qr_code()}</h2>

			<QuickConnectPairPanel
				qrUrl={qrUrl}
				pairCode={pairCode}
				pairExpiresAt={pairExpiresAt}
				isExpired={isExpired}
				isPending={isPending}
				error={error}
				errorTitle={m.auth_quick_connect_status_error()}
				onRetry={onRetry}
				codeLabel={m.auth_pairing_code_label()}
				pendingLabel={m.auth_generating_ellipsis()}
				placeholder={m.auth_pair_code_placeholder()}
			/>

			<div className="flex flex-wrap items-center justify-center gap-2">
				<Button
					type="button"
					variant={isExpired ? "default" : "outline"}
					size={isExpired ? "lg" : "sm"}
					onClick={onStartPairing}
					disabled={isPending}
				>
					{m.auth_new_code()}
				</Button>

				<Button type="button" variant="ghost" size="sm" onClick={onSwitchToRedeem}>
					{m.auth_have_code_manual()}
				</Button>
			</div>
		</Card>
	);
}
