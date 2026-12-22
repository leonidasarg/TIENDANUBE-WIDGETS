import type { NubeSDK, NubeSDKState } from "@tiendanube/nube-sdk-types";
import type { InstallmentsConfig } from "../../../shared/widget-config.ts";
import { InstallmentsCard } from "./card.tsx";
import { installmentsOffer } from "./message.ts";
import {
	type SelectedVariant,
	currentPrice,
	readSelectedVariant,
} from "./price.ts";

const SLOT = "after_product_detail_price";

export async function startInstallments(
	nube: NubeSDK,
	pendingConfig: Promise<InstallmentsConfig | null>,
) {
	let config: InstallmentsConfig | null = null;
	let selected: SelectedVariant | null = null;
	let shown: string | null = null;

	const update = (state: Readonly<NubeSDKState>) => {
		if (!config) return;
		const price = currentPrice(state, selected);
		const offer =
			price === null
				? null
				: installmentsOffer(price, config, state.store.currency_details);
		const next = offer && JSON.stringify(offer);
		if (next === shown) return;
		shown = next;
		if (offer) nube.render(SLOT, <InstallmentsCard {...offer} />);
		else nube.clearSlot(SLOT);
	};

	// Listen before the configuration arrives: the store may announce the
	// initial variant while the request is still on its way.
	nube.on("product:variant_selected", (state) => {
		selected = readSelectedVariant(state.eventPayload);
		update(state);
	});
	nube.on("location:updated", (state) => {
		// The page may have changed its slots, so render again.
		shown = null;
		update(state);
	});

	config = await pendingConfig;
	update(nube.getState());
}
