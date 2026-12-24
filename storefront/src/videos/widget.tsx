import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import type {
	SliderVideo,
	VideoSliderConfig,
} from "../../../shared/widget-config.ts";
import { currentProduct, matchScope } from "../scope.ts";
import { VideoSlider, visibleVideos } from "./slider.tsx";

const SLOT = "after_product_description";

export async function startVideoSlider(
	nube: NubeSDK,
	pendingConfig: Promise<VideoSliderConfig | null>,
) {
	const config = await pendingConfig;
	if (!config) return;

	const { title, format } = config;
	/** Those of the current product. Without any, there is no slider. */
	let videos: SliderVideo[] = [];
	/** Players weigh a lot, so they wait until the slider is on screen. */
	let reached = false;
	let watching = false;
	let current = 0;

	const slider = () => (
		<VideoSlider
			title={title}
			format={format}
			videos={videos}
			// Taking the player away also stops a video that was left behind.
			isLoaded={(index) =>
				reached &&
				index >= current &&
				index < current + visibleVideos(format, videos)
			}
			onIndexChange={(index) => {
				if (index === current) return;
				current = index;
				render();
			}}
		/>
	);

	const render = () => {
		if (videos.length > 0) nube.render(SLOT, slider());
	};

	const load = () => {
		if (reached) return;
		reached = true;
		render();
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
		if (videos.length > 0) nube.clearSlot(SLOT);
		const product = currentProduct(nube.getState());
		videos = product
			? config.videos.filter((video) => matchScope(product, video))
			: [];
		current = 0;
		if (videos.length === 0) return;
		render();
		watch().catch((error) => {
			console.warn("[widgets] No se pudo seguir el slider de videos", error);
			load();
		});
	};

	nube.on("location:updated", update);
	update();
}
