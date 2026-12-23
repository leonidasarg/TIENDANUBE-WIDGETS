import { Box, Svg } from "@tiendanube/nube-sdk-jsx";
import { keyframes, styled } from "@tiendanube/nube-sdk-ui";
import { ON_PRIMARY, PRIMARY, TEXT } from "../colors.ts";
import { type Slice, landingAngle } from "./slices.ts";

export const SPIN_MS = 4000;

const RADIUS = 150;
/** Leaves room for the pointer, so it does not cover the winning label. */
const LABEL_EDGE = 22;
/** From the edge of the hub to the start of the label. */
const LABEL_LENGTH = 102;
const MAX_FONT = 18;
/** Width of a bold character, in relation to its size. */
const CHARACTER = 0.62;

const Frame = styled(Box)`
	position: relative;
	flex: none;
	width: min(280px, 100%, 40vh);
	aspect-ratio: 1;
	margin: 14px 0 4px;
`;

const Disc = styled(Box)`
	width: 100%;
	height: 100%;
	& svg { display: block; width: 100%; height: 100%; }
`;

const Pointer = styled(Box)`
	position: absolute;
	top: -16px;
	left: 50%;
	width: 28px;
	height: 32px;
	transform: translateX(-50%);
	& svg { display: block; width: 100%; height: 100%; }
`;

/** A new component per spin, because the animation has the angle in it. */
const spinningDisc = (degrees: number) => {
	const spin = keyframes`from { transform: rotate(0deg); } to { transform: rotate(${degrees}deg); }`;
	return styled(Disc)`
		animation: ${spin} ${SPIN_MS}ms cubic-bezier(0.15, 0.7, 0.15, 1) forwards;
		@media (prefers-reduced-motion: reduce) { animation-duration: 1ms; }
	`;
};

/** The lines between slices and the hub. */
const GAP = "#fff";
const LIGHT = `color-mix(in srgb, ${PRIMARY} 12%, transparent)`;
const MEDIUM = `color-mix(in srgb, ${PRIMARY} 30%, transparent)`;

function sliceColors(index: number, count: number) {
	// With an odd number, the last one would match the first one next to it.
	if (count % 2 === 1 && index === count - 1) {
		return { fill: MEDIUM, color: TEXT };
	}
	return index % 2 === 0
		? { fill: PRIMARY, color: ON_PRIMARY }
		: { fill: LIGHT, color: TEXT };
}

/** A point of the circle, clockwise from the top. */
function edge(degrees: number) {
	const radians = (degrees * Math.PI) / 180;
	const x = RADIUS * Math.sin(radians);
	const y = -RADIUS * Math.cos(radians);
	return `${x.toFixed(2)} ${y.toFixed(2)}`;
}

function sliceShape(slice: Slice, index: number, count: number) {
	const angle = 360 / count;
	const label = slice?.label ?? "Sin premio";
	const { fill, color } = sliceColors(index, count);
	const fontSize = Math.min(
		MAX_FONT,
		LABEL_LENGTH / (label.length * CHARACTER),
	);
	return (
		<Svg.G>
			<Svg.Path
				d={`M0 0L${edge(index * angle)}A${RADIUS} ${RADIUS} 0 0 1 ${edge((index + 1) * angle)}Z`}
				fill={fill}
				stroke={GAP}
				strokeWidth={2}
			/>
			<Svg.G transform={`rotate(${(index + 0.5) * angle - 90})`}>
				<Svg.Text
					x={RADIUS - LABEL_EDGE}
					y={fontSize * 0.35}
					textAnchor="end"
					fontSize={fontSize}
					fontWeight={700}
					fill={color}
				>
					{label}
				</Svg.Text>
			</Svg.G>
		</Svg.G>
	);
}

/** What the drawing says, for screen readers. */
function describe(slices: Slice[]) {
	const counts = new Map<string, number>();
	for (const slice of slices) {
		const label = slice?.label ?? "Sin premio";
		counts.set(label, (counts.get(label) ?? 0) + 1);
	}
	const parts = [...counts].map(
		([label, count]) => `${label}, ${count} de ${slices.length}`,
	);
	return `Ruleta con ${slices.length} porciones iguales: ${parts.join("; ")}`;
}

export function Wheel({
	slices,
	winner,
}: {
	slices: Slice[];
	/** Where it stops. `null` before the spin. */
	winner: number | null;
}) {
	const Turning =
		winner === null ? Disc : spinningDisc(landingAngle(winner, slices.length));
	const size = RADIUS + 3;
	return (
		<Frame role="img" ariaLabel={describe(slices)}>
			<Turning>
				<Svg.Root viewBox={`${-size} ${-size} ${size * 2} ${size * 2}`}>
					<Svg.G>
						{slices.map((slice, index) =>
							sliceShape(slice, index, slices.length),
						)}
					</Svg.G>
					<Svg.Circle
						cx={0}
						cy={0}
						r={RADIUS}
						fill="none"
						stroke={PRIMARY}
						strokeWidth={5}
					/>
					<Svg.Circle
						cx={0}
						cy={0}
						r={18}
						fill={GAP}
						stroke={PRIMARY}
						strokeWidth={5}
					/>
				</Svg.Root>
			</Turning>
			<Pointer>
				<Svg.Root viewBox="0 0 28 32">
					<Svg.Path
						d="M3 2H25L14 29Z"
						fill={TEXT}
						stroke={GAP}
						strokeWidth={3}
						strokeLinejoin="round"
					/>
				</Svg.Root>
			</Pointer>
		</Frame>
	);
}
