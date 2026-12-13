import { createContext, type ReactNode, useContext } from "react";

/**
 * Layouts that render the page's only `<main id="main-content">` themselves
 * (admin, user) provide this scope around their outlet. Error and not-found
 * screens rendering inside that landmark must not add a second `<main>` —
 * they read this context and render a plain `<div>` instead. Everywhere else
 * (root route, web layout whose pages anchor their own landmark, auth
 * screens) the screens keep their own sole `<main>`.
 */
const MainLandmarkScopeContext = createContext(false);

export function MainLandmarkScope({ children }: { children: ReactNode }) {
	return <MainLandmarkScopeContext.Provider value>{children}</MainLandmarkScopeContext.Provider>;
}

export function useIsInsideMainLandmark(): boolean {
	return useContext(MainLandmarkScopeContext);
}
