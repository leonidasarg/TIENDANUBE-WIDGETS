import type {
	NubeSDK,
	NubeSDKState,
	ProductDetails,
} from "@tiendanube/nube-sdk-types";
import type {
	SizeGuideConfig,
	SizeTable,
} from "../../../shared/widget-config.ts";
import { currentProduct, matchScope } from "../scope.ts";
import { SizeGuide } from "./guide.tsx";

// Above the variants in Ipanema, but below the buy button in Patagonia. The
// slots above the button in both are taken by other widgets.
const SLOT = "after_product_detail_payment_options";

/** The tables of the product, or else of its category, or else the general ones. */
export function tablesFor(
	product: ProductDetails,
	{ tables }: SizeGuideConfig,
): SizeTable[] {
	for (const level of ["product", "category", "all"] as const) {
		const found = tables.filter(
			(table) => matchScope(product, table) === level,
		);
		if (found.length > 0) return found;
	}
	return [];
}

export async function startSizeGuide(
	nube: NubeSDK,
	pendingConfig: Promise<SizeGuideConfig | null>,
) {
	const config = await pendingConfig;
	if (!config) return;
	let shown = false;

	const update = (state: Readonly<NubeSDKState>) => {
		// The page may have changed its slots, so render again.
		if (shown) nube.clearSlot(SLOT);
		const product = currentProduct(state);
		const tables = product ? tablesFor(product, config) : [];
		shown = tables.length > 0;
		if (shown) nube.render(SLOT, <SizeGuide tables={tables} />);
	};

	nube.on("location:updated", update);
	update(nube.getState());
}
