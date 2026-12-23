import type { SizeGuideConfig } from "../../shared/widget-config.ts";
import { parseScope, scopeText } from "./scope.ts";

export type SizeGuideSettings = SizeGuideConfig & { enabled: boolean };

/** Empty: made-up measurements could end up published as the store's. */
export const DEFAULT_SIZE_GUIDE: SizeGuideSettings = {
	enabled: false,
	tables: [],
};

export const MAX_TABLES = 20;
export const MAX_TITLE = 60;
export const MAX_NOTE = 500;
const MAX_COLUMNS = 8;
const MAX_ROWS = 30;
const MAX_CELL = 40;

/** The form as text, to give back what was typed when something is wrong. */
export type SizeGuideForm = {
	enabled: boolean;
	tables: { title: string; cells: string; note: string; scope: string }[];
};

const text = (value: unknown) =>
	typeof value === "string" ? value.replaceAll("\r\n", "\n").trim() : "";

// A pasted table can start with an empty cell, which is a tab.
const cellsText = (value: unknown) =>
	text(value) &&
	String(value)
		.replaceAll("\r\n", "\n")
		.replace(/^(?:[^\S\n]*\n)+/, "")
		.trimEnd();

const withSpareTable = (tables: SizeGuideForm["tables"]) =>
	tables.length < MAX_TABLES
		? [...tables, { title: "", cells: "", note: "", scope: "" }]
		: tables;

export function readSizeGuideForm(
	body: Record<string, unknown>,
): SizeGuideForm {
	const tables = Array.from({ length: MAX_TABLES }, (_, index) => ({
		title: text(body[`title${index}`]),
		cells: cellsText(body[`cells${index}`]),
		note: text(body[`note${index}`]),
		scope: text(body[`scope${index}`]),
	})).filter((row) => row.title || row.cells || row.note || row.scope);
	return { enabled: body.enabled === "on", tables: withSpareTable(tables) };
}

export const sizeGuideForm = ({
	enabled,
	tables,
}: SizeGuideSettings): SizeGuideForm => ({
	enabled,
	tables: withSpareTable(
		tables.map(({ title, columns, rows, note, ...scope }) => ({
			title,
			cells: [columns, ...rows].map((row) => row.join(" | ")).join("\n"),
			note,
			scope: scopeText(scope),
		})),
	),
});

export function parseSizeGuideForm(
	form: SizeGuideForm,
): { settings: SizeGuideSettings } | { error: string } {
	const tables: SizeGuideSettings["tables"] = [];
	for (const [index, table] of form.tables.entries()) {
		const { title, note } = table;
		if (!title && !table.cells && !note && !table.scope) continue;
		const name = `Tabla ${index + 1}`;
		if (title.length > MAX_TITLE) {
			return {
				error: `${name}: el título puede tener hasta ${MAX_TITLE} caracteres.`,
			};
		}
		if (note.length > MAX_NOTE) {
			return {
				error: `${name}: el texto de cómo medirse puede tener hasta ${MAX_NOTE} caracteres.`,
			};
		}
		const cells = parseCells(table.cells);
		if ("error" in cells) return { error: `${name}: ${cells.error}` };
		const result = parseScope(table.scope);
		if ("error" in result) return { error: `${name}: ${result.error}` };
		tables.push({ title, ...cells, note, ...result.scope });
	}
	if (form.enabled && tables.length === 0) {
		return { error: "Cargá al menos una tabla para mostrar el widget." };
	}
	return { settings: { enabled: form.enabled, tables } };
}

/** Takes cells split by tabs, as spreadsheets copy them, or by bars. */
function parseCells(
	value: string,
): { columns: string[]; rows: string[][] } | { error: string } {
	const separator = value.includes("\t") ? "\t" : "|";
	const [columns, ...rows] = value
		.split("\n")
		.filter((line) => line.trim())
		.map((line) => line.split(separator).map((cell) => cell.trim()));
	if (!columns || rows.length === 0) {
		return { error: "cargá los títulos y al menos una línea de medidas." };
	}
	// Spreadsheets also copy the empty columns at the end.
	while (columns.length > 1 && !columns.at(-1)) columns.pop();
	if (columns.length < 2) {
		return {
			error: "separá las columnas con una barra |, por ejemplo: Talle | Busto.",
		};
	}
	if (columns.length > MAX_COLUMNS || rows.length > MAX_ROWS) {
		return {
			error: `entran hasta ${MAX_COLUMNS} columnas y ${MAX_ROWS} líneas de medidas.`,
		};
	}
	for (const row of rows) {
		while (row.length > columns.length && !row.at(-1)) row.pop();
		if (row.length > columns.length) {
			return {
				error: `la línea "${row[0]}" tiene más columnas que los títulos.`,
			};
		}
		while (row.length < columns.length) row.push("");
	}
	if ([columns, ...rows].flat().some((cell) => cell.length > MAX_CELL)) {
		return { error: `cada celda puede tener hasta ${MAX_CELL} caracteres.` };
	}
	return { columns: [columns[0] || "Talle", ...columns.slice(1)], rows };
}
