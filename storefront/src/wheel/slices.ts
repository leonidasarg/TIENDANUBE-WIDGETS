import type {
	PrizeWheelConfig,
	WheelPrize,
} from "../../../shared/widget-config.ts";

/** One slice of the wheel. `null` has no prize. */
export type Slice = WheelPrize | null;

/** Every slice has the same size and the same chance, so the wheel shows the real odds. */
export function buildSlices({
	prizes,
	emptySlices,
}: Pick<PrizeWheelConfig, "prizes" | "emptySlices">): Slice[] {
	const groups: Slice[][] = prizes.map((prize) =>
		Array.from({ length: prize.slices }, () => prize),
	);
	groups.push(Array.from({ length: emptySlices }, () => null));
	const sorted = groups.sort((a, b) => b.length - a.length).flat();

	// Every other place first, so that equal slices end up apart.
	const slices: Slice[] = [];
	const half = Math.ceil(sorted.length / 2);
	for (const [index, slice] of sorted.entries()) {
		slices[index < half ? index * 2 : (index - half) * 2 + 1] = slice;
	}
	return slices;
}

/** Same chance for every slice. */
export const pickSlice = (slices: Slice[]) =>
	Math.floor(Math.random() * slices.length);

const TURNS = 5;

/** Clockwise degrees that leave the middle of a slice under the pointer, at the top. */
export const landingAngle = (index: number, count: number) =>
	TURNS * 360 - ((index + 0.5) * 360) / count;
