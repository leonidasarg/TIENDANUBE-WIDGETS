import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import type { PrizeWheelConfig } from "../../../shared/widget-config.ts";
import { endLabel } from "../countdown/time.ts";
import { MODAL_SLOT, openOncePerVisit } from "../visit.ts";
import { ResultCard, WheelCard } from "./card.tsx";
import { buildSlices, pickSlice } from "./slices.ts";
import { SPIN_MS } from "./wheel.tsx";

const SPUN_KEY = "prize-wheel-spun";
const SPIN_DAYS = 30;
/** Time to see where the wheel stopped. */
const PAUSE_MS = 800;

export async function startPrizeWheel(
	nube: NubeSDK,
	pendingConfig: Promise<PrizeWheelConfig | null>,
) {
	const config = await pendingConfig;
	if (!config) return;

	const { title, message, delaySeconds } = config;
	const endsAt = config.endsAt === null ? null : Date.parse(config.endsAt);
	const slices = buildSlices(config);
	const storage = nube.getBrowserAPIs().asyncLocalStorage;
	let timer: ReturnType<typeof setTimeout> | undefined;

	const close = () => nube.clearSlot(MODAL_SLOT);

	/**
	 * Also opens the window again if NubeSDK closed it during the spin, with Esc
	 * or a click outside: the spin is used, so the shopper has to see the prize.
	 */
	const showResult = (winner: number) => {
		clearTimeout(timer);
		nube.render(
			MODAL_SLOT,
			<ResultCard
				prize={slices[winner]}
				end={endsAt === null ? null : endLabel(endsAt)}
				onClose={close}
			/>,
		);
	};

	const render = (winner: number | null) =>
		nube.render(
			MODAL_SLOT,
			<WheelCard
				title={title}
				message={message}
				slices={slices}
				winner={winner}
				spinDays={SPIN_DAYS}
				onSpin={spin}
				onClose={winner === null ? close : () => showResult(winner)}
			/>,
		);

	let spun = false;
	const spin = () => {
		if (spun) return;
		// The coupons end with the wheel: better no prize than an expired one.
		if (endsAt !== null && endsAt <= Date.now()) return close();
		spun = true;
		const winner = pickSlice(slices);
		render(winner);
		// The visit is already marked, so the prize is shown even if this fails.
		storage
			.setItem(SPUN_KEY, "1", SPIN_DAYS * 24 * 60 * 60)
			.catch((error: unknown) =>
				console.warn("[widgets] No se pudo recordar el giro", error),
			);
		timer = setTimeout(() => showResult(winner), SPIN_MS + PAUSE_MS);
	};

	try {
		if ((await storage.getItem(SPUN_KEY)) !== null) return;
	} catch {
		// Without storage there is no window either: see openOncePerVisit.
		return;
	}
	await openOncePerVisit(nube, {
		key: "prize-wheel-seen",
		delaySeconds,
		endsAt,
		open: () => render(null),
	});
}
