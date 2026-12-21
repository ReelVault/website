import { useEffect, useRef, useState } from "react";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

/**
 * Structural views of the runtime APIs this file uses defensively, the same
 * pattern as `CryptoLike` in id-utils.ts: the lib.dom types declare
 * `navigator.clipboard` always present and `document.execCommand` deprecated,
 * but in insecure contexts (plain-HTTP LAN origins, explicitly supported) the
 * Clipboard API is absent at runtime and `execCommand` is the only copy path.
 */
interface ClipboardLike {
	writeText?: ((data: string) => Promise<void>) | undefined;
}

interface NavigatorLike {
	clipboard?: ClipboardLike | undefined;
}

interface LegacyCopyDocument {
	execCommand?: ((commandId: string) => boolean) | undefined;
}

/**
 * Legacy copy path for contexts without the Clipboard API: a selected
 * temporary textarea + `execCommand("copy")`. Resolves to whether the browser
 * reported the copy.
 */
function copyWithTextarea(text: string): boolean {
	if (typeof document === "undefined") return false;

	const legacyDocument: LegacyCopyDocument = document;
	if (typeof legacyDocument.execCommand !== "function") return false;

	const textarea = document.createElement("textarea");
	textarea.value = text;
	textarea.setAttribute("readonly", "");
	textarea.style.position = "fixed";
	textarea.style.opacity = "0";

	// Selecting the textarea steals focus and the document selection; save both
	// so the copy leaves the page exactly as the user left it.
	let activeElement: Element | null = null;
	let selection: Selection | null = null;
	let savedRange: Range | null = null;
	try {
		activeElement = document.activeElement;
		selection = document.getSelection();
		if (selection !== null && selection.rangeCount > 0) savedRange = selection.getRangeAt(0).cloneRange();

		document.body.appendChild(textarea);
		textarea.select();

		return legacyDocument.execCommand("copy");
	} catch {
		return false;
	} finally {
		textarea.remove();
		try {
			if (selection !== null && savedRange !== null) {
				selection.removeAllRanges();
				selection.addRange(savedRange);
			}
			if (activeElement instanceof HTMLElement) activeElement.focus({ preventScroll: true });
		} catch {
			// Restoring focus/selection is best-effort; the copy result stands.
		}
	}
}

/** Copies text and toasts the outcome; resolves to whether the copy succeeded. */
export async function copyToClipboard(text: string, label: string): Promise<boolean> {
	const navigatorLike: NavigatorLike = typeof navigator === "undefined" ? {} : navigator;
	const clipboard = navigatorLike.clipboard;
	let copied = false;
	if (typeof clipboard?.writeText === "function") {
		try {
			await clipboard.writeText(text);
			copied = true;
		} catch {
			// Permission denied and similar: the textarea fallback below may still copy.
		}
	}
	if (!copied) copied = copyWithTextarea(text);

	if (copied) {
		toast.success(m.utils_copied_label({ label }));
	} else {
		toast.error(m.utils_copy_failed_label({ label }));
	}

	return copied;
}

/** Copies the absolute link to an entity (origin + path). */
export function copyEntityLink(path: string, label: string) {
	return copyToClipboard(`${window.location.origin}${path}`, label);
}

export function useCopyToClipboard(resetMs = 2000) {
	const [hasCopied, setHasCopied] = useState(false);
	const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(
		() => () => {
			if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
		},
		[],
	);

	const markCopied = () => {
		setHasCopied(true);
		if (resetTimerRef.current) clearTimeout(resetTimerRef.current);

		resetTimerRef.current = setTimeout(() => {
			resetTimerRef.current = null;
			setHasCopied(false);
		}, resetMs);
	};

	const reset = () => {
		if (resetTimerRef.current) {
			clearTimeout(resetTimerRef.current);
			resetTimerRef.current = null;
		}

		setHasCopied(false);
	};

	const copy = async (text: string, label: string) => {
		if (await copyToClipboard(text, label)) markCopied();
	};

	return { hasCopied, copy, markCopied, reset };
}
