import { useLocation, useNavigate, useRouter as useTanStackRouter } from "@tanstack/react-router";
import { cn } from "cn";
import { useEffect, useState } from "react";

import { useQuickConnectRedeem } from "@/client/hooks/use-auth";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { SimpleAnimation } from "@/components/simple-animation";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { useSpatialNavigation } from "@/lib/use-spatial-navigation";
import { AuthBackdrop } from "@/pages/auth/components/auth-backdrop";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { QuickConnectHeader } from "./components/quick-connect-header";
import { useQuickConnectPairing } from "./hooks/use-quick-connect-pairing";
import {
	buildQuickConnectUrl,
	forgetPairCodeFromSignIn,
	hasQuickConnectParams,
	QUICK_CONNECT_PATH,
	quickConnectRefusalRoute,
	readPairCodeFromSignIn,
	readQuickConnectLink,
	rememberPairCodeForSignIn,
} from "./quick-connect-link";
import { QuickConnectSignedIn } from "./quick-connect-signed-in";
import { QuickConnectPairSection } from "./sections/quick-connect-pair-section";
import { QuickConnectRedeemSection } from "./sections/quick-connect-redeem-section";

type SignedOutMode = "pair" | "redeem";

export default function QuickConnectPage() {
	usePageTitle(m.auth_device_quick_connect());
	useSpatialNavigation();
	const navigate = useNavigate();
	const router = useTanStackRouter();
	const { user, isLoading: isUserLoading } = useCurrentUser();

	const href = useLocation({ select: (location) => location.href });
	const origin = typeof window !== "undefined" ? window.location.origin : "";
	// Read on mount only: the links are cleared from the URL below, so the screen keeps what it read.
	const [incoming] = useState(() => readQuickConnectLink({ href, origin }));
	const hasLinkParams = hasQuickConnectParams({ href, origin });
	// A pairing code kept across a sign-in redirect. The signed-in screen takes it, and it is dropped once signed in.
	const [keptPairCode] = useState(() => readPairCodeFromSignIn());

	// A signed-out visitor who opened a pairing link signs in first; the code is kept for the return, not put in the URL.
	const codeForLogin = !isUserLoading && user === null ? incoming.pair : undefined;

	const [mode, setMode] = useState<SignedOutMode>(incoming.voucher === undefined ? "pair" : "redeem");
	const redeemMutation = useQuickConnectRedeem();

	useEffect(() => {
		if (codeForLogin === undefined) return;

		rememberPairCodeForSignIn(codeForLogin);
		detach(navigate({ to: "/auth/login", search: { redirect: QUICK_CONNECT_PATH }, replace: true }));
	}, [codeForLogin, navigate]);

	useEffect(() => {
		if (!hasLinkParams || isUserLoading || codeForLogin !== undefined) return;

		detach(navigate({ to: QUICK_CONNECT_PATH, replace: true }));
	}, [hasLinkParams, isUserLoading, codeForLogin, navigate]);

	useEffect(() => {
		if (user !== null) forgetPairCodeFromSignIn();
	}, [user]);

	const isPairMode = mode === "pair" && user === null && codeForLogin === undefined;
	const {
		pairCode,
		pairExpiresAt,
		isExpired: isPairingExpired,
		isPending: isPairingPending,
		error: pairingError,
		startPairing,
		retry,
	} = useQuickConnectPairing({
		enabled: isPairMode,
		isUserLoading,
		hasUser: user !== null,
		onSuccess: () => {
			detach(navigate({ to: "/auth/profiles" }));
			detach(router.invalidate());
		},
	});

	const handleManualRedeem = async (code: string) => {
		try {
			await redeemMutation.mutateAsync(code);
			toast.success(m.auth_logged_in_successfully());
			await navigate({ to: "/auth/profiles" });
			await router.invalidate();
		} catch (error) {
			if (quickConnectRefusalRoute(error) === "approve") {
				// A pairing code is approved on a signed-in device: sign in first, and the kept code is taken after the return.
				rememberPairCodeForSignIn(code);
				await navigate({ to: "/auth/login", search: { redirect: QUICK_CONNECT_PATH } });

				return;
			}
			toastError(m.auth_login_error(), error);
		}
	};

	const qrUrl = buildQuickConnectUrl({ origin, kind: "pair", code: pairCode });

	const renderArea = () => {
		if (codeForLogin !== undefined) return <p className="text-muted-foreground text-center text-sm">{m.common_processing()}</p>;

		if (user !== null) {
			return <QuickConnectSignedIn user={user} initialCode={incoming.pair ?? keptPairCode ?? ""} onRedeem={handleManualRedeem} />;
		}

		if (mode === "pair") {
			return (
				<QuickConnectPairSection
					pairCode={pairCode}
					pairExpiresAt={pairExpiresAt}
					isExpired={isPairingExpired}
					qrUrl={qrUrl}
					isPending={isPairingPending}
					error={pairingError}
					onRetry={retry}
					onStartPairing={startPairing}
					onSwitchToRedeem={() => setMode("redeem")}
				/>
			);
		}

		return (
			<QuickConnectRedeemSection
				initialCode={incoming.voucher ?? ""}
				onRedeem={handleManualRedeem}
				isPending={redeemMutation.isPending}
				error={redeemMutation.error}
				onSwitchToPair={() => setMode("pair")}
			/>
		);
	};

	return (
		<div className="bg-background relative flex min-h-svh w-full flex-col overflow-hidden px-4 py-6 sm:px-6">
			<AuthBackdrop />
			<QuickConnectHeader hasUser={user !== null} />
			<main
				className={cn(
					"relative z-10 mx-auto flex w-full flex-1 flex-col items-center justify-center py-8",
					user !== null ? "max-w-3xl" : "max-w-md",
				)}
			>
				<h1 className="sr-only">{m.auth_device_quick_connect()}</h1>
				<SimpleAnimation direction="up" duration={260} className="w-full">
					{renderArea()}
				</SimpleAnimation>
			</main>
		</div>
	);
}
