/** What the server tells the storefront script to show in a store. */
export type InstallmentsConfig = {
	/** Number of interest-free installments the store offers. */
	count: number;
	/** The widget stays hidden for products cheaper than this. */
	minPrice: number;
};

/** Each widget is `null` while it is off or not configured. */
export type WidgetConfig = {
	installments: InstallmentsConfig | null;
};
