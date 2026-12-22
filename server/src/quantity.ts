import type {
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
	productHandles: [],
	includeOnSale: false,
};

export const MAX_TIERS = 4;
export const MIN_QUANTITY = 2;
export const MAX_QUANTITY = 99;
export const MAX_PERCENT = 90;
export const MAX_LABEL = 24;
const MAX_PRODUCTS = 200;

/** The form as text, to give back what was typed when something is wrong. */
export type QuantityPromoForm = {
	enabled: boolean;
	tiers: { quantity: string; percent: string; label: string }[];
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
		products: settings.productHandles.join("\n"),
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

	const productHandles = new Set<string>();
	for (const line of form.products.split(/\s+/).filter(Boolean)) {
		const handle = parseHandle(line);
		if (!handle) return { error: `No reconocemos este producto: ${line}` };
		productHandles.add(handle);
	}
	if (productHandles.size > MAX_PRODUCTS) {
		return { error: `Se pueden cargar hasta ${MAX_PRODUCTS} productos.` };
	}

	return {
		settings: {
			enabled: form.enabled,
			tiers,
			productHandles: [...productHandles],
			includeOnSale: form.includeOnSale,
		},
	};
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
