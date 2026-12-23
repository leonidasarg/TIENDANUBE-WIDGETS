import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FreeShippingConfig } from "../../../shared/widget-config.ts";
import { startFreeShipping } from "./widget.tsx";

const BAR = "bar_bottom_sticky";
const PRODUCT = "after_product_detail_add_to_cart";

const config: FreeShippingConfig = {
	minAmount: 50000,
	scope: "",
	placement: "both",
};

const currency_details = {
	code: "ARS",
	cents_separator: ",",
	thousands_separator: ".",
	display_long: "$",
	display_short: "$",
};

const item = (price: string, quantity = 1, free_shipping = false) => ({
	price,
	quantity,
	free_shipping,
});

const textOf = (node: unknown): string => {
	if (Array.isArray(node)) return node.map(textOf).filter(Boolean).join(" ");
	if (node && typeof node === "object") {
		return textOf((node as { children?: unknown }).children);
	}
	return typeof node === "string" ? node : "";
};

async function setup({
	cart = { items: [] },
	product = {},
	page = "product",
	...overrides
}: {
	cart?: unknown;
	product?: object;
	page?: string;
} & Partial<FreeShippingConfig> = {}) {
	const slots = new Map<string, unknown>();
	const listeners = new Map<string, (state: unknown) => void>();
	const state = {
		store: { currency_details },
		cart,
		location: { page: { type: page, data: { product } } },
	};
	const render = vi.fn((slot: string, component: unknown) => {
		slots.set(slot, component);
	});
	const clearSlot = vi.fn((slot: string) => slots.delete(slot));
	const nube = {
		getState: () => state,
		on: (event: string, listener: (state: unknown) => void) =>
			listeners.set(event, listener),
		render,
		clearSlot,
	};
	await startFreeShipping(
		nube as unknown as NubeSDK,
		Promise.resolve({ ...config, ...overrides }),
	);
	return {
		render,
		clearSlot,
		slots,
		bar: () => textOf(slots.get(BAR)),
		label: () => textOf(slots.get(PRODUCT)),
		width: () => /"width":"(\d+%)"/.exec(JSON.stringify(slots.get(BAR)))?.[1],
		setCart: (next: unknown) => {
			state.cart = next;
			listeners.get("cart:update")?.(state);
		},
		goTo: (type: string) => {
			state.location.page.type = type;
			listeners.get("location:updated")?.(state);
		},
	};
}

beforeEach(() => vi.stubGlobal("self", { __APP_DATA__: { id: "123" } }));
afterEach(() => vi.unstubAllGlobals());

describe("widget de envío gratis", () => {
	it("con el carrito vacío anuncia el mínimo, sin barra de avance", async () => {
		const store = await setup();
		expect(store.bar()).toBe("Envío gratis desde $50.000");
		expect(store.width()).toBeUndefined();
	});

	it("dice cuánto falta y se actualiza con el carrito", async () => {
		const store = await setup();
		store.setCart({ items: [item("10000.00", 2), item("5500.50")] });
		expect(store.bar()).toBe("Te faltan $24.499,50 para el envío gratis");
		expect(store.width()).toBe("51%");
		store.setCart({ items: [item("10000.00", 5)] });
		expect(store.bar()).toBe("¡Llegaste al envío gratis!");
		expect(store.width()).toBe("100%");
		store.setCart({ items: [item("49999.99")] });
		expect(store.bar()).toBe("Te faltan $0,01 para el envío gratis");
		expect(store.width()).toBe("99%");
	});

	it("aclara a quién le corresponde", async () => {
		const store = await setup({ scope: "a Mendoza" });
		expect(store.bar()).toBe("Envío gratis a Mendoza desde $50.000");
		expect(store.label()).toBe("Envío gratis a Mendoza desde $50.000");
		store.setCart({ items: [item("30000.00")] });
		expect(store.bar()).toBe(
			"Te faltan $20.000 para el envío gratis a Mendoza",
		);
		store.setCart({ items: [item("60000.00")] });
		expect(store.bar()).toBe("¡Llegaste al envío gratis a Mendoza!");
	});

	it("descuenta cupones y promociones para no prometer de más", async () => {
		const store = await setup({
			cart: {
				items: [item("55000.00")],
				prices: {
					subtotal: 55000,
					discount_coupon: 5500,
					discount_promotion: 0,
					discount_gateway: 0,
				},
			},
		});
		expect(store.bar()).toBe("Te faltan $500 para el envío gratis");
	});

	it.each([
		["cuenta un cupón que solo figura en el total", 231585.75, 0],
		["no cuenta el costo de envío del total", 240018.75, 8433],
	])("%s", async (_, total, shipping) => {
		const store = await setup({
			minAmount: 250000,
			cart: {
				items: [item("51463.50", 5)],
				prices: {
					subtotal: 257317.5,
					discount_coupon: 0,
					discount_promotion: 0,
					discount_gateway: 0,
					shipping,
					total,
				},
			},
		});
		expect(store.bar()).toBe("Te faltan $18.414,25 para el envío gratis");
	});

	it("ignora un total que todavía no se conoce", async () => {
		const store = await setup({
			cart: {
				items: [item("60000.00")],
				prices: { subtotal: 60000, total: 0 },
			},
		});
		expect(store.bar()).toBe("¡Llegaste al envío gratis!");
	});

	it("no confunde un subtotal en centavos con pesos", async () => {
		const store = await setup({
			cart: { items: [item("10000.00")], prices: { subtotal: 1000000 } },
		});
		expect(store.bar()).toBe("Te faltan $40.000 para el envío gratis");
	});

	it.each([
		["todos los productos ya viajan gratis", [item("100.00", 1, true)]],
		["no se conoce un precio", [item("10000.00"), item("a consultar")]],
	])("oculta la barra si %s", async (_, items) => {
		const store = await setup();
		store.setCart({ items });
		expect(store.slots.has(BAR)).toBe(false);
	});

	it.each([
		["el producto ya tiene envío gratis", { free_shipping: true }],
		["el producto no se envía", { requires_shipping: false }],
	])("no muestra la etiqueta si %s", async (_, product) => {
		const store = await setup({ product });
		expect(store.slots.has(PRODUCT)).toBe(false);
		expect(store.slots.has(BAR)).toBe(true);
	});

	it("se muestra solo en los lugares elegidos, nunca en el checkout", async () => {
		const shownIn = async (placement: FreeShippingConfig["placement"]) => {
			const store = await setup({ placement, page: "home" });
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

	it("no vuelve a dibujar si el mensaje no cambió", async () => {
		const store = await setup({ placement: "bar" });
		store.setCart({ items: [] });
		expect(store.render).toHaveBeenCalledTimes(1);
	});

	it("vuelve a dibujar al cambiar de página, sin parpadear", async () => {
		const store = await setup();
		store.goTo("product");
		expect(store.render).toHaveBeenCalledTimes(4);
		expect(store.clearSlot).not.toHaveBeenCalled();
	});
});
