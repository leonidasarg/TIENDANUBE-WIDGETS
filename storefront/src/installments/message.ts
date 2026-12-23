import type { CurrencyDetails } from "@tiendanube/nube-sdk-types";
import type { InstallmentsConfig } from "../../../shared/widget-config.ts";

export function formatMoney(amount: number, currency: CurrencyDetails): string {
	const [units, cents] = amount.toFixed(2).split(".");
	const grouped = units.replace(
		/\B(?=(\d{3})+$)/g,
		currency.thousands_separator,
	);
	return `${currency.display_short}${grouped}${currency.cents_separator}${cents}`;
}

export type InstallmentsOffer = {
	count: number;
	amount: string;
	total: string;
};

/** Returns `null` when the product should not announce installments. */
export function installmentsOffer(
	price: number,
	{ count, minPrice }: InstallmentsConfig,
	currency: CurrencyDetails,
): InstallmentsOffer | null {
	if (price <= 0 || price < minPrice) return null;
	return {
		count,
		amount: formatMoney(price / count, currency),
		total: formatMoney(price, currency),
	};
}
