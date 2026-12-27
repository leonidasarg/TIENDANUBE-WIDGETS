import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductReviews } from "../../../shared/widget-config.ts";
import { startReviews } from "./widget.tsx";

const NAME = "after_product_detail_name";
const RELATED = "before_product_detail_related_products";
const FOOTER = "before_footer";

type Slot = string | { slotId: string };
const slotName = (slot: Slot) =>
	typeof slot === "string" ? slot : slot.slotId;

const none: ProductReviews = { average: 0, count: 0, reviews: [] };
const two: ProductReviews = {
	average: 4.5,
	count: 2,
	reviews: [
		{
			author: "Ana",
			rating: 5,
			comment: "Muy cómodo",
			createdAt: "2026-12-22T01:00:00.000Z",
		},
		{
			author: "Luz",
			rating: 4,
			comment: "Llegó bien",
			createdAt: "2026-12-20T15:00:00.000Z",
		},
	],
};

const productPage = (id: number) => ({
	type: "product",
	data: { product: { id, name: { es: "Producto de prueba" } } },
});

type Node = {
	type?: string;
	name?: string;
	ariaLabel?: string;
	children?: unknown;
	onClick?: () => void;
	onChange?: (event: { value: string }) => void;
};
const nodes = (node: unknown): Node[] => {
	if (Array.isArray(node)) return node.flatMap(nodes);
	if (!node || typeof node !== "object") return [];
	const element = node as Node;
	return [element, ...nodes(element.children)];
};

const settle = () => new Promise((resolve) => setTimeout(resolve));

async function setup({
	page = productPage(55) as unknown,
	data = two,
	acceptNew = true,
	slots = [RELATED],
	sections = [],
}: {
	page?: unknown;
	data?: ProductReviews;
	acceptNew?: boolean;
	slots?: string[] | null;
	sections?: string[];
} = {}) {
	const shown = new Map<string, unknown>();
	const state = { store: { id: 789 }, location: { page } };
	let update = () => {};
	const nube = {
		getState: () => state,
		on: (_: string, listener: () => void) => {
			update = listener;
		},
		render: (slot: Slot, component: unknown) =>
			shown.set(slotName(slot), component),
		clearSlot: (slot: Slot) => shown.delete(slotName(slot)),
		api: {
			getAvailableSlots: () => ({
				getAll: async () => {
					if (!slots) throw new Error("sin datos");
					return {
						static: slots.map((slotId) => ({ slotId })),
						dynamic: sections.flatMap((sectionType, sectionIndex) =>
							["before_dynamic_section", "after_dynamic_section"].map(
								(type) => ({
									type,
									sectionType,
									sectionIndex,
									slotId: `${type}_${sectionType}`,
								}),
							),
						),
					};
				},
			}),
		},
	};
	const fetchMock = vi.fn(async (_url: string, request?: RequestInit) =>
		request
			? Response.json({ ok: true }, { status: 202 })
			: Response.json(data),
	);
	vi.stubGlobal("fetch", fetchMock);
	await startReviews(
		nube as unknown as NubeSDK,
		Promise.resolve({ acceptNew }),
		"https://widgets.example",
	);

	const find = (test: (node: Node) => boolean) =>
		nodes(shown.get(RELATED)).find(test);
	const press = (text: string) =>
		find(
			(node) =>
				node.type === "button" &&
				(node.ariaLabel === text ||
					JSON.stringify(node.children)?.includes(text)),
		)?.onClick?.();
	return {
		shown,
		text: (slot: string) => JSON.stringify(shown.get(slot)),
		fetchMock,
		press,
		type: (name: string, value: string) =>
			find((node) => node.name === name)?.onChange?.({ value }),
		navigate: async (next: unknown) => {
			state.location.page = next;
			update();
			await settle();
		},
	};
}

beforeEach(() => vi.stubGlobal("self", { __APP_DATA__: { id: "123" } }));
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("reseñas de clientes", () => {
	it("muestra el promedio junto al nombre y las reseñas abajo", async () => {
		const store = await setup();
		expect(store.fetchMock).toHaveBeenCalledWith(
			"https://widgets.example/widget/reviews/789/55",
		);
		expect(store.text(NAME)).toContain("4,5 (2 reseñas)");
		expect(store.text(RELATED)).toContain("Muy cómodo");
		// 1 AM in UTC is still the day before in Argentina.
		expect(store.text(RELATED)).toContain("21/12/2026");
	});

	it("sin reseñas, invita a escribir la primera", async () => {
		const store = await setup({ data: none });
		expect(store.shown.has(NAME)).toBe(false);
		expect(store.text(RELATED)).toContain("todavía no tiene reseñas");
		expect(store.text(RELATED)).toContain("Escribir una reseña");
	});

	it("no ocupa lugar si no hay reseñas ni formulario", async () => {
		const store = await setup({ data: none, acceptNew: false });
		expect(store.shown.size).toBe(0);
	});

	it.each([[[]], [null]])(
		"va arriba del pie si no hay productos relacionados (%o)",
		async (slots) => {
			const store = await setup({ slots });
			expect(store.text(FOOTER)).toContain("Muy cómodo");
		},
	);

	it.each([
		[
			["main-product", "related-products", "related-products"],
			"before_dynamic_section_related-products",
		],
		[
			["main-product", "product-description"],
			"after_dynamic_section_product-description",
		],
	])("usa las secciones de la plantilla (%o)", async (sections, slot) => {
		const store = await setup({ slots: [], sections });
		expect(store.text(slot)).toContain("Muy cómodo");
		expect(store.shown.has(FOOTER)).toBe(false);
	});

	it("envía lo que escribió el cliente y lo confirma", async () => {
		const store = await setup();
		store.press("Escribir una reseña");
		store.type("author", "Ana");
		store.press("4 estrellas");
		store.type("email", "ana@correo.example");
		store.type("comment", "Muy lindo");
		store.press("Enviar reseña");
		store.press("Enviar");
		await settle();
		const sent = store.fetchMock.mock.calls.filter(([, request]) => request);
		expect(sent).toHaveLength(1);
		expect(sent[0][0]).toBe("https://widgets.example/widget/reviews/789");
		expect(String(sent[0][1]?.body)).toBe(
			new URLSearchParams({
				productId: "55",
				productName: "Producto de prueba",
				rating: "4",
				author: "Ana",
				email: "ana@correo.example",
				comment: "Muy lindo",
			}).toString(),
		);
		expect(store.text(RELATED)).toContain("Gracias");
	});

	it("muestra el error del servidor y conserva lo escrito", async () => {
		const store = await setup();
		store.press("Escribir una reseña");
		store.type("comment", "Muy lindo");
		store.fetchMock.mockResolvedValue(
			Response.json({ error: "Revisá el email." }, { status: 400 }),
		);
		store.press("Enviar reseña");
		await settle();
		expect(store.text(RELATED)).toContain("Revisá el email.");
		expect(store.text(RELATED)).toContain("Muy lindo");
	});

	it("limpia todo al salir del producto", async () => {
		const store = await setup();
		await store.navigate({ type: "home" });
		expect(store.shown.size).toBe(0);
	});

	it("no muestra nada si el servidor falla", async () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const store = await setup({ page: { type: "home" } });
		store.fetchMock.mockRejectedValue(new Error("sin red"));
		await store.navigate(productPage(55));
		expect(store.shown.size).toBe(0);
	});
});
