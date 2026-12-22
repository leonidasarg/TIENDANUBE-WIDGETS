import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SizeTable } from "../../shared/widget-config.ts";
import { startFaq } from "./faq/widget.tsx";
import { startSizeGuide } from "./sizes/widget.tsx";

const everyone = { categories: [], productHandles: [] };

const productPage = (handle: string, ...categories: string[]) => ({
	type: "product",
	data: {
		product: {
			handle: { es: handle },
			categories: categories.map((name, id) => ({ id, name })),
		},
	},
});

function setup(page: unknown) {
	const slots = new Map<string, string>();
	const listeners = new Map<string, (state: unknown) => void>();
	const state = { location: { page } };
	const nube = {
		getState: () => state,
		on: (event: string, listener: (state: unknown) => void) =>
			listeners.set(event, listener),
		render: (slot: string, component: unknown) =>
			slots.set(slot, JSON.stringify(component)),
		clearSlot: (slot: string) => slots.delete(slot),
	} as unknown as NubeSDK;
	return {
		nube,
		faq: () => slots.get("after_product_detail_shipping_options"),
		sizes: () => slots.get("after_product_detail_payment_options"),
		navigate: (next: unknown) => {
			state.location.page = next;
			listeners.get("location:updated")?.(state);
		},
	};
}

beforeEach(() => vi.stubGlobal("self", { __APP_DATA__: { id: "123" } }));
afterEach(() => vi.unstubAllGlobals());

describe("widget de preguntas frecuentes", () => {
	const config = {
		questions: [
			{ question: "General", answer: "Para todos", ...everyone },
			{
				question: "Lavado",
				answer: "Agua fría",
				categories: ["calzas térmicas"],
				productHandles: ["top-sol"],
			},
		],
	};

	it("muestra las generales y las del producto", async () => {
		const store = setup(productPage("calza", "Calzas Termicas "));
		await startFaq(store.nube, Promise.resolve(config));
		expect(store.faq()).toContain("General");
		expect(store.faq()).toContain("Agua fría");

		store.navigate(productPage("buzo", "Buzos"));
		expect(store.faq()).toContain("General");
		expect(store.faq()).not.toContain("Lavado");

		store.navigate(productPage("Top-Sol"));
		expect(store.faq()).toContain("Lavado");

		store.navigate({ type: "home" });
		expect(store.faq()).toBeUndefined();
	});

	it("no muestra nada sin preguntas para el producto", async () => {
		const store = setup(productPage("buzo", "Buzos"));
		await startFaq(
			store.nube,
			Promise.resolve({ questions: config.questions.slice(1) }),
		);
		expect(store.faq()).toBeUndefined();
	});

	it("no muestra nada apagado", async () => {
		const store = setup(productPage("buzo"));
		await startFaq(store.nube, Promise.resolve(null));
		expect(store.faq()).toBeUndefined();
	});
});

describe("widget de talles", () => {
	const table = (title: string, scope = {}): SizeTable => ({
		title,
		columns: ["Talle", "Cintura"],
		rows: [["S", ""]],
		note: "",
		...everyone,
		...scope,
	});

	it("elige la tabla del producto, después la de la categoría y después la general", async () => {
		const store = setup(productPage("calza-luna", "Calzas"));
		await startSizeGuide(
			store.nube,
			Promise.resolve({
				tables: [
					table("GENERAL"),
					table("CATEGORIA", { categories: ["Calzas"] }),
					table("PRODUCTO", { productHandles: ["calza-luna"] }),
				],
			}),
		);
		const titles = () =>
			store.sizes()?.match(/"(GENERAL|CATEGORIA|PRODUCTO)"/g);
		expect(titles()).toEqual(['"PRODUCTO"']);
		store.navigate(productPage("calza-sol", "Calzas"));
		expect(titles()).toEqual(['"CATEGORIA"']);
		store.navigate(productPage("medias", "Medias"));
		expect(titles()).toEqual(['"GENERAL"']);
		// A product that carries no categories still gets the general table.
		store.navigate({
			type: "product",
			data: { product: { handle: { es: "x" } } },
		});
		expect(titles()).toEqual(['"GENERAL"']);
	});

	it("marca las celdas vacías", async () => {
		const store = setup(productPage("x"));
		await startSizeGuide(store.nube, Promise.resolve({ tables: [table("T")] }));
		expect(store.sizes()).toContain('"children":"-"');
	});
});
