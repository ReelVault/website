import { Component, type ErrorInfo, type ReactNode } from "react";

import { AlertTriangleIcon, HomeIcon, RefreshCwIcon } from "@/components/router/route-screen-icons";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { m } from "@/paraglide/messages";

interface RootErrorBoundaryProps {
	children: ReactNode;
	/** Reloads the page; injectable so tests can observe the retry action. */
	onReload?: () => void;
}

interface RootErrorBoundaryState {
	hasError: boolean;
}

/**
 * Last-resort boundary above the router and its providers: a render failure in
 * the root layout, a provider or the router itself still shows an actionable
 * screen instead of a blank document. Route-level failures keep using the
 * router's own error component.
 */
export class RootErrorBoundary extends Component<RootErrorBoundaryProps, RootErrorBoundaryState> {
	override state: RootErrorBoundaryState = { hasError: false };

	static getDerivedStateFromError(): RootErrorBoundaryState {
		return { hasError: true };
	}

	override componentDidCatch(error: Error, info: ErrorInfo): void {
		console.error("[ReelVault] Root render failed", error, info.componentStack);
	}

	override render() {
		if (!this.state.hasError) return this.props.children;

		const reload = this.props.onReload ?? (() => window.location.reload());

		return (
			<main
				id="main-content"
				tabIndex={-1}
				className="bg-background text-foreground relative flex min-h-svh w-full flex-col items-center justify-center p-6"
			>
				<div className="flex max-w-md flex-col items-center text-center">
					<div className="border-destructive/30 bg-destructive/10 text-destructive flex size-16 items-center justify-center rounded-2xl border">
						<AlertTriangleIcon className="size-8" />
					</div>
					<h1 className="mt-5 text-2xl font-black tracking-tight sm:text-3xl">{m.components_route_error_heading()}</h1>
					<p className="text-muted-foreground mt-2 text-sm leading-relaxed">{m.components_route_error_description()}</p>
					<div className="mt-6 flex flex-wrap items-center justify-center gap-3">
						<Button type="button" onClick={reload}>
							<RefreshCwIcon className="size-4" />
							{m.common_try_again()}
						</Button>
						<a href="/" className={buttonVariants({ variant: "outline", className: "gap-2 rounded-xl" })}>
							<HomeIcon className="size-4" />
							{m.components_go_home()}
						</a>
					</div>
				</div>
			</main>
		);
	}
}
