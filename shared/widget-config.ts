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

/** Each widget is `null` while it is off or not configured. */
export type WidgetConfig = {
	installments: InstallmentsConfig | null;
	quantityPromo: QuantityPromoConfig | null;
};
