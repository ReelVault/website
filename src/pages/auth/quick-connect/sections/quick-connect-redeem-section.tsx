import { Link } from "@tanstack/react-router";
import { ArrowLeft, Tv } from "lucide-react";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { AuthCard } from "../../components/auth-card";
import { QuickConnectRedeemForm } from "../components/quick-connect-redeem-form";

interface QuickConnectRedeemSectionProps {
	initialCode?: string;
	onRedeem: (code: string) => Promise<void> | void;
	isPending: boolean;
	error: Error | null;
	onSwitchToPair: () => void;
}

export function QuickConnectRedeemSection({
	initialCode = "",
	onRedeem,
	isPending,
	error,
	onSwitchToPair,
}: QuickConnectRedeemSectionProps) {
	return (
		<AuthCard
			icon={<Tv className="size-7" aria-hidden="true" />}
			title={m.auth_code_login_heading()}
			subtitle={m.auth_enter_one_time_code()}
		>
			<div className="mt-8">
				<QuickConnectRedeemForm
					initialCode={initialCode}
					onRedeem={onRedeem}
					isPending={isPending}
					error={error}
					errorTitle={m.auth_login_error()}
					description={m.auth_enter_other_device_code()}
					onSwitchToPair={onSwitchToPair}
					switchLabel={m.auth_show_this_device_qr()}
					switchIcon={<Tv className="size-4" aria-hidden="true" />}
					id="manual-qc-code"
					footer={
						<Link to="/auth/login" className="text-center">
							<Button tone="muted" type="button" variant="ghost" size="sm">
								<ArrowLeft className="size-4" />
								{m.auth_back_to_password_login()}
							</Button>
						</Link>
					}
				/>
			</div>
		</AuthCard>
	);
}
