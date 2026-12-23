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

/** Products an item is for. With both lists empty, it is for every product. */
export type ProductScope = {
	/** Names, as the store wrote them. */
	categories: string[];
	productHandles: string[];
};

export type FaqConfig = {
	questions: (ProductScope & { question: string; answer: string })[];
};

export type SizeTable = ProductScope & {
	/** Such as "Calzas". Can be empty. */
	title: string;
	columns: string[];
	/** Each row has as many cells as there are columns. */
	rows: string[][];
	/** How to measure. Can be empty. */
	note: string;
};

export type SizeGuideConfig = { tables: SizeTable[] };

export type CouponPopupConfig = {
	title: string;
	/** Can be empty. */
	message: string;
	/** Code created by the store in Tiendanube. */
	coupon: string;
	/** ISO date from which it stops showing. `null` for no end. */
	endsAt: string | null;
	/** Wait before it opens, on the page where the visit starts. */
	delaySeconds: number;
};

export type SliderVideo = {
	/** Shown under the video. Can be empty. */
	title: string;
} & (
	| { type: "youtube"; id: string }
	| {
			type: "file";
			src: `https://${string}`;
			poster: `https://${string}` | null;
	  }
);

/** Shape of every card in the slider: 16:9 or 9:16. */
export type VideoFormat = "horizontal" | "vertical";

/** Before or after all the sections of the home page. */
export type VideoPosition = "top" | "bottom";

export type VideoSliderConfig = {
	/** Can be empty. */
	title: string;
	format: VideoFormat;
	position: VideoPosition;
	videos: SliderVideo[];
};

export type ReviewsConfig = {
	/** Whether the product page has the form to write a review. */
	acceptNew: boolean;
};

export type ProductReview = {
	author: string;
	/** From 1 to 5. */
	rating: number;
	comment: string;
	/** ISO date. */
	createdAt: string;
};

/** The published reviews of a product. */
export type ProductReviews = {
	/** Over every published review, not only the ones in the list. */
	average: number;
	count: number;
	/** The newest ones. */
	reviews: ProductReview[];
};

export type WheelPrize = {
	/** Such as "10% OFF". Short, to fit in a slice. */
	label: string;
	/** Code created by the store in Tiendanube, which sets the real discount. */
	coupon: string;
	/** Such as "Solo en vinos tintos". Empty when it is for the whole store. */
	condition: string;
	/** Slices of the wheel with this prize. */
	slices: number;
};

export type PrizeWheelConfig = {
	title: string;
	/** Can be empty. */
	message: string;
	prizes: WheelPrize[];
	/** Slices without a prize. */
	emptySlices: number;
	/** ISO date from which it stops showing. `null` for no end. */
	endsAt: string | null;
	/** Wait before it opens, on the page where the visit starts. */
	delaySeconds: number;
};

/** Each widget is `null` while it is off or not configured. */
export type WidgetConfig = {
	installments: InstallmentsConfig | null;
	quantityPromo: QuantityPromoConfig | null;
	countdownBanner: CountdownBannerConfig | null;
	freeShipping: FreeShippingConfig | null;
	faq: FaqConfig | null;
	sizeGuide: SizeGuideConfig | null;
	/** Also `null` while the prize wheel is on: only one window opens. */
	couponPopup: CouponPopupConfig | null;
	videoSlider: VideoSliderConfig | null;
	reviews: ReviewsConfig | null;
	prizeWheel: PrizeWheelConfig | null;
};
