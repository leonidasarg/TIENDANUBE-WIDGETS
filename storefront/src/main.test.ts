import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./main.tsx";

const currency_details = {
	code: "ARS",
	cents_separator: ",",
	thousands_separator: ".",
	display_long: "$",
	display_short: "$",
};

const productPage = (id: number, ...prices: (string | null)[]) => ({
	type: "product",
	data: { product: { id, variants: prices.map((price) => ({ price })) } },
});

type Listener = (state: unknown) => void;

function setup(
	page: unknown,
	installments: unknown = { count: 3, minPrice: 0 },
) {
	const listeners = new Map<string, Listener[]>();
	const slots = new Map<string, string>();
	const state = {
		store: { id: 789, currency_details },
		location: { page },
	};
	const nube = {
		getState: () => state,
		on: (event: string, listener: Listener) =>
			listeners.set(event, [...(listeners.get(event) ?? []), listener]),
		render: (slot: string, component: unknown) =>
			slots.set(slot, JSON.stringify(component)),
		clearSlot: (slot: string) => slots.delete(slot),
	};
	const fetchMock = vi.fn(async () => Response.json({ installments }));
	vi.stubGlobal("fetch", fetchMock);
	vi.stubGlobal("self", {
		__APP_DATA__: { id: "123" },
		addEventListener: () => {},
	});

	const emit = (event: string, payload: unknown) => {
		for (const listener of listeners.get(event) ?? []) listener(payload);
	};

	return {
		fetchMock,
		state,
		start: () => App(nube as unknown as NubeSDK),
		settle: () => new Promise((resolve) => setTimeout(resolve)),
		select: (product_id: number, price: string) =>
			emit("product:variant_selected", {
				...state,
				eventPayload: { product_id, price },
			}),
		navigate: (next: unknown) => {
			state.location.page = next;
			emit("location:updated", state);
		},
		shown: () => slots.get("after_product_detail_price"),
	};
}

afterEach(() => vi.unstubAllGlobals());

describe("widget de cuotas sin interés", () => {
	it("muestra el valor de la cuota junto al precio", async () => {
		const store = setup(productPage(1, "20000.00"));
		store.start();
		await store.settle();
		expect(store.fetchMock).toHaveBeenCalledWith(
			"https://widgets.example/widget/config/789",
		);
		expect(store.shown()).toContain("cuotas");
		expect(store.shown()).toContain("sin interés");
		expect(store.shown()).toContain("$6.666,67");
		expect(store.shown()).toContain("Pagás $20.000,00 en total");
	});

	it("separa los miles en importes grandes", async () => {
		const store = setup(productPage(1, "3703703.70"));
		store.start();
		await store.settle();
		expect(store.shown()).toContain("$1.234.567,90");
	});

	it("espera la variante elegida si los precios son distintos", async () => {
		const store = setup(productPage(1, "3000.00", "6000.00"));
		store.start();
		await store.settle();
		expect(store.shown()).toBeUndefined();
		store.select(1, "6000.00");
		expect(store.shown()).toContain("$2.000,00");
		store.select(1, "3000.00");
		expect(store.shown()).toContain("$1.000,00");
	});

	it("respeta la variante anunciada antes de recibir la configuración", async () => {
		const store = setup(productPage(1, "3000.00", "6000.00"));
		store.start();
		store.select(1, "6000.00");
		await store.settle();
		expect(store.shown()).toContain("$2.000,00");
	});

	it("no arrastra la variante de otro producto", async () => {
		const store = setup(productPage(1, "3000.00"));
		store.start();
		await store.settle();
		store.select(1, "3000.00");
		store.navigate(productPage(2, "9000.00"));
		expect(store.shown()).toContain("$3.000,00");
	});

	it("respeta el precio mínimo", async () => {
		const store = setup(productPage(1, "9999.99", "10000.00"), {
			count: 3,
			minPrice: 10000,
		});
		store.start();
		await store.settle();
		store.select(1, "10000.00");
		expect(store.shown()).toContain("$3.333,33");
		store.select(1, "9999.99");
		expect(store.shown()).toBeUndefined();
	});

	it.each([
		["el widget está apagado", productPage(1, "20000.00"), null],
		["el producto no tiene precio", productPage(1, null), undefined],
		["el precio es cero", productPage(1, "0.00"), undefined],
		["no es una página de producto", { type: "home", data: {} }, undefined],
	])("no muestra nada si %s", async (_, page, installments) => {
		const store = setup(page, installments);
		store.start();
		await store.settle();
		expect(store.shown()).toBeUndefined();
	});

	it("no muestra nada si el servidor no responde", async () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const store = setup(productPage(1, "20000.00"));
		store.fetchMock.mockRejectedValue(new Error("sin red"));
		store.start();
		await store.settle();
		expect(store.shown()).toBeUndefined();
	});
});
