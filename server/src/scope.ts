import type { ProductScope } from "../../shared/widget-config.ts";
import { parseHandle } from "./quantity.ts";

const MAX_LINES = 200;
const MAX_CATEGORY = 100;

export const scopeText = ({ categories, productHandles }: ProductScope) =>
	[
		...categories,
		...productHandles.map((handle) => `/productos/${handle}/`),
	].join("\n");

/** Reads one category name or product link per line. */
export function parseScope(
	text: string,
): { scope: ProductScope } | { error: string } {
	const categories = new Set<string>();
	const productHandles = new Set<string>();
	const lines = text
		.split("\n")
		.map((line) => line.trim())
		.filter(Boolean);
	if (lines.length > MAX_LINES) {
		return {
			error: `se pueden cargar hasta ${MAX_LINES} categorías o productos.`,
		};
	}
	for (const line of lines) {
		// A category can have a slash in its name, such as "Tops / Remeras".
		const handle = line.includes("/") ? parseHandle(line) : null;
		if (handle) {
			productHandles.add(handle);
		} else if (/^(https?:|www\.|\/)/i.test(line)) {
			return {
				error: `este link no es de un producto: ${line}. Para una categoría, escribí su nombre.`,
			};
		} else if (line.length > MAX_CATEGORY) {
			return { error: "hay un nombre de categoría demasiado largo." };
		} else {
			categories.add(line);
		}
	}
	return {
		scope: {
			categories: [...categories],
			productHandles: [...productHandles],
		},
	};
}
