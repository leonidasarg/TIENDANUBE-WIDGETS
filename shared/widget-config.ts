/** What the server tells the storefront script to show in a store. */
export type InstallmentsConfig = {
	/** Number of interest-free installments the store offers. */
	count: number;
	/** The widget stays hidden for products cheaper than this. */
	minPrice: number;
};

export type QuantityTier = {
	quantity: number;
	/** Discount on every unit, as a percentage. */
	percent: number;
	/** Text of the badge, such as "Más elegido". Empty for no badge. */
	label: string;
};

export type QuantityPromoConfig = {
	/** Sorted by quantity. A bigger quantity always has a bigger discount. */
	tiers: QuantityTier[];
	/** Handles of the products in the promotion. Empty means every product. */
	productHandles: string[];
	/** Whether products that already have a promotional price take part. */
	includeOnSale: boolean;
};

/** The bar on every page, the product page, or both. */
export type BannerPlacement = "bar" | "product" | "both";

export type CountdownBannerConfig = {
	message: string;
	/** ISO date when the banner disappears. `null` shows it without a clock. */
	endsAt: string | null;
	/** Code created by the store in Tiendanube. Empty for no coupon. */
	coupon: string;
	placement: BannerPlacement;
};

export type FreeShippingConfig = {
	/** Purchase amount that gets free shipping in Tiendanube. */
	minAmount: number;
	/** Who gets it, such as "a Mendoza". Empty when it has no limits. */
	scope: string;
	placement: BannerPlacement;
};

/** Each widget is `null` while it is off or not configured. */
export type WidgetConfig = {
	installments: InstallmentsConfig | null;
	quantityPromo: QuantityPromoConfig | null;
	countdownBanner: CountdownBannerConfig | null;
	freeShipping: FreeShippingConfig | null;
};
