import type { ErrorComponentProps } from "@tanstack/react-router";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { Suspense, use } from "react";

import { AccessDeniedState, ServerUnreachableState } from "@/components/auth/auth-state-screens";
import { useIsInsideMainLandmark } from "@/components/router/main-landmark-scope";
import { AlertTriangleIcon, HomeIcon, RefreshCwIcon } from "@/components/router/route-screen-icons";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { authErrorKind } from "@/utils/auth-error-state";
import type { translateError as translateErrorFn } from "@/utils/translate-error";

type TranslateError = typeof translateErrorFn;

let translatorPromise: Promise<TranslateError | null> | undefined;

/**
 * Loaded on demand: the error catalog is ~20 KB br and this screen only renders
 * after a failed route, so it must not sit in the eager graph.
 */
async function loadTranslateErrorModule(): Promise<TranslateError | null> {
	try {
		const mod = await import("@/utils/translate-error");

		return mod.translateError;
	} catch {
		// Do not cache the failure — the next error screen retries the import.
		translatorPromise = undefined;

		return null;
	}
}

function loadTranslateError(): Promise<TranslateError | null> {
	translatorPromise ??= loadTranslateErrorModule();

	return translatorPromise;
}

function ErrorDescription({ error }: { error: unknown }) {
	const translateError = use(loadTranslateError());

	return <>{translateError ? translateError(error, m.components_route_error_description()) : m.components_route_error_description()}</>;
}

export function RouteErrorScreen({ error, reset }: ErrorComponentProps) {
	const navigate = useNavigate();
	const router = useRouter();
	// `reset()` alone only re-renders the boundary — it never re-runs a failed
	// `beforeLoad`/loader. Invalidating first reloads the active matches (and
	// moves the boundary's reset key), so the retry gets a real second attempt.
	const retry = () => {
		detach(router.invalidate());
		reset();
	};
	const kind = authErrorKind(error);
	// Inside a layout landmark (admin/user) this screen is a nested block, not
	// a second main; at the root or in the web layout it is the sole landmark.
	const nested = useIsInsideMainLandmark();

	// Guard failures that reached the boundary keep the same three states as the
	// live guard. Unrelated render errors keep the generic screen below.
	if (kind === "network") return <ServerUnreachableState error={error instanceof Error ? error : null} nested={nested} onRetry={retry} />;
	if (kind === "denied") return <AccessDeniedState nested={nested} onBack={() => detach(navigate({ to: "/dashboard" }))} />;

	const Shell = nested ? "div" : "main";
	// Standalone, this screen is the page's only landmark, so it carries the
	// shared skip-link/focus anchor itself; nested, the layout's main has it.
	const shellAnchor = nested ? {} : { id: "main-content", tabIndex: -1 };

	return (
		<Shell {...shellAnchor} className="text-foreground relative flex min-h-[60vh] w-full flex-col items-center justify-center p-6">
			<div className="pointer-events-none absolute top-1/2 left-1/2 size-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--destructive)_12%,transparent)_0%,transparent_70%)]" />

			<div className="relative z-10 flex max-w-md flex-col items-center text-center">
				<div className="border-destructive/30 bg-destructive/10 text-destructive shadow-destructive/10 flex size-16 items-center justify-center rounded-2xl border shadow-lg">
					<AlertTriangleIcon className="size-8" />
				</div>

				<h1 className="mt-5 text-2xl font-black tracking-tight sm:text-3xl">{m.components_route_error_heading()}</h1>
				<p className="text-muted-foreground mt-2 text-sm leading-relaxed">
					<Suspense fallback={m.components_route_error_description()}>
						<ErrorDescription error={error} />
					</Suspense>
				</p>

				<div className="mt-6 flex flex-wrap items-center justify-center gap-3">
					{
						<Button type="button" onClick={retry}>
							<RefreshCwIcon className="size-4" />
							{m.common_try_again()}
						</Button>
					}
					<Link to="/dashboard" className={buttonVariants({ variant: "outline", className: "gap-2 rounded-xl" })}>
						<HomeIcon className="size-4" />
						{m.components_go_home()}
					</Link>
				</div>
			</div>
		</Shell>
	);
}
