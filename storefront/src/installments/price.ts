import type { NubeSDKState, ProductVariant } from "@tiendanube/nube-sdk-types";

export type SelectedVariant = Pick<ProductVariant, "product_id" | "price">;

/** Reads the variant that `product:variant_selected` carries. */
export function readSelectedVariant(
	eventPayload: Record<string, unknown> | null | undefined,
): SelectedVariant | null {
	const { product_id, price } = eventPayload ?? {};
	if (typeof product_id !== "number") return null;
	return { product_id, price: typeof price === "string" ? price : null };
}

/**
 * The price on display in the product page, or `null` when it is not known.
 *
 * The state does not say which variant is selected when the page opens. If the
 * variants have different prices, this waits for the selection event instead
 * of guessing, so the widget never announces the amount of another variant.
 */
export function currentPrice(
	state: Readonly<NubeSDKState>,
	selected: SelectedVariant | null,
): number | null {
	const { page } = state.location;
	if (page.type !== "product") return null;

	const { product } = page.data;
	if (selected?.product_id === product.id) return parsePrice(selected.price);

	const prices = new Set(product.variants.map(({ price }) => price));
	if (prices.size !== 1) return null;
	const [price] = prices;
	return parsePrice(price);
}

function parsePrice(price: string | null): number | null {
	// Anything but a plain decimal such as "20000.00" would be a guess.
	return price !== null && /^\d+(\.\d+)?$/.test(price) ? Number(price) : null;
}
