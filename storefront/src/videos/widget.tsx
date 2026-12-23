import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import type { VideoSliderConfig } from "../../../shared/widget-config.ts";
import { VISIBLE, VideoSlider } from "./slider.tsx";

// Not around a section: their slots change with each theme and home page.
const SLOTS = {
	top: "before_main_content",
	bottom: "before_footer",
} as const;

export async function startVideoSlider(
	nube: NubeSDK,
	pendingConfig: Promise<VideoSliderConfig | null>,
) {
	const config = await pendingConfig;
	if (!config) return;

	const { title, format, videos } = config;
	const slot = SLOTS[config.position];
	let shown = false;
	/** Players weigh a lot, so they wait until the slider is on screen. */
	let reached = false;
	let watching = false;
	let current = 0;

	const slider = () => {
		// On a phone there is one video and part of the next.
		const visible =
			nube.getState().device.type === "mobile" ? 2 : VISIBLE[format];
		return (
			<VideoSlider
				title={title}
				format={format}
				videos={videos}
				// Taking the player away also stops a video that was left behind.
				isLoaded={(index) =>
					reached && index >= current && index < current + visible
				}
				onIndexChange={(index) => {
					if (index === current) return;
					current = index;
					if (shown) nube.render(slot, slider());
				}}
			/>
		);
	};

	const load = () => {
		if (reached) return;
		reached = true;
		if (shown) nube.render(slot, slider());
	};

	const watch = async () => {
		if (watching) return;
		watching = true;
		const result = await nube.api
			.getObserver()
			.watch(slider(), ({ visible }) => {
				if (visible) load();
			});
		// Better heavy than without videos.
		if (!result.ok) load();
	};

	const update = () => {
		// The page may have changed its slots, so render again.
		if (shown) nube.clearSlot(slot);
		shown = nube.getState().location.page.type === "home";
		if (!shown) return;
		current = 0;
		nube.render(slot, slider());
		watch().catch((error) => {
			console.warn("[widgets] No se pudo seguir el slider de videos", error);
			load();
		});
	};

	nube.on("location:updated", update);
	update();
}
