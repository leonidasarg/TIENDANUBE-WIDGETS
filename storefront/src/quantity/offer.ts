import type {
	CurrencyDetails,
	NubeSDKState,
	ProductVariant,
} from "@tiendanube/nube-sdk-types";
import type {
	QuantityPromoConfig,
	QuantityTier,
} from "../../../shared/widget-config.ts";
import { formatMoney } from "../installments/message.ts";

export type SelectedVariant = { productId: number; variantId: number };

/** Reads the variant that `product:variant_selected` carries. */
export function readSelectedVariant(
	eventPayload: Record<string, unknown> | null | undefined,
): SelectedVariant | null {
	const { product_id, id } = eventPayload ?? {};
	if (typeof product_id !== "number" || typeof id !== "number") return null;
	return { productId: product_id, variantId: id };
}

export type QuantityOption = {
	quantity: number;
	percent: number;
	label: string;
	total: string;
	/** The three below are `null` when there is no discount. */
	unitPrice: string | null;
	fullTotal: string | null;
	savings: string | null;
};

export type QuantityOffer = SelectedVariant & { options: QuantityOption[] };

/** Returns `null` when the page should not announce the promotion. */
export function quantityOffer(
	state: Readonly<NubeSDKState>,
	selected: SelectedVariant | null,
	{ tiers, productHandles, includeOnSale }: QuantityPromoConfig,
): QuantityOffer | null {
	const { page } = state.location;
	if (page.type !== "product") return null;
	const { product } = page.data;

	if (
		productHandles.length > 0 &&
		!Object.values(product.handle).some((handle) =>
			productHandles.includes(String(handle)),
		)
	) {
		return null;
	}

	// The state does not say which variant is selected when the page opens.
	// With several, wait for the event: adding a guess would sell another one.
	const variant =
		selected?.productId === product.id
			? product.variants.find(({ id }) => id === selected.variantId)
			: product.variants.length === 1
				? product.variants[0]
				: undefined;
	if (!variant?.price || !/^\d+(\.\d+)?$/.test(variant.price)) return null;
	const price = Number(variant.price);
	if (price <= 0 || (variant.has_promotional_price && !includeOnSale)) {
		return null;
	}

	const available = tiers.filter(({ quantity }) => hasStock(variant, quantity));
	if (available.length === 0) return null;

	const currency = state.store.currency_details;
	return {
		productId: product.id,
		variantId: variant.id,
		options: [{ quantity: 1, percent: 0, label: "" }, ...available].map(
			(tier) => option(price, tier, currency),
		),
	};
}

const hasStock = (variant: ProductVariant, quantity: number) =>
	!variant.stock_management ||
	variant.stock === null ||
	variant.stock >= quantity;

function option(
	price: number,
	{ quantity, percent, label }: QuantityTier,
	currency: CurrencyDetails,
): QuantityOption {
	const cents = Math.round(price * 100);
	const fullTotal = cents * quantity;
	const total = Math.round((fullTotal * (100 - percent)) / 100);
	const money = (value: number) => formatMoney(value / 100, currency);
	return {
		quantity,
		percent,
		label,
		total: money(total),
		unitPrice: percent > 0 ? money(total / quantity) : null,
		fullTotal: percent > 0 ? money(fullTotal) : null,
		savings: percent > 0 ? money(fullTotal - total) : null,
	};
}
