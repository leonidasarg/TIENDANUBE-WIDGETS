import {
	Box,
	Carousel,
	Column,
	Image,
	Row,
	Text,
	Video,
} from "@tiendanube/nube-sdk-jsx";
import { styled, theme } from "@tiendanube/nube-sdk-ui";
import type {
	SliderVideo,
	VideoFormat,
	VideoSliderConfig,
} from "../../../shared/widget-config.ts";

// The colors of the store's main button, so the slider belongs to any theme.
const PRIMARY = `var(--button-primary-background, ${theme.color.accent})`;
const ON_PRIMARY = `var(--button-primary-color, ${theme.color.main.background})`;
const TEXT = `${theme.color.main.foreground}`;
const GAP = 16;

const Section = styled(Column)`
	box-sizing: border-box;
	width: 100%;
	max-width: 1200px;
	margin: 0 auto;
	padding: 32px 16px;
	color: ${TEXT};
	font-family: ${theme.typography.body.font};
`;

const Header = styled(Row)`
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	margin-bottom: 16px;
`;

const Title = styled(Text)`
	flex: 1;
	min-width: 0;
	margin: 0;
	font-size: 24px;
	line-height: 1.25;
	font-weight: 700;
	overflow-wrap: anywhere;
	color: ${TEXT};
`;

const Arrows = styled(Row)`
	flex: none;
	gap: 8px;
	margin-left: auto;
`;

// Hidden at the ends, and both of them when every video fits.
const ARROW = `
	display: flex;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;
	padding: 0;
	border: 0;
	border-radius: 50%;
	background: ${PRIMARY};
	color: ${ON_PRIMARY};
	cursor: pointer;
	&:disabled { visibility: hidden; }
	&:focus-visible { outline: 3px solid ${PRIMARY}; outline-offset: 2px; }
`;
const Previous = styled(Carousel.PrevTrigger)`${ARROW}`;
const Next = styled(Carousel.NextTrigger)`${ARROW}`;

// Few videos stay in the center instead of leaving a gap on the right.
const Items = styled(Carousel.ItemGroup)`
	justify-content: safe center;
`;

const third = `calc((100% - ${GAP * 2}px) / 3)`;
const half = `calc((100% - ${GAP}px) / 2)`;
const fifth = `calc((100% - ${GAP * 4}px) / 5)`;

// On a phone, part of the next video shows that there are more. YouTube asks
// for players of at least 200 px.
const Horizontal = styled(Carousel.Item)`
	flex: 0 0 88%;
	min-width: 0;
	@media (min-width: 768px) { flex-basis: ${third}; }
`;
const HorizontalWide = styled(Carousel.Item)`
	flex: 0 0 88%;
	min-width: 0;
	@media (min-width: 768px) { flex-basis: ${half}; }
`;
const Vertical = styled(Carousel.Item)`
	flex: 0 0 max(200px, 62%);
	min-width: 0;
	@media (min-width: 768px) { flex-basis: max(200px, ${fifth}); }
`;

const FRAME = `
	position: relative;
	width: 100%;
	overflow: hidden;
	border-radius: 12px;
	background: #111;
	& iframe { display: block; width: 100%; height: 100%; border: 0; }
`;
const HorizontalFrame = styled(Box)`${FRAME} aspect-ratio: 16 / 9;`;
const VerticalFrame = styled(Box)`${FRAME} aspect-ratio: 9 / 16;`;

const Cover = styled(Image)`
	display: block;
	width: 100%;
	height: 100%;
	object-fit: cover;
`;

const Caption = styled(Text)`
	margin: 8px 0 0;
	font-size: 16px;
	line-height: 1.4;
	overflow-wrap: anywhere;
	color: ${TEXT};
`;

/** Most videos on screen at once, which is on a computer. */
export const VISIBLE: Record<VideoFormat, number> = {
	horizontal: 3,
	vertical: 5,
};

const coverOf = (video: SliderVideo) =>
	video.type === "youtube"
		? `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`
		: video.poster;

function Player({
	video,
	format,
}: { video: SliderVideo; format: VideoFormat }) {
	return (
		<Video.Root width="100%" height="100%">
			{video.type === "youtube" ? (
				<Video.YouTube src={video.id} controls />
			) : (
				<Video.Player
					src={video.src}
					poster={video.poster ?? undefined}
					aspectRatio={format === "vertical" ? "9/16" : "16/9"}
				/>
			)}
		</Video.Root>
	);
}

export function VideoSlider({
	title,
	format,
	videos,
	isLoaded,
	onIndexChange,
}: Pick<VideoSliderConfig, "title" | "format" | "videos"> & {
	/** Whether a video has its player, or only its cover. */
	isLoaded: (index: number) => boolean;
	onIndexChange: (index: number) => void;
}) {
	const Item =
		format === "vertical"
			? Vertical
			: videos.length < VISIBLE.horizontal
				? HorizontalWide
				: Horizontal;
	const Frame = format === "vertical" ? VerticalFrame : HorizontalFrame;
	return (
		// The id lets the widget know when the slider is on screen.
		<Section id="video-slider">
			<Carousel.Root
				slidesPerView="auto"
				gap={`${GAP}px`}
				ariaLabel={title || "Videos"}
				onIndexChange={({ value }) => {
					if (value) onIndexChange(value.index);
				}}
			>
				<Header>
					{title ? <Title heading={2}>{title}</Title> : <></>}
					<Arrows>
						<Previous ariaLabel="Video anterior" />
						<Next ariaLabel="Video siguiente" />
					</Arrows>
				</Header>
				<Items>
					{videos.map((video, index) => {
						const id = `video-${index}`;
						const cover = coverOf(video);
						return (
							<Item key={id} id={id}>
								<Frame>
									{isLoaded(index) ? (
										<Player video={video} format={format} />
									) : cover ? (
										<Cover src={cover} alt="" loading="lazy" />
									) : (
										<></>
									)}
								</Frame>
								{video.title ? <Caption>{video.title}</Caption> : <></>}
							</Item>
						);
					})}
				</Items>
			</Carousel.Root>
		</Section>
	);
}
