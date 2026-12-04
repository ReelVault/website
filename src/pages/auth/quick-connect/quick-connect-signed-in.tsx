import { QuickConnectAuthorizeBox } from "./sections/quick-connect-authorize-box";
import { QuickConnectVoucherSection } from "./sections/quick-connect-voucher-section";

interface QuickConnectSignedInProps {
	user: { name: string };
	/** The pairing code from a link, if any. */
	initialCode: string;
	/** Redeems a login code that was entered in the approve box, on this device. */
	onRedeem: (code: string) => Promise<void>;
}

/** Signed-in quick connect: two blocks of equal weight, side by side from md and stacked below. */
export function QuickConnectSignedIn({ user, initialCode, onRedeem }: QuickConnectSignedInProps) {
	return (
		<div className="grid w-full gap-4 md:grid-cols-2">
			<QuickConnectAuthorizeBox initialCode={initialCode} user={user} onRedeem={onRedeem} />
			<QuickConnectVoucherSection />
		</div>
	);
}
