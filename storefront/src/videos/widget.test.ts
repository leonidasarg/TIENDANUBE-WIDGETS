import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VideoSliderConfig } from "../../../shared/widget-config.ts";
import { startVideoSlider } from "./widget.tsx";

const youtube = (id: string) => ({ type: "youtube" as const, id, title: id });
const config: VideoSliderConfig = {
	title: "Conocé la bodega",
	format: "horizontal",
	position: "bottom",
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

async function store({
	page = "home",
	device = "desktop",
	observer = { ok: true } as { ok: boolean },
	...overrides
}: Partial<VideoSliderConfig> & {
	page?: string;
	device?: string;
	observer?: { ok: boolean } | Error;
} = {}) {
	const slots = new Map<string, unknown>();
	const state = {
		location: { page: { type: page } },
		device: { type: device },
	};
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
		navigate: (type: string) => {
			state.location.page.type = type;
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
		const home = await store();
		expect([...home.slots.keys()]).toEqual(["before_footer"]);
		expect(home.find("carouselItem")).toHaveLength(5);
		expect(home.find("img")).toHaveLength(5);
		home.view(false);
		expect(home.players()).toEqual([]);
		home.view(true);
		expect(home.players()).toEqual(["uno", "dos", "tres"]);
	});

	it("saca los videos que quedaron atrás", async () => {
		const home = await store();
		home.view(true);
		home.swipe(2);
		expect(home.players()).toEqual(["tres", "cuatro", "cinco"]);
	});

	it("carga menos reproductores en el celular", async () => {
		const home = await store({ device: "mobile" });
		home.view(true);
		expect(home.players()).toEqual(["uno", "dos"]);
	});

	it.each([
		["no se puede seguir", { ok: false }],
		["seguirlo falla", new Error("sin puente")],
	])("carga los videos igual si %s", async (_, observer) => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const home = await store({ observer });
		expect(home.players()).toEqual(["uno", "dos", "tres"]);
	});

	it("reproduce archivos propios, con o sin portada", async () => {
		const home = await store({
			position: "top",
			format: "vertical",
			videos: [
				{ type: "file", src: "https://x.com/a.mp4", poster: null, title: "" },
				{
					type: "file",
					src: "https://x.com/b.mp4",
					poster: "https://x.com/b.jpg",
					title: "",
				},
			],
		});
		expect([...home.slots.keys()]).toEqual(["before_main_content"]);
		expect(home.find("img")).toHaveLength(1);
		home.view(true);
		expect(home.find("videoPlayer")).toMatchObject([
			{ src: "https://x.com/a.mp4", aspectRatio: "9/16" },
			{ src: "https://x.com/b.mp4", poster: "https://x.com/b.jpg" },
		]);
	});

	it("aparece solo en el inicio", async () => {
		const home = await store({ page: "product" });
		expect(home.slots.size).toBe(0);
		expect(home.watch).not.toHaveBeenCalled();
		home.navigate("home");
		expect(home.slots.size).toBe(1);
		home.navigate("checkout");
		expect(home.slots.size).toBe(0);
	});
});
