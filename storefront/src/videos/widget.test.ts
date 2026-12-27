import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VideoSliderConfig } from "../../../shared/widget-config.ts";
import { startVideoSlider } from "./widget.tsx";

const everywhere = { categories: [], productHandles: [] };
const youtube = (id: string) => ({
	type: "youtube" as const,
	id,
	title: id,
	...everywhere,
});
const config: VideoSliderConfig = {
	title: "Conocé la bodega",
	format: "horizontal",
	videos: ["uno", "dos", "tres", "cuatro", "cinco"].map(youtube),
};

type Node = {
	type?: string;
	src?: string;
	children?: unknown;
	onIndexChange?: (event: unknown) => void;
};
const nodes = (node: unknown): Node[] => {
	if (Array.isArray(node)) return node.flatMap(nodes);
	if (!node || typeof node !== "object") return [];
	return [node as Node, ...nodes((node as Node).children)];
};

const pageOf = (type: string, handle = "malbec-x6", category = "Tintos") => ({
	type,
	data: {
		product: { handle: { es: handle }, categories: [{ name: category }] },
	},
});

async function store({
	page = "product",
	observer = { ok: true } as { ok: boolean },
	...overrides
}: Partial<VideoSliderConfig> & {
	page?: string;
	observer?: { ok: boolean } | Error;
} = {}) {
	const slots = new Map<string, unknown>();
	const state = { location: { page: pageOf(page) } };
	let onView = (_: { visible: boolean }) => {};
	let onNavigate = () => {};
	const watch = vi.fn(async (_: unknown, callback: typeof onView) => {
		if (observer instanceof Error) throw observer;
		onView = callback;
		return observer;
	});
	const nube = {
		getState: () => state,
		on: (_: string, listener: () => void) => {
			onNavigate = listener;
		},
		api: { getObserver: () => ({ watch }) },
		render: (slot: string, component: unknown) => slots.set(slot, component),
		clearSlot: (slot: string) => slots.delete(slot),
	};
	await startVideoSlider(
		nube as unknown as NubeSDK,
		Promise.resolve({ ...config, ...overrides }),
	);
	await new Promise((resolve) => setTimeout(resolve));

	const find = (type: string) =>
		nodes([...slots.values()]).filter((node) => node.type === type);
	return {
		slots,
		watch,
		players: () => find("videoYouTube").map(({ src }) => src),
		find,
		view: (visible: boolean) => onView({ visible }),
		swipe: (index: number) =>
			find("carouselRoot")[0].onIndexChange?.({ value: { index } }),
		navigate: (...page: Parameters<typeof pageOf>) => {
			state.location.page = pageOf(...page);
			onNavigate();
		},
	};
}

beforeEach(() => {
	vi.stubGlobal("self", { __APP_DATA__: { id: "123" } });
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("slider de videos", () => {
	it("muestra solo las portadas hasta que el cliente llega", async () => {
		const page = await store();
		expect([...page.slots.keys()]).toEqual(["after_product_description"]);
		expect(page.find("carouselItem")).toHaveLength(5);
		expect(page.find("img")).toHaveLength(5);
		page.view(false);
		expect(page.players()).toEqual([]);
		page.view(true);
		expect(page.players()).toEqual(["uno", "dos"]);
	});

	it("saca los videos que quedaron atrás", async () => {
		const page = await store();
		page.view(true);
		page.swipe(3);
		expect(page.players()).toEqual(["cuatro", "cinco"]);
	});

	it.each([
		["no se puede seguir", { ok: false }],
		["seguirlo falla", new Error("sin puente")],
	])("carga los videos igual si %s", async (_, observer) => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const page = await store({ observer });
		expect(page.players()).toEqual(["uno", "dos"]);
	});

	it("reproduce archivos propios, con o sin portada", async () => {
		const file = { type: "file" as const, title: "", ...everywhere };
		const page = await store({
			format: "vertical",
			videos: [
				{ ...file, src: "https://x.com/a.mp4", poster: null },
				{ ...file, src: "https://x.com/b.mp4", poster: "https://x.com/b.jpg" },
			],
		});
		expect(page.find("img")).toHaveLength(1);
		page.view(true);
		expect(page.find("videoPlayer")).toMatchObject([
			{ src: "https://x.com/a.mp4", aspectRatio: "9/16" },
			{ src: "https://x.com/b.mp4", poster: "https://x.com/b.jpg" },
		]);
	});

	it("muestra los de Instagram con su propia tarjeta", async () => {
		const page = await store({
			videos: ["a", "b", "c", "d"].map((id) => ({
				...youtube(id),
				type: "instagram" as const,
			})),
		});
		expect(page.find("iframe")).toHaveLength(0);
		page.view(true);
		expect(page.find("iframe").map(({ src }) => src)).toEqual([
			"https://www.instagram.com/reel/a/embed/",
			"https://www.instagram.com/reel/b/embed/",
			"https://www.instagram.com/reel/c/embed/",
		]);
	});

	it("muestra los videos de cada producto", async () => {
		const page = await store({
			videos: [
				youtube("todos"),
				{ ...youtube("tintos"), categories: ["tintos"] },
				{ ...youtube("aceite"), productHandles: ["aceite"] },
			],
		});
		page.view(true);
		expect(page.players()).toEqual(["todos", "tintos"]);
		page.navigate("product", "aceite", "Aceites");
		expect(page.players()).toEqual(["todos", "aceite"]);
	});

	it("no aparece si el producto no tiene videos", async () => {
		const page = await store({
			videos: [{ ...youtube("aceite"), productHandles: ["aceite"] }],
		});
		expect(page.slots.size).toBe(0);
		page.navigate("product", "aceite");
		expect(page.slots.size).toBe(1);
		page.navigate("product");
		expect(page.slots.size).toBe(0);
	});

	it.each(["home", "category"])("no aparece en %s", async (type) => {
		const page = await store({ page: type });
		expect(page.slots.size).toBe(0);
		expect(page.watch).not.toHaveBeenCalled();
	});
});
