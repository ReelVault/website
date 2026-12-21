import { useNavigate } from "@tanstack/react-router";
import { QrCode as QrCodeIcon } from "lucide-react";

import { useQuickConnectRedeem } from "@/client/hooks/use-auth";
import { detach } from "@/lib/detach";
import { quickConnectRefusalRoute } from "@/pages/auth/quick-connect/quick-connect-link";
import { m } from "@/paraglide/messages";

import { QuickConnectRedeemForm as SharedQuickConnectRedeemForm } from "../../quick-connect/components/quick-connect-redeem-form";

interface QuickConnectRedeemFormProps {
	onSuccess: () => void;
	onSwitchToPair: () => void;
	isInitiatingPair: boolean;
}

export function QuickConnectRedeemForm({ onSuccess, onSwitchToPair, isInitiatingPair }: QuickConnectRedeemFormProps) {
	const navigate = useNavigate();
	const quickConnectRedeemMutation = useQuickConnectRedeem();

	return (
		<SharedQuickConnectRedeemForm
			onRedeem={(code) => {
				quickConnectRedeemMutation.mutate(code, {
					onSuccess,
					onError: (error) => {
						// A pairing code is approved on a signed-in device, so the same code goes to the quick-connect page.
						if (quickConnectRefusalRoute(error) === "approve") {
							detach(navigate({ to: "/quick-connect", search: { code } }));
						}
					},
				});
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
