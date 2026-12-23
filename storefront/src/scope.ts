import type { NubeSDKState, ProductDetails } from "@tiendanube/nube-sdk-types";
import type { ProductScope } from "../../shared/widget-config.ts";

/** How closely an item is aimed at a product. `null` when it is for others. */
export type ScopeMatch = "product" | "category" | "all" | null;

export function currentProduct(
	state: Readonly<NubeSDKState>,
): ProductDetails | null {
	const { page } = state.location;
	return page.type === "product" ? page.data.product : null;
}

export function matchScope(
	{ handle, categories: productCategories = [] }: ProductDetails,
	{ categories, productHandles }: ProductScope,
): ScopeMatch {
	if (categories.length === 0 && productHandles.length === 0) return "all";
	if (
		Object.values(handle).some((value) =>
			productHandles.includes(String(value).toLowerCase()),
		)
	) {
		return "product";
	}
	const names = new Set(categories.map(normalize));
	return productCategories.some(({ name }) => names.has(normalize(name)))
		? "category"
		: null;
}

/** The store types the names by hand, so accents and capitals do not count. */
const normalize = (name: string) =>
	name
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.replace(/\s+/g, " ")
		.trim()
		.toLowerCase();
