import type { ReactNode } from "react";

import { PortalContainerContext } from "./portal-container-context";

export function PortalContainerProvider({ container, children }: { container: HTMLElement | null; children: ReactNode }) {
	return <PortalContainerContext.Provider value={container}>{children}</PortalContainerContext.Provider>;
}
