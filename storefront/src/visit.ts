import type { NubeSDK } from "@tiendanube/nube-sdk-types";

/** Shared by every widget that opens a window, so only one of them can use it. */
export const MODAL_SLOT = "modal_content";
/**
 * A visit ends after 4 hours without opening a page. Session storage would open
 * the window again in every new tab.
 */
const VISIT_SECONDS = 4 * 60 * 60;

/** Opens a window once per visit, after a wait and never in the checkout. */
export async function openOncePerVisit(
	nube: NubeSDK,
	{
		key,
		delaySeconds,
		endsAt,
		open,
	}: {
		/** Where the browser remembers that it was shown. */
		key: string;
		delaySeconds: number;
		endsAt: number | null;
		open: () => void;
	},
) {
	const storage = nube.getBrowserAPIs().asyncLocalStorage;
	const markSeen = () => storage.setItem(key, "1", VISIT_SECONDS);

	/** Also extends the visit when the window was already shown. */
	const wasSeen = async () => {
		if ((await storage.getItem(key)) === null) return false;
		await markSeen();
		return true;
	};
	// The checkout is for paying: no window there.
	const canShow = () =>
		nube.getState().location.page.type !== "checkout" &&
		(endsAt === null || endsAt > Date.now());

	const show = async () => {
		// Another tab may have shown it during the wait.
		if (!canShow() || (await wasSeen())) return;
		// Saved first: if it can't be remembered, it would show on every page.
		await markSeen();
		open();
	};

	const warn = (error: unknown) =>
		console.warn(`[widgets] No se pudo mostrar la ventana (${key})`, error);

	try {
		if (await wasSeen()) return;
	} catch (error) {
		warn(error);
		return;
	}
	setTimeout(() => show().catch(warn), delaySeconds * 1000);
}
