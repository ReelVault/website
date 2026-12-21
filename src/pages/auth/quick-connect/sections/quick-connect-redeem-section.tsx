import { QrCode as QrCodeIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";

import { QuickConnectRedeemForm } from "../components/quick-connect-redeem-form";

interface QuickConnectRedeemSectionProps {
	initialCode?: string;
	onRedeem: (code: string) => Promise<void> | void;
	isPending: boolean;
	error: Error | null;
	onSwitchToPair: () => void;
}

/** Signed-out sign-in with a code that a signed-in device shows. */
export function QuickConnectRedeemSection({
	initialCode = "",
	onRedeem,
	isPending,
	error,
	onSwitchToPair,
}: QuickConnectRedeemSectionProps) {
	return (
		<Card padding="roomy">
			<h2 className="font-heading text-center text-base font-semibold">{m.auth_code_login_heading()}</h2>

			<QuickConnectRedeemForm
				initialCode={initialCode}
				onRedeem={onRedeem}
				isPending={isPending}
				error={error}
				errorTitle={m.auth_login_error()}
				onSwitchToPair={onSwitchToPair}
				switchLabel={m.auth_quick_connect_show_qr_code()}
				switchIcon={<QrCodeIcon className="size-4" aria-hidden="true" />}
				id="manual-qc-code"
			/>
		</Card>
	);
}
