import { Text } from "@tiendanube/nube-sdk-jsx";
import type { NubeSDK, NubeSDKState } from "@tiendanube/nube-sdk-types";
import { styled, theme } from "@tiendanube/nube-sdk-ui";
import type { InstallmentsConfig } from "../../../shared/widget-config.ts";
import { installmentsMessage } from "./message.ts";
import {
	type SelectedVariant,
	currentPrice,
	readSelectedVariant,
} from "./price.ts";

const SLOT = "after_product_detail_price";

const Message = styled(Text)`
	margin: 8px 0;
	font-family: ${theme.typography.body.font};
	font-size: 16px;
	line-height: 1.4;
	font-weight: 600;
	color: ${theme.color.main.foreground};
`;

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
		const message =
			price === null
				? null
				: installmentsMessage(price, config, state.store.currency_details);
		if (message === shown) return;
		shown = message;
		if (message) nube.render(SLOT, <Message>{message}</Message>);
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
