import { QrCode as QrCodeIcon } from "lucide-react";
import { useQuickConnectRedeem } from "@/client/hooks/use-auth";
import { m } from "@/paraglide/messages";
import { QuickConnectRedeemForm as SharedQuickConnectRedeemForm } from "../../quick-connect/components/quick-connect-redeem-form";

interface QuickConnectRedeemFormProps {
	onSuccess: () => void;
	onSwitchToPair: () => void;
	isInitiatingPair: boolean;
}

export function QuickConnectRedeemForm({ onSuccess, onSwitchToPair, isInitiatingPair }: QuickConnectRedeemFormProps) {
	const quickConnectRedeemMutation = useQuickConnectRedeem();

	return (
		<SharedQuickConnectRedeemForm
			onRedeem={(code) => {
				quickConnectRedeemMutation.mutate(code, { onSuccess });
			}}
			isPending={quickConnectRedeemMutation.isPending}
			error={quickConnectRedeemMutation.error}
			errorTitle={m.auth_code_login_error()}
			description={m.auth_enter_profile_code()}
			onSwitchToPair={onSwitchToPair}
			isSwitchPending={isInitiatingPair}
			switchLabel={m.auth_show_qr_pairing_tv()}
			switchIcon={<QrCodeIcon className="size-4" aria-hidden="true" />}
			id="login-qc-code"
		/>
	);
}
