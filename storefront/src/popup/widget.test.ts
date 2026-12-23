import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CouponPopupConfig } from "../../../shared/widget-config.ts";
import { startCouponPopup } from "./widget.tsx";

const HOUR = 3_600_000;
const config: CouponPopupConfig = {
	title: "Un cupón para vos",
	message: "Usalo al pagar.",
	coupon: "HOLA10",
	endsAt: null,
	delaySeconds: 5,
};

/** One browser, where each `open` is a page or a tab. */
function browser(overrides: Partial<CouponPopupConfig> = {}) {
	let seenUntil = 0;
	const storage = {
		getItem: vi.fn(async () => (seenUntil > Date.now() ? "1" : null)),
		setItem: vi.fn(async (_: string, __: string, ttl: number) => {
			seenUntil = Date.now() + ttl * 1000;
		}),
	};
	const open = async (type = "home") => {
		const page = { type };
		let shown: unknown = null;
		const nube = {
			getState: () => ({ location: { page } }),
			getBrowserAPIs: () => ({ asyncLocalStorage: storage }),
			render: (slot: string, component: unknown) => {
				expect(slot).toBe("modal_content");
				shown = component;
			},
			clearSlot: () => {
				shown = null;
			},
		};
		await startCouponPopup(
			nube as unknown as NubeSDK,
			Promise.resolve({ ...config, ...overrides }),
		);
		return { page, shown: () => shown };
	};
	return { storage, open };
}

type Node = { type?: string; children?: unknown; onClick?: () => void };
const buttons = (node: unknown): Node[] => {
	if (Array.isArray(node)) return node.flatMap(buttons);
	if (!node || typeof node !== "object") return [];
	const element = node as Node;
	return element.type === "button" ? [element] : buttons(element.children);
};

const wait = (milliseconds: number) =>
	vi.advanceTimersByTimeAsync(milliseconds);

beforeEach(() => {
	vi.useFakeTimers({ now: new Date("2027-01-08T12:00:00Z") });
	vi.stubGlobal("self", { __APP_DATA__: { id: "123" } });
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("popup con cupón", () => {
	it("aparece después de la espera, con el cupón para copiar", async () => {
		const tab = await browser({ endsAt: "2027-01-11T02:59:00.000Z" }).open();
		await wait(4999);
		expect(tab.shown()).toBeNull();
		await wait(1);
		const content = JSON.stringify(tab.shown());
		expect(content).toContain("Un cupón para vos");
		expect(content).toContain("Usalo al pagar.");
		expect(content).toContain("HOLA10");
		expect(content).toContain('"showCopyButton":true');
		expect(content).toContain("Termina el 10/01 a las 23:59");
	});

	it.each([0, 1])("se cierra con cada botón (%i)", async (index) => {
		const tab = await browser().open();
		await wait(5000);
		expect(buttons(tab.shown())).toHaveLength(2);
		buttons(tab.shown())[index].onClick?.();
		expect(tab.shown()).toBeNull();
	});

	it("aparece una sola vez por visita, aunque se abran otras pestañas", async () => {
		const { open } = browser();
		const [first, second] = [await open(), await open()];
		await wait(5000);
		expect([first.shown(), second.shown()].filter(Boolean)).toHaveLength(1);
		const third = await open("product");
		await wait(5000);
		expect(third.shown()).toBeNull();
	});

	it("la visita sigue mientras se abran páginas y termina a las 4 horas", async () => {
		const { open } = browser();
		await open();
		await wait(3 * HOUR);
		await open();
		await wait(3 * HOUR);
		const same = await open();
		await wait(5000);
		expect(same.shown()).toBeNull();
		await wait(4 * HOUR);
		const next = await open();
		await wait(5000);
		expect(next.shown()).not.toBeNull();
	});

	it("no aparece en el checkout ni gasta la visita", async () => {
		const { open } = browser();
		const checkout = await open("checkout");
		await wait(5000);
		expect(checkout.shown()).toBeNull();
		const home = await open();
		await wait(5000);
		expect(home.shown()).not.toBeNull();
	});

	it("no aparece si la oferta termina durante la espera", async () => {
		const tab = await browser({ endsAt: "2027-01-08T12:00:03.000Z" }).open();
		await wait(5000);
		expect(tab.shown()).toBeNull();
	});

	it.each(["getItem", "setItem"] as const)(
		"no aparece si el navegador no deja guardar (%s)",
		async (method) => {
			vi.spyOn(console, "warn").mockImplementation(() => {});
			const { storage, open } = browser();
			storage[method].mockRejectedValue(new Error("bloqueado"));
			const tab = await open();
			await wait(5000);
			expect(tab.shown()).toBeNull();
		},
	);
});
