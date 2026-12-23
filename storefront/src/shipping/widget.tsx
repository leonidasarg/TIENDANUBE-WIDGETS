import type { NubeSDK, NubeSDKState } from "@tiendanube/nube-sdk-types";
import type { FreeShippingConfig } from "../../../shared/widget-config.ts";
import { ShippingBar, ShippingLabel } from "./banner.tsx";
import { productLabel, shippingProgress } from "./progress.ts";

// The countdown banner uses the top bar.
const BAR_SLOT = "bar_bottom_sticky";
const PRODUCT_SLOT = "after_product_detail_add_to_cart";

export async function startFreeShipping(
	nube: NubeSDK,
	pendingConfig: Promise<FreeShippingConfig | null>,
) {
	const config = await pendingConfig;
	if (!config) return;
	const { placement } = config;
	let shownBar: string | null = null;
	let shownLabel: string | null = null;

	const updateBar = (state: Readonly<NubeSDKState>, pageChanged = false) => {
		if (placement === "product") return;
		// The checkout already shows the real shipping cost.
		const progress =
			state.location.page.type === "checkout"
				? null
				: shippingProgress(state, config);
		const next = progress && JSON.stringify(progress);
		if (next === shownBar && !(pageChanged && next)) return;
		shownBar = next;
		if (progress) nube.render(BAR_SLOT, <ShippingBar {...progress} />);
		else nube.clearSlot(BAR_SLOT);
	};

	const updateLabel = (state: Readonly<NubeSDKState>, pageChanged = false) => {
		if (placement === "bar") return;
		const message = productLabel(state, config);
		if (message === shownLabel && !(pageChanged && message)) return;
		shownLabel = message;
		if (message) nube.render(PRODUCT_SLOT, <ShippingLabel message={message} />);
		else nube.clearSlot(PRODUCT_SLOT);
	};

	nube.on("cart:update", (state) => updateBar(state));
	nube.on("location:updated", (state) => {
		// The page may have changed its slots, so render again. This also fires
		// after adding to the cart: clearing first would make the bar blink.
		updateBar(state, true);
		updateLabel(state, true);
	});
	const state = nube.getState();
	updateBar(state);
	updateLabel(state);
}
