import type {
	ProductScope,
	QuantityPromoConfig,
	QuantityTier,
} from "../../shared/widget-config.ts";

export type QuantityPromoSettings = QuantityPromoConfig & { enabled: boolean };

/** What the form shows before the store saves anything. The widget starts off. */
export const DEFAULT_QUANTITY_PROMO: QuantityPromoSettings = {
	enabled: false,
	tiers: [
		{ quantity: 2, percent: 10, label: "Más elegido" },
		{ quantity: 3, percent: 15, label: "Más conveniente" },
	],
	categories: [],
	productHandles: [],
	includeOnSale: false,
};

export const MAX_TIERS = 4;
export const MIN_QUANTITY = 2;
export const MAX_QUANTITY = 99;
export const MAX_PERCENT = 90;
export const MAX_LABEL = 24;
const MAX_PRODUCTS = 200;
const MAX_CATEGORIES = 100;
const MAX_CATEGORY = 100;

export type AppliesTo = "all" | "categories" | "products";

/** The form as text, to give back what was typed when something is wrong. */
export type QuantityPromoForm = {
	enabled: boolean;
	tiers: { quantity: string; percent: string; label: string }[];
	appliesTo: AppliesTo;
	categories: string;
	products: string;
	includeOnSale: boolean;
};

const text = (value: unknown) =>
	typeof value === "string" ? value.trim() : "";

export function readQuantityPromoForm(
	body: Record<string, unknown>,
): QuantityPromoForm {
	return {
		enabled: body.enabled === "on",
		tiers: Array.from({ length: MAX_TIERS }, (_, index) => ({
			quantity: text(body[`quantity${index}`]),
			percent: text(body[`percent${index}`]),
			label: text(body[`label${index}`]),
		})),
		appliesTo:
			body.appliesTo === "categories" || body.appliesTo === "products"
				? body.appliesTo
				: "all",
		categories: text(body.categories),
		products: text(body.products),
		includeOnSale: body.includeOnSale === "on",
	};
}

export function quantityPromoForm(
	settings: QuantityPromoSettings,
): QuantityPromoForm {
	return {
		enabled: settings.enabled,
		tiers: Array.from({ length: MAX_TIERS }, (_, index) => {
			const tier = settings.tiers[index];
			return {
				quantity: tier ? String(tier.quantity) : "",
				percent: tier ? String(tier.percent) : "",
				label: tier?.label ?? "",
			};
		}),
		appliesTo:
			settings.categories.length > 0
				? "categories"
				: settings.productHandles.length > 0
					? "products"
					: "all",
		categories: settings.categories.join("\n"),
		products: settings.productHandles
			.map((handle) => `/productos/${handle}/`)
			.join("\n"),
		includeOnSale: settings.includeOnSale,
	};
}

export function parseQuantityPromoForm(
	form: QuantityPromoForm,
): { settings: QuantityPromoSettings } | { error: string } {
	const tiers: QuantityTier[] = [];
	for (const [index, row] of form.tiers.entries()) {
		if (!row.quantity && !row.percent) continue;

		const quantity = Number(row.quantity);
		const percent = Number(row.percent);
		if (
			!Number.isInteger(quantity) ||
			quantity < MIN_QUANTITY ||
			quantity > MAX_QUANTITY
		) {
			return {
				error: `Opción ${index + 1}: las unidades tienen que ser un número entero entre ${MIN_QUANTITY} y ${MAX_QUANTITY}.`,
			};
		}
		if (!Number.isInteger(percent) || percent < 1 || percent > MAX_PERCENT) {
			return {
				error: `Opción ${index + 1}: el descuento tiene que ser un número entero entre 1 y ${MAX_PERCENT}.`,
			};
		}
		tiers.push({ quantity, percent, label: row.label.slice(0, MAX_LABEL) });
	}

	if (tiers.length === 0) return { error: "Cargá al menos una opción." };
	tiers.sort((a, b) => a.quantity - b.quantity);
	for (const [index, tier] of tiers.slice(1).entries()) {
		const previous = tiers[index];
		if (tier.quantity === previous.quantity) {
			return { error: `Hay dos opciones para ${tier.quantity} unidades.` };
		}
		if (tier.percent <= previous.percent) {
			return {
				error: `Llevando ${tier.quantity} el descuento tiene que ser mayor que llevando ${previous.quantity}.`,
			};
		}
	}

	const target = parseTarget(form);
	if ("error" in target) return target;

	return {
		settings: {
			enabled: form.enabled,
			tiers,
			...target.scope,
			includeOnSale: form.includeOnSale,
		},
	};
}

/** Reads only the list that was chosen. An empty one is not "every product". */
function parseTarget({
	appliesTo,
	categories,
	products,
}: QuantityPromoForm): { scope: ProductScope } | { error: string } {
	if (appliesTo === "all") {
		return { scope: { categories: [], productHandles: [] } };
	}

	if (appliesTo === "categories") {
		const names = new Set(
			categories
				.split("\n")
				.map((line) => line.trim())
				.filter(Boolean),
		);
		if (names.size === 0) return { error: "Escribí al menos una categoría." };
		if (names.size > MAX_CATEGORIES) {
			return { error: `Se pueden cargar hasta ${MAX_CATEGORIES} categorías.` };
		}
		for (const name of names) {
			if (/^(https?:|www\.|\/)/i.test(name) || name.length > MAX_CATEGORY) {
				return {
					error: `Escribí el nombre de la categoría, no un link: ${name.slice(0, MAX_CATEGORY)}`,
				};
			}
		}
		return { scope: { categories: [...names], productHandles: [] } };
	}

	const handles = new Set<string>();
	for (const line of products.split(/\s+/).filter(Boolean)) {
		const handle = parseHandle(line);
		if (!handle) return { error: `No reconocemos este producto: ${line}` };
		handles.add(handle);
	}
	if (handles.size === 0)
		return { error: "Pegá el link de al menos un producto." };
	if (handles.size > MAX_PRODUCTS) {
		return { error: `Se pueden cargar hasta ${MAX_PRODUCTS} productos.` };
	}
	return { scope: { categories: [], productHandles: [...handles] } };
}

/** Takes a product link, such as `/productos/malbec-x6/?variant=1`, or a handle. */
export function parseHandle(value: string): string | null {
	const handle = value.includes("/")
		? value.match(/\/(?:productos|produtos|products)\/([^/?#]+)/)?.[1]
		: value;
	return handle && /^[\p{L}\p{N}_-]+$/u.test(handle)
		? handle.toLowerCase()
		: null;
}
