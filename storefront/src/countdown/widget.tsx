import { signal } from "@tiendanube/nube-sdk-signals";
import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import type { CountdownBannerConfig } from "../../../shared/widget-config.ts";
import { BannerBar, BannerCard, type ClockSignals } from "./banner.tsx";
import { type TimeLeft, endLabel, timeLeft } from "./time.ts";

const BAR_SLOT = "bar_top_sticky";
const PRODUCT_SLOT = "before_product_detail_price";
type Slot = typeof BAR_SLOT | typeof PRODUCT_SLOT;

const UNITS = ["days", "hours", "minutes", "seconds"] as const;

export async function startCountdownBanner(
	nube: NubeSDK,
	pendingConfig: Promise<CountdownBannerConfig | null>,
) {
	const config = await pendingConfig;
	if (!config) return;

	const { message, coupon, placement } = config;
	const endsAt = config.endsAt === null ? null : Date.parse(config.endsAt);
	const clock: ClockSignals | null =
		endsAt === null
			? null
			: {
					days: signal(""),
					hours: signal(""),
					minutes: signal(""),
					seconds: signal(""),
				};
	const shown = new Set<Slot>();
	let withDays = false;
	let timer: ReturnType<typeof setTimeout> | undefined;

	const setClock = (left: TimeLeft) => {
		if (!clock) return;
		for (const unit of UNITS) {
			clock[unit].value = String(left[unit]).padStart(2, "0");
		}
	};

	const hide = (slot: Slot) => {
		if (shown.delete(slot)) nube.clearSlot(slot);
	};

	const render = () => {
		const { type } = nube.getState().location.page;
		const banner = { message, coupon, clock, withDays };
		// The checkout is for paying: no banner there.
		if (placement !== "product" && type !== "checkout") {
			nube.render(BAR_SLOT, <BannerBar {...banner} />);
			shown.add(BAR_SLOT);
		} else hide(BAR_SLOT);
		if (placement !== "bar" && type === "product") {
			const end = endsAt === null ? null : endLabel(endsAt);
			nube.render(PRODUCT_SLOT, <BannerCard {...banner} end={end} />);
			shown.add(PRODUCT_SLOT);
		} else hide(PRODUCT_SLOT);
	};

	const update = (pageChanged: boolean) => {
		clearTimeout(timer);
		if (endsAt === null) {
			if (pageChanged) render();
			return;
		}

		// Always from the real date: a tab in the background skips ticks.
		const remaining = endsAt - Date.now();
		if (!(remaining > 0)) {
			hide(BAR_SLOT);
			hide(PRODUCT_SLOT);
			return;
		}
		const left = timeLeft(remaining);
		const hadDays = withDays;
		withDays = left.days > 0;
		setClock(left);
		// The days leave the clock during the last 24 hours.
		if (pageChanged || withDays !== hadDays) render();
		if (shown.size > 0) {
			timer = setTimeout(() => update(false), remaining % 1000 || 1000);
		}
	};

	nube.on("location:updated", () => update(true));
	update(true);
}
