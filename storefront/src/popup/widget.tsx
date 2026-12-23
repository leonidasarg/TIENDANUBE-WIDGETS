import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import type { CouponPopupConfig } from "../../../shared/widget-config.ts";
import { endLabel } from "../countdown/time.ts";
import { MODAL_SLOT, openOncePerVisit } from "../visit.ts";
import { PopupCard } from "./card.tsx";

export async function startCouponPopup(
	nube: NubeSDK,
	pendingConfig: Promise<CouponPopupConfig | null>,
) {
	const config = await pendingConfig;
	if (!config) return;

	const { title, message, coupon, delaySeconds } = config;
	const endsAt = config.endsAt === null ? null : Date.parse(config.endsAt);
	await openOncePerVisit(nube, {
		key: "coupon-popup-seen",
		delaySeconds,
		endsAt,
		open: () =>
			nube.render(
				MODAL_SLOT,
				<PopupCard
					title={title}
					message={message}
					coupon={coupon}
					end={endsAt === null ? null : endLabel(endsAt)}
					onClose={() => nube.clearSlot(MODAL_SLOT)}
				/>,
			),
	});
}
