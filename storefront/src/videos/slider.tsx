import {
	Box,
	Carousel,
	Column,
	Iframe,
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
import { ON_PRIMARY, PRIMARY, TEXT } from "../colors.ts";

const GAP = 16;

// Ipanema can have the description twice in a page, and the slider in both. The
// last rule hides the one that comes after another.
const Section = styled(Column)`
	box-sizing: border-box;
	width: 100%;
	min-width: 0;
	margin: 24px 0;
	color: ${TEXT};
	font-family: ${theme.typography.body.font};
	:has(&) ~ * & { display: none; }
`;

const Header = styled(Row)`
	align-items: center;
	justify-content: space-between;
	gap: 16px;
	margin-bottom: 12px;
`;

const Title = styled(Text)`
	flex: 1;
	min-width: 0;
	margin: 0;
	font-size: 18px;
	line-height: 1.3;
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

// The column of the product is narrow on every screen, so part of the next
// video shows that there are more. YouTube asks for players of at least 200 px.
const Single = styled(Carousel.Item)`
	flex: 0 0 100%;
	min-width: 0;
`;
const Horizontal = styled(Carousel.Item)`
	flex: 0 0 88%;
	min-width: 0;
`;
const Vertical = styled(Carousel.Item)`
	flex: 0 0 max(200px, 42%);
	min-width: 0;
`;
// Instagram shows its own card, with the same shape in both formats.
const Post = styled(Carousel.Item)`
	flex: 0 0 min(300px, 88%);
	min-width: 0;
`;

// NubeSDK gives every YouTube player a box of 16:9, even inside a vertical one.
const FRAME = `
	position: relative;
	width: 100%;
	overflow: hidden;
	border-radius: 12px;
	background: #111;
	& div:has(> iframe) { min-height: 100%; }
	& iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
`;
const HorizontalFrame = styled(Box)`${FRAME} aspect-ratio: 16 / 9;`;
const VerticalFrame = styled(Box)`${FRAME} aspect-ratio: 9 / 16;`;
// The video of Instagram is 4:5, and its header and footer take 190 px more.
const PostFrame = styled(Box)`
	${FRAME}
	box-sizing: content-box;
	height: 190px;
	padding-bottom: 125%;
	width: calc(100% - 2px);
	border: 1px solid #dbdbdb;
	background: #fff;
`;

const Cover = styled(Image)`
	display: block;
	width: 100%;
	height: 100%;
	object-fit: cover;
`;

const Caption = styled(Text)`
	margin: 8px 0 0;
	font-size: 15px;
	line-height: 1.4;
	overflow-wrap: anywhere;
	color: ${TEXT};
`;

/** Most videos on screen at once, counting the one that is cut off. */
export const visibleVideos = (format: VideoFormat, videos: SliderVideo[]) =>
	format === "vertical" || videos.some(({ type }) => type === "instagram")
		? 3
		: 2;

function coverOf(video: SliderVideo): string | null {
	if (video.type === "youtube") {
		return `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
	}
	return video.type === "file" ? video.poster : null;
}

function Player({
	video,
	format,
}: { video: SliderVideo; format: VideoFormat }) {
	if (video.type === "instagram") {
		return (
			<Iframe
				src={`https://www.instagram.com/reel/${video.id}/embed/`}
				width="100%"
				height="100%"
			/>
		);
	}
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
	const VideoItem =
		format === "vertical"
			? Vertical
			: videos.length === 1
				? Single
				: Horizontal;
	const VideoFrame = format === "vertical" ? VerticalFrame : HorizontalFrame;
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
						const isPost = video.type === "instagram";
						const Item = isPost ? Post : VideoItem;
						const Frame = isPost ? PostFrame : VideoFrame;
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
