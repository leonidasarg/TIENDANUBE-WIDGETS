import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { QuantityPromoConfig } from "../../../shared/widget-config.ts";
import { startQuantityPromo } from "./widget.tsx";

const config: QuantityPromoConfig = {
	tiers: [
		{ quantity: 2, percent: 10, label: "Más elegido" },
		{ quantity: 3, percent: 15, label: "Más conveniente" },
	],
	categories: [],
	productHandles: [],
	includeOnSale: false,
};

const variant = (id: number, price: string | null, extra = {}) => ({
	id,
	price,
	stock: null,
	stock_management: false,
	has_promotional_price: false,
	...extra,
});

const productPage = (...variants: ReturnType<typeof variant>[]) => ({
	type: "product",
	data: {
		product: {
			id: 1,
			handle: { es: "malbec" },
			categories: [{ id: 5, name: "Vinos" }],
			variants,
		},
	},
});

type Node = {
	type?: string;
	children?: unknown;
	ariaLabel?: string;
	ariaCurrent?: boolean;
	onClick?: () => void;
};

const textOf = (node: unknown): string => {
	if (Array.isArray(node)) return node.map(textOf).join(" ");
	if (node && typeof node === "object") return textOf((node as Node).children);
	return typeof node === "string" ? node : "";
};

const buttonsOf = (node: unknown): Node[] => {
	if (Array.isArray(node)) return node.flatMap(buttonsOf);
	if (!node || typeof node !== "object") return [];
	const current = node as Node;
	return current.type === "button" ? [current] : buttonsOf(current.children);
};

async function setup(page: unknown, overrides = {}) {
	const listeners = new Map<string, (state: unknown) => void>();
	const sent: [string, unknown][] = [];
	const visited: string[] = [];
	let shown: unknown;
	const state = {
		store: {
			currency_details: {
				cents_separator: ",",
				thousands_separator: ".",
				display_short: "$",
			},
		},
		location: { page },
	};
	const nube = {
		getState: () => state,
		on: (event: string, listener: (state: unknown) => void) =>
			listeners.set(event, listener),
		render: (_: string, component: unknown) => {
			shown = component;
		},
		clearSlot: () => {
			shown = undefined;
		},
		send: (event: string, modifier?: () => unknown) =>
			sent.push([event, modifier?.()]),
		getBrowserAPIs: () => ({
			navigate: (route: string) => visited.push(route),
		}),
	};
	await startQuantityPromo(
		nube as unknown as NubeSDK,
		Promise.resolve({ ...config, ...overrides }),
	);
	const emit = (event: string, eventPayload: unknown = null) =>
		listeners.get(event)?.({ ...state, eventPayload });
	const button = (text: string) =>
		buttonsOf(shown).find((node) => textOf(node).startsWith(text));
	return {
		sent,
		visited,
		emit,
		text: () => textOf(shown),
		options: () => buttonsOf(shown).filter(({ ariaLabel }) => ariaLabel),
		selected: () =>
			buttonsOf(shown).find(({ ariaCurrent }) => ariaCurrent)?.ariaLabel,
		add: () => button("Agregar")?.onClick?.(),
		viewCart: () => button("Ver carrito"),
	};
}

const itemsSent = (quantity: number, variant_id = 10) => [
	"cart:add",
	{ cart: { items: [{ product_id: 1, variant_id, quantity }] } },
];

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal("self", { __APP_DATA__: { id: "123" } });
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe("widget de promos por cantidad", () => {
	it("muestra el total, el precio por unidad y el ahorro de cada opción", async () => {
		const store = await setup(productPage(variant(10, "20000.00")));
		expect(store.options().map(({ ariaLabel }) => ariaLabel)).toEqual([
			"1 unidad, total $20.000,00",
			"Llevando 2, 10% de descuento, total $36.000,00, ahorrás $4.000,00, Más elegido",
			"Llevando 3, 15% de descuento, total $51.000,00, ahorrás $9.000,00, Más conveniente",
		]);
		expect(store.text()).toContain("$17.000,00 c/u");
		expect(store.selected()).toContain("Más elegido");
	});

	it("agrega al carrito la cantidad elegida y lo abre", async () => {
		const store = await setup(productPage(variant(10, "20000.00")));
		store.options()[2].onClick?.();
		expect(store.selected()).toContain("Llevando 3");
		store.add();
		store.add();
		expect(store.sent).toEqual([itemsSent(3)]);
		store.emit("cart:add:success");
		expect(store.sent.at(-1)?.[0]).toBe("cart:open");
		expect(store.text()).toContain("Ya están en tu carrito");
	});

	it("ofrece ver el carrito después de agregar, por si no se abre solo", async () => {
		const store = await setup(productPage(variant(10, "20000.00")));
		store.add();
		expect(store.viewCart()).toBeUndefined();
		store.emit("cart:add:success");
		store.viewCart()?.onClick?.();
		expect(store.visited).toEqual(["/comprar/"]);
	});

	it("avisa si la tienda rechaza el agregado o no contesta", async () => {
		const store = await setup(productPage(variant(10, "20000.00")));
		store.add();
		store.emit("cart:add:fail");
		expect(store.text()).toContain("No pudimos agregarlos");
		store.add();
		expect(store.text()).toContain("Agregando");
		vi.advanceTimersByTime(10_000);
		expect(store.text()).toContain("No pudimos agregarlos");
	});

	it("no responde a lo que se agrega con el botón de la tienda", async () => {
		const store = await setup(productPage(variant(10, "20000.00")));
		store.emit("cart:add:success");
		expect(store.sent).toEqual([]);
		expect(store.text()).not.toContain("Ya están en tu carrito");
	});

	it("espera la variante elegida y agrega esa", async () => {
		const store = await setup(
			productPage(variant(10, "20000.00"), variant(11, "30000.00")),
		);
		expect(store.text()).toBe("");
		store.emit("product:variant_selected", { product_id: 1, id: 11 });
		expect(store.text()).toContain("$54.000,00");
		store.add();
		expect(store.sent).toEqual([itemsSent(2, 11)]);
	});

	it("solo ofrece las cantidades que hay en stock", async () => {
		const stock = (units: number) =>
			productPage(
				variant(10, "20000.00", { stock_management: true, stock: units }),
			);
		expect((await setup(stock(2))).options()).toHaveLength(2);
		expect((await setup(stock(1))).text()).toBe("");
	});

	it("respeta las categorías, los productos y los precios promocionales configurados", async () => {
		const page = productPage(variant(10, "20000.00"));
		const onSale = productPage(
			variant(10, "20000.00", { has_promotional_price: true }),
		);
		const texts = [
			await setup(page, { productHandles: ["malbec"] }),
			await setup(onSale, { includeOnSale: true }),
			await setup(page, { categories: ["vinos"] }),
			await setup(page, { categories: ["Aceites"] }),
			await setup(page, { productHandles: ["otro"] }),
			await setup(onSale),
			await setup(productPage(variant(10, null))),
			await setup({ type: "home", data: {} }),
		].map((store) => store.text() !== "");
		expect(texts).toEqual([
			true,
			true,
			true,
			false,
			false,
			false,
			false,
			false,
		]);
	});
});
