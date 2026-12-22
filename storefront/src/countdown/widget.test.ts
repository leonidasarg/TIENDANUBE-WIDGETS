import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CountdownBannerConfig } from "../../../shared/widget-config.ts";
import { startCountdownBanner } from "./widget.tsx";

const BAR = "bar_top_sticky";
const PRODUCT = "before_product_detail_price";

const config: CountdownBannerConfig = {
	message: "Semana del Malbec",
	endsAt: "2027-01-11T02:59:00.000Z",
	coupon: "MALBEC15",
	placement: "both",
};

type Node = { type?: string; children?: unknown; showCopyButton?: boolean };

/** What the page shows, with the current value of each signal. */
const textOf = (node: unknown): string => {
	if (Array.isArray(node)) {
		return node.map(textOf).filter(Boolean).join(" ");
	}
	if (node && typeof node === "object") {
		return "initialValue" in node
			? String(node.initialValue)
			: textOf((node as Node).children);
	}
	return typeof node === "string" ? node : "";
};

const copyable = (node: unknown): string[] => {
	if (Array.isArray(node)) return node.flatMap(copyable);
	if (!node || typeof node !== "object") return [];
	const { showCopyButton, children } = node as Node;
	return showCopyButton ? [textOf(children)] : copyable(children);
};

async function setup(
	overrides: Partial<CountdownBannerConfig> = {},
	page = "product",
) {
	const slots = new Map<string, unknown>();
	const state = { location: { page: { type: page } } };
	let navigate = () => {};
	const render = vi.fn((slot: string, component: unknown) => {
		slots.set(slot, component);
	});
	const nube = {
		getState: () => state,
		on: (_: string, listener: () => void) => {
			navigate = listener;
		},
		render,
		clearSlot: (slot: string) => slots.delete(slot),
	};
	await startCountdownBanner(
		nube as unknown as NubeSDK,
		Promise.resolve({ ...config, ...overrides }),
	);
	return {
		render,
		slots,
		text: (slot = BAR) => textOf(slots.get(slot)),
		goTo: (type: string) => {
			state.location.page.type = type;
			navigate();
		},
	};
}

beforeEach(() => {
	vi.useFakeTimers({ now: new Date("2027-01-08T23:53:56Z") });
	vi.stubGlobal("self", { __APP_DATA__: { id: "123" } });
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe("banner con cuenta regresiva", () => {
	it("muestra el texto, el tiempo que falta y el cupón para copiar", async () => {
		const store = await setup();
		expect(store.text(BAR)).toBe(
			"Semana del Malbec 02 d 03 h 05 m 04 s Cupón MALBEC15",
		);
		expect(store.text(PRODUCT)).toContain("02 días 03 horas 05 min 04 seg");
		expect(store.text(PRODUCT)).toContain("Termina el 10/01 a las 23:59");
		expect(copyable(store.slots.get(BAR))).toEqual(["MALBEC15"]);
	});

	it("avanza cada segundo sin volver a dibujar el banner", async () => {
		const store = await setup();
		vi.advanceTimersByTime(5000);
		expect(store.text()).toContain("02 d 03 h 04 m 59 s");
		expect(store.render).toHaveBeenCalledTimes(2);
	});

	it("saca los días en las últimas 24 horas", async () => {
		const store = await setup();
		vi.setSystemTime(new Date("2027-01-10T02:59:00Z"));
		vi.advanceTimersByTime(1000);
		expect(store.text()).toContain("Malbec 23 h 59 m");
	});

	it("se oculta al llegar a cero y no vuelve a empezar", async () => {
		vi.setSystemTime(new Date("2027-01-11T02:58:58Z"));
		const store = await setup();
		vi.advanceTimersByTime(1999);
		expect(store.text()).toContain("00 h 00 m 01 s");
		vi.advanceTimersByTime(1);
		expect(store.slots.size).toBe(0);
		expect(vi.getTimerCount()).toBe(0);
		store.goTo("home");
		expect(store.slots.size).toBe(0);
		expect((await setup()).slots.size).toBe(0);
	});

	it("sin fecha ni cupón queda solo el aviso", async () => {
		const store = await setup({ endsAt: null, coupon: "" });
		expect(store.text(BAR)).toBe("Semana del Malbec");
		expect(store.text(PRODUCT)).toBe("Semana del Malbec");
		expect(vi.getTimerCount()).toBe(0);
	});

	it("se muestra solo en los lugares elegidos, nunca en el checkout", async () => {
		const shownIn = async (placement: "bar" | "product" | "both") => {
			const store = await setup({ placement }, "home");
			const slots = [[...store.slots.keys()]];
			for (const page of ["product", "checkout"]) {
				store.goTo(page);
				slots.push([...store.slots.keys()]);
			}
			return slots;
		};
		expect(await shownIn("bar")).toEqual([[BAR], [BAR], []]);
		expect(await shownIn("product")).toEqual([[], [PRODUCT], []]);
		expect(await shownIn("both")).toEqual([[BAR], [BAR, PRODUCT], []]);
	});

	it("retoma la hora correcta al volver a la página de producto", async () => {
		const store = await setup({ placement: "product" });
		store.goTo("home");
		vi.advanceTimersByTime(60_000);
		store.goTo("product");
		expect(store.text(PRODUCT)).toContain("02 días 03 horas 04 min 04 seg");
	});
});
