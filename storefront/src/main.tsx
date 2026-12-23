import { useSignals } from "@tiendanube/nube-sdk-signals";
import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import type { WidgetConfig } from "../../shared/widget-config.ts";
import { startCountdownBanner } from "./countdown/widget.tsx";
import { startFaq } from "./faq/widget.tsx";
import { startInstallments } from "./installments/widget.tsx";
import { startCouponPopup } from "./popup/widget.tsx";
import { startQuantityPromo } from "./quantity/widget.tsx";
import { startReviews } from "./reviews/widget.tsx";
import { startFreeShipping } from "./shipping/widget.tsx";
import { startSizeGuide } from "./sizes/widget.tsx";
import { startVideoSlider } from "./videos/widget.tsx";
import { startPrizeWheel } from "./wheel/widget.tsx";

/** Replaced at build time, see tsup.config.js. */
declare const __SERVER_URL__: string;

// NubeSDK runs one script per app, so every widget starts from here.
export function App(nube: NubeSDK) {
	useSignals(nube);
	const config = fetchConfig(nube.getState().store.id);
	startInstallments(
		nube,
		config.then(({ installments }) => installments),
	);
	startQuantityPromo(
		nube,
		config.then(({ quantityPromo }) => quantityPromo),
	);
	startCountdownBanner(
		nube,
		config.then(({ countdownBanner }) => countdownBanner),
	);
	startFreeShipping(
		nube,
		config.then(({ freeShipping }) => freeShipping),
	);
	startFaq(
		nube,
		config.then(({ faq }) => faq),
	);
	startSizeGuide(
		nube,
		config.then(({ sizeGuide }) => sizeGuide),
	);
	startCouponPopup(
		nube,
		config.then(({ couponPopup }) => couponPopup),
	);
	// Before the videos: both can use `before_footer`, on different pages, and
	// this one has to leave it free first.
	startReviews(
		nube,
		config.then(({ reviews }) => reviews),
		__SERVER_URL__,
	);
	startVideoSlider(
		nube,
		config.then(({ videoSlider }) => videoSlider),
	);
	startPrizeWheel(
		nube,
		config.then(({ prizeWheel }) => prizeWheel),
	);
}

async function fetchConfig(storeId: number): Promise<WidgetConfig> {
	try {
		const response = await fetch(`${__SERVER_URL__}/widget/config/${storeId}`);
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		return await response.json();
	} catch (error) {
		// The product page keeps working, only without widgets.
		console.warn("[widgets] No se pudo leer la configuración", error);
		return {
			installments: null,
			quantityPromo: null,
			countdownBanner: null,
			freeShipping: null,
			faq: null,
			sizeGuide: null,
			couponPopup: null,
			videoSlider: null,
			reviews: null,
			prizeWheel: null,
		};
	}
}
