import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrizeWheelConfig } from "../../../shared/widget-config.ts";
import { buildSlices, landingAngle } from "./slices.ts";
import { startPrizeWheel } from "./widget.tsx";

const DAY = 86_400_000;
const RESULT_MS = 4800;
const config: PrizeWheelConfig = {
	title: "Girá y ganá",
	message: "Usalo al pagar.",
	prizes: [
		{
			label: "10% OFF",
			coupon: "RULETA10",
			condition: "Solo en vinos tintos",
			slices: 3,
		},
		{ label: "20% OFF", coupon: "RULETA20", condition: "", slices: 1 },
	],
	emptySlices: 2,
	endsAt: "2027-06-11T02:59:00.000Z",
	delaySeconds: 5,
};

type Node = { type?: string; children?: unknown; onClick?: () => void };
const buttons = (node: unknown): Node[] => {
	if (Array.isArray(node)) return node.flatMap(buttons);
	if (!node || typeof node !== "object") return [];
	const element = node as Node;
	return element.type === "button" ? [element] : buttons(element.children);
};

/** One browser, where each `open` is a page. */
function browser(overrides: Partial<PrizeWheelConfig> = {}) {
	const saved = new Map<string, number>();
	const storage = {
		getItem: vi.fn(async (key: string) =>
			(saved.get(key) ?? 0) > Date.now() ? "1" : null,
		),
		setItem: vi.fn(async (key: string, _: string, ttl: number) => {
			saved.set(key, Date.now() + ttl * 1000);
		}),
	};
	const open = async (type = "home") => {
		let shown: unknown = null;
		const nube = {
			getState: () => ({ location: { page: { type } } }),
			getBrowserAPIs: () => ({ asyncLocalStorage: storage }),
			render: (slot: string, component: unknown) => {
				expect(slot).toBe("modal_content");
				shown = component;
			},
			clearSlot: () => {
				shown = null;
			},
		};
		await startPrizeWheel(
			nube as unknown as NubeSDK,
			Promise.resolve({ ...config, ...overrides }),
		);
		await vi.advanceTimersByTimeAsync(5000);
		return {
			shown: () => shown,
			text: () => JSON.stringify(shown),
			close: () => buttons(shown)[0].onClick?.(),
			main: () => buttons(shown)[1].onClick?.(),
		};
	};
	return { storage, open };
}

/** Makes the next spin stop in a slice with this label. */
function stopAt(label: string | undefined) {
	const slices = buildSlices(config);
	const index = slices.findIndex((slice) => slice?.label === label);
	vi.spyOn(Math, "random").mockReturnValue((index + 0.5) / slices.length);
}

beforeEach(() => {
	vi.useFakeTimers({ now: new Date("2027-01-08T12:00:00Z") });
	vi.stubGlobal("self", { __APP_DATA__: { id: "123" } });
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("porciones de la ruleta", () => {
	it("cada premio tiene las porciones configuradas", () => {
		const labels = buildSlices(config).map((slice) => slice?.label ?? null);
		expect(labels).toHaveLength(6);
		expect(labels.filter((label) => label === "10% OFF")).toHaveLength(3);
		expect(labels.filter((label) => label === "20% OFF")).toHaveLength(1);
		expect(labels.filter((label) => label === null)).toHaveLength(2);
	});

	it("separa las porciones iguales", () => {
		const labels = buildSlices(config).map((slice) => slice?.label);
		for (const [index, label] of labels.entries()) {
			expect(label).not.toBe(labels[(index + 1) % labels.length]);
		}
	});

	it("frena con la porción elegida bajo la flecha", () => {
		for (const count of [4, 7, 12]) {
			for (let index = 0; index < count; index++) {
				// The place of the wheel that ends at the top.
				const top = (360 - (landingAngle(index, count) % 360)) % 360;
				expect(Math.floor(top / (360 / count))).toBe(index);
			}
		}
	});
});

describe("ruleta de premios", () => {
	it("no muestra ningún cupón antes de girar", async () => {
		const page = await browser().open();
		expect(page.text()).toContain("Girar la ruleta");
		expect(page.text()).toContain("10% OFF, 3 de 6");
		expect(page.text()).toContain("Sin premio, 2 de 6");
		expect(page.text()).not.toContain("RULETA");
	});

	it("gira y entrega el cupón de la porción que salió", async () => {
		const page = await browser().open();
		stopAt("10% OFF");
		page.main();
		expect(page.text()).toContain("Girando…");
		expect(page.text()).not.toContain("RULETA10");
		await vi.advanceTimersByTimeAsync(RESULT_MS);
		expect(page.text()).toContain("¡Te tocó 10% OFF!");
		expect(page.text()).toContain("RULETA10");
		expect(page.text()).toContain("Solo en vinos tintos");
		expect(page.text()).toContain("Termina el 10/06 a las 23:59");
		page.main();
		expect(page.shown()).toBeNull();
	});

	it("dice la verdad cuando no hay premio", async () => {
		const page = await browser().open();
		stopAt(undefined);
		page.main();
		await vi.advanceTimersByTimeAsync(RESULT_MS);
		expect(page.text()).toContain("Esta vez no hubo premio");
		expect(page.text()).not.toContain("RULETA");
	});

	it("tocar dos veces no cambia el resultado", async () => {
		const page = await browser().open();
		stopAt("20% OFF");
		const [, spin] = buttons(page.shown());
		spin.onClick?.();
		stopAt("10% OFF");
		spin.onClick?.();
		await vi.advanceTimersByTimeAsync(RESULT_MS);
		expect(page.text()).toContain("RULETA20");
	});

	it("cerrar durante el giro muestra el premio enseguida", async () => {
		const page = await browser().open();
		stopAt("20% OFF");
		page.main();
		page.close();
		expect(page.text()).toContain("RULETA20");
		page.close();
		await vi.advanceTimersByTimeAsync(RESULT_MS);
		expect(page.shown()).toBeNull();
	});

	it("sin girar, vuelve en la próxima visita", async () => {
		const { open } = browser();
		(await open()).close();
		expect((await open()).shown()).toBeNull();
		await vi.advanceTimersByTimeAsync(DAY);
		expect((await open()).shown()).not.toBeNull();
	});

	it("después de girar, vuelve a los 30 días", async () => {
		const { open } = browser();
		(await open()).main();
		await vi.advanceTimersByTimeAsync(29 * DAY);
		expect((await open()).shown()).toBeNull();
		await vi.advanceTimersByTimeAsync(DAY);
		expect((await open()).shown()).not.toBeNull();
	});

	it("no aparece en el checkout", async () => {
		expect((await browser().open("checkout")).shown()).toBeNull();
	});

	it("no entrega cupones vencidos", async () => {
		const page = await browser({ endsAt: "2027-01-08T12:01:00.000Z" }).open();
		await vi.advanceTimersByTimeAsync(60_000);
		page.main();
		expect(page.shown()).toBeNull();
	});

	it("no aparece si el navegador no deja guardar", async () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const { storage, open } = browser();
		storage.setItem.mockRejectedValue(new Error("bloqueado"));
		expect((await open()).shown()).toBeNull();
		storage.getItem.mockRejectedValue(new Error("bloqueado"));
		expect((await open()).shown()).toBeNull();
	});
});
