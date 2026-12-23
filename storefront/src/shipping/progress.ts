import type { CurrencyDetails, NubeSDKState } from "@tiendanube/nube-sdk-types";
import type { FreeShippingConfig } from "../../../shared/widget-config.ts";
import { formatMoney } from "../installments/message.ts";

export type ShippingProgress = {
	message: string;
	/** How much of the minimum is in the cart. `null` while it is empty. */
	percent: number | null;
};

/** Returns `null` when the bar should not say anything about this cart. */
export function shippingProgress(
	{ cart, store }: Readonly<NubeSDKState>,
	{ minAmount, scope }: FreeShippingConfig,
): ShippingProgress | null {
	const items = cart?.items ?? [];
	if (items.length === 0) {
		return {
			message: startingAt({ minAmount, scope }, store.currency_details),
			percent: null,
		};
	}
	// These products ship for free on their own, whatever the amount.
	if (items.every(({ free_shipping }) => free_shipping)) return null;

	const amount = cartAmount(cart);
	if (amount === null) return null;
	const missing = Math.round(minAmount * 100) - Math.round(amount * 100);
	if (missing <= 0) {
		return {
			message: withScope("¡Llegaste al envío gratis", scope, "!"),
			percent: 100,
		};
	}
	const money = shortMoney(missing / 100, store.currency_details);
	return {
		message: withScope(`Te faltan ${money} para el envío gratis`, scope),
		percent: Math.floor((amount / minAmount) * 100),
	};
}

/** The label of the product page, or `null` when it does not apply. */
export function productLabel(
	{ location, store }: Readonly<NubeSDKState>,
	config: FreeShippingConfig,
): string | null {
	const { page } = location;
	if (page.type !== "product") return null;
	const { free_shipping, requires_shipping } = page.data.product;
	// With free shipping of its own, a minimum would be wrong.
	if (free_shipping || requires_shipping === false) return null;
	return startingAt(config, store.currency_details);
}

const startingAt = (
	{ minAmount, scope }: Pick<FreeShippingConfig, "minAmount" | "scope">,
	currency: CurrencyDetails,
) =>
	`${withScope("Envío gratis", scope)} desde ${shortMoney(minAmount, currency)}`;

const withScope = (text: string, scope: string, end = "") =>
	`${text}${scope && ` ${scope}`}${end}`;

/** "$50.000" instead of "$50.000,00". */
function shortMoney(amount: number, currency: CurrencyDetails) {
	const money = formatMoney(amount, currency);
	const noCents = `${currency.cents_separator}00`;
	return money.endsWith(noCents) ? money.slice(0, -noCents.length) : money;
}

/**
 * What counts toward the minimum, or `null` when it is not known.
 *
 * The checkout compares the minimum after discounts. A coupon applied there
 * lowers `total` but leaves `discount_coupon` at 0, so this takes the lowest
 * reading. Tiendanube only recalculates that discount in the checkout, so after
 * a change in the cart it can be out of date, as in the theme's own notice.
 */
function cartAmount({ items, prices }: NubeSDKState["cart"]): number | null {
	let sum = 0;
	for (const { price, quantity } of items) {
		if (!/^\d+(\.\d+)?$/.test(String(price))) return null;
		sum += Number(price) * quantity;
	}
	const discounted =
		prices?.subtotal -
		Math.abs(prices?.discount_coupon ?? 0) -
		Math.abs(prices?.discount_promotion ?? 0) -
		Math.abs(prices?.discount_gateway ?? 0);
	const charged = prices?.total - (prices?.shipping ?? 0);
	const readings = [sum];
	if (Number.isFinite(discounted)) readings.push(discounted);
	// Tiendanube fills the prices it does not know with 0.
	if (prices?.total > 0 && Number.isFinite(charged)) readings.push(charged);
	return Math.max(0, Math.min(...readings));
}
