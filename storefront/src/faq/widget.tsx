import type { NubeSDK, NubeSDKState } from "@tiendanube/nube-sdk-types";
import type { FaqConfig } from "../../../shared/widget-config.ts";
import { currentProduct, matchScope } from "../scope.ts";
import { FaqList } from "./list.tsx";

// Not `after_product_description`: Ipanema can have it twice in a page.
const SLOT = "after_product_detail_shipping_options";

export async function startFaq(
	nube: NubeSDK,
	pendingConfig: Promise<FaqConfig | null>,
) {
	const config = await pendingConfig;
	if (!config) return;
	let shown = false;

	const update = (state: Readonly<NubeSDKState>) => {
		// The page may have changed its slots, so render again.
		if (shown) nube.clearSlot(SLOT);
		const product = currentProduct(state);
		const questions = product
			? config.questions.filter((item) => matchScope(product, item))
			: [];
		shown = questions.length > 0;
		if (shown) nube.render(SLOT, <FaqList questions={questions} />);
	};

	nube.on("location:updated", update);
	update(nube.getState());
}
