import { useNavigate, useSearch, useRouter as useTanStackRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useQuickConnectAuthorize, useQuickConnectRedeem } from "@/client/hooks/use-auth";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { getSdkErrorMessage } from "@/client/sdk-error-message";
import { SimpleAnimation } from "@/components/simple-animation";
import { detach } from "@/lib/detach";
import { useSpatialNavigation } from "@/lib/use-spatial-navigation";
import { AuthBackdrop } from "@/pages/auth/components/auth-backdrop";
import { AuthPageShell } from "@/pages/auth/components/auth-card";
import { QuickConnectCard } from "@/pages/auth/quick-connect/quick-connect-card";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { QuickConnectHeader } from "./components/quick-connect-header";
import { useQuickConnectPairing } from "./hooks/use-quick-connect-pairing";
import { QuickConnectAuthorizeSection } from "./sections/quick-connect-authorize-section";
import { QuickConnectPairSection } from "./sections/quick-connect-pair-section";
import { QuickConnectRedeemSection } from "./sections/quick-connect-redeem-section";

export default function QuickConnectPage() {
	useSpatialNavigation();
	const navigate = useNavigate();
	const router = useTanStackRouter();
	const { user, profile, isLoading: isUserLoading } = useCurrentUser();

	const search = useSearch({ from: "/quick-connect" });
	const urlCode = search.code?.trim() ?? "";
	const urlRedeem = search.redeem?.trim() ?? "";

	const authorizeMutation = useQuickConnectAuthorize();
	const redeemMutation = useQuickConnectRedeem();

	const [unauthMode, setUnauthMode] = useState<"pair" | "redeem">(urlRedeem ? "redeem" : "pair");
	const [authorizedSuccess, setAuthorizedSuccess] = useState(false);

	const origin = typeof window !== "undefined" ? window.location.origin : "";

	const {
		pairCode,
		pairExpiresAt,
		isExpired: isPairingExpired,
		isPending: isPairingPending,
		error: pairingError,
		startPairing,
	} = useQuickConnectPairing({
		enabled: unauthMode === "pair",
		isUserLoading,
		hasUser: Boolean(user),
		urlRedeem,
		onSuccess: () => {
			detach(navigate({ to: "/auth/profiles" }));
			detach(router.invalidate());
		},
	});

	const handleAuthorizeScannedCode = () => {
		if (!urlCode || authorizeMutation.isPending) return;

		authorizeMutation.mutate(urlCode, {
			onSuccess: () => {
				setAuthorizedSuccess(true);
				toast.success(m.auth_device_linked_success());
			},
			onError: (error) => {
				toast.error(getSdkErrorMessage(error));
			},
		});
	};

	const handleManualRedeem = async (code: string) => {
		try {
			await redeemMutation.mutateAsync(code);
			toast.success(m.auth_logged_in_successfully());
			await navigate({ to: "/auth/profiles" });
			await router.invalidate();
		} catch (error) {
			toast.error(getSdkErrorMessage(error));
		}
	};

	// Signed in and no scanned code: the wide two-option hub. A scanned code keeps the narrow confirm card.
	const isSignedInHub = Boolean(user) && !urlCode;

	const qrUrl = pairCode ? `${origin}/quick-connect?code=${pairCode}` : "";

	const renderQuickConnectArea = () => {
		if (user && urlCode) {
			return (
				<QuickConnectAuthorizeSection
					user={user}
					profile={profile}
					urlCode={urlCode}
					authorizedSuccess={authorizedSuccess}
					isPending={authorizeMutation.isPending}
					onAuthorize={handleAuthorizeScannedCode}
				/>
			);
		}

		if (user) {
			return <QuickConnectCard />;
		}

		if (unauthMode === "pair") {
			return (
				<QuickConnectPairSection
					pairCode={pairCode}
					pairExpiresAt={pairExpiresAt}
					isExpired={isPairingExpired}
					qrUrl={qrUrl}
					isPending={isPairingPending}
					error={pairingError}
					onStartPairing={startPairing}
					onSwitchToRedeem={() => setUnauthMode("redeem")}
				/>
			);
		}

		return (
			<QuickConnectRedeemSection
				initialCode={urlRedeem}
				onRedeem={handleManualRedeem}
				isPending={redeemMutation.isPending}
				error={redeemMutation.error}
				onSwitchToPair={() => setUnauthMode("pair")}
			/>
		);
	};

	return (
		<AuthPageShell
			width={isSignedInHub ? "5xl" : "2xl"}
			className="px-4 py-6 sm:px-6"
			backdrop={<AuthBackdrop />}
			topSlot={<QuickConnectHeader hasUser={Boolean(user)} wide={isSignedInHub} />}
		>
			<SimpleAnimation direction="up" duration={260}>
				{renderQuickConnectArea()}
			</SimpleAnimation>
		</AuthPageShell>
	);
}
