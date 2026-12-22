import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import type { CouponPopupConfig } from "../../../shared/widget-config.ts";
import { endLabel } from "../countdown/time.ts";
import { PopupCard } from "./card.tsx";

const SLOT = "modal_content";
const SEEN_KEY = "coupon-popup-seen";
/**
 * A visit ends after 4 hours without opening a page. Session storage would show
 * the popup again in every new tab.
 */
const VISIT_SECONDS = 4 * 60 * 60;

export async function startCouponPopup(
	nube: NubeSDK,
	pendingConfig: Promise<CouponPopupConfig | null>,
) {
	const config = await pendingConfig;
	if (!config) return;

	const { title, message, coupon, delaySeconds } = config;
	const endsAt = config.endsAt === null ? null : Date.parse(config.endsAt);
	const storage = nube.getBrowserAPIs().asyncLocalStorage;
	const markSeen = () => storage.setItem(SEEN_KEY, "1", VISIT_SECONDS);

	/** Also extends the visit when the popup was already shown. */
	const wasSeen = async () => {
		if ((await storage.getItem(SEEN_KEY)) === null) return false;
		await markSeen();
		return true;
	};
	// The checkout is for paying: no popup there.
	const canShow = () =>
		nube.getState().location.page.type !== "checkout" &&
		(endsAt === null || endsAt > Date.now());

	const show = async () => {
		// Another tab may have shown it during the wait.
		if (!canShow() || (await wasSeen())) return;
		// Saved first: if it can't be remembered, it would show on every page.
		await markSeen();
		nube.render(
			SLOT,
			<PopupCard
				title={title}
				message={message}
				coupon={coupon}
				end={endsAt === null ? null : endLabel(endsAt)}
				onClose={() => nube.clearSlot(SLOT)}
			/>,
		);
	};

	const warn = (error: unknown) =>
		console.warn("[widgets] No se pudo mostrar el popup", error);

	try {
		if (await wasSeen()) return;
	} catch (error) {
		warn(error);
		return;
	}
	setTimeout(() => show().catch(warn), delaySeconds * 1000);
}
