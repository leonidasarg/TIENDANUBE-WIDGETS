import { Column, Row, Text } from "@tiendanube/nube-sdk-jsx";
import type { Signal } from "@tiendanube/nube-sdk-signals";
import { styled, theme } from "@tiendanube/nube-sdk-ui";
import type { TimeLeft } from "./time.ts";

/** The digits on screen. Changing them does not render the banner again. */
export type ClockSignals = Record<keyof TimeLeft, Signal<string>>;

// The colors of the store's main button, so the banner belongs to any theme.
const BACKGROUND = `var(--button-primary-background, ${theme.color.accent})`;
const FOREGROUND = `var(--button-primary-color, ${theme.color.main.background})`;

const textCss = `
	margin: 0;
	color: ${FOREGROUND};
`;

// NubeSDK cuts the bar off at 15% of the screen height: about 100px on a phone.
const Bar = styled(Row)`
	box-sizing: border-box;
	width: 100%;
	flex-wrap: wrap;
	align-items: center;
	justify-content: center;
	gap: 4px 20px;
	padding: 7px 12px;
	background: ${BACKGROUND};
	color: ${FOREGROUND};
	font-family: ${theme.typography.body.font};
	@media (max-height: 420px) { padding: 2px 12px; row-gap: 2px; }
`;

const BarMessage = styled(Text)`
	${textCss}
	font-size: 15px;
	line-height: 1.25;
	font-weight: 700;
	text-align: center;
	text-wrap: balance;
	@media (max-width: 374px) { font-size: 14px; }
`;

const BarExtras = styled(Row)`
	flex-wrap: wrap;
	align-items: center;
	justify-content: center;
	gap: 4px 14px;
	@media (max-width: 374px) { column-gap: 8px; }
`;

const Card = styled(Column)`
	box-sizing: border-box;
	width: 100%;
	max-width: 420px;
	margin: 14px 0;
	padding: 16px 18px;
	gap: 12px;
	border-radius: 12px;
	background: ${BACKGROUND};
	color: ${FOREGROUND};
	font-family: ${theme.typography.body.font};
`;

const CardMessage = styled(Text)`
	${textCss}
	font-size: 18px;
	line-height: 1.3;
	font-weight: 700;
`;

const CardEnd = styled(Text)`
	${textCss}
	font-size: 14px;
	line-height: 1.3;
`;

const BarClock = styled(Row)`
	flex: none;
	align-items: baseline;
	gap: 8px;
	@media (max-width: 374px) { gap: 5px; }
`;

const CardClock = styled(Row)`
	width: 100%;
	gap: 8px;
`;

const BarUnit = styled(Row)`
	align-items: baseline;
	gap: 2px;
`;

const CardUnit = styled(Column)`
	flex: 1;
	min-width: 0;
	align-items: center;
	padding: 8px 4px;
	border-radius: 8px;
	background: color-mix(in srgb, ${FOREGROUND} 14%, transparent);
`;

const BarNumber = styled(Text)`
	${textCss}
	font-size: 18px;
	line-height: 24px;
	font-weight: 700;
	font-variant-numeric: tabular-nums;
	@media (max-width: 374px) { font-size: 15px; }
`;

const CardNumber = styled(Text)`
	${textCss}
	font-size: 28px;
	line-height: 1.15;
	font-weight: 700;
	font-variant-numeric: tabular-nums;
`;

const UnitLabel = styled(Text)`
	${textCss}
	font-size: 13px;
	line-height: 1.3;
`;

const BarCouponLabel = styled(UnitLabel)`
	@media (max-width: 480px) { display: none; }
`;

const couponCss = `
	box-sizing: border-box;
	align-items: center;
	gap: 6px;
	border: 1px dashed ${FOREGROUND};
	border-radius: 8px;
`;

const BarCoupon = styled(Row)`
	${couponCss}
	min-width: 0;
	padding: 0 8px;
`;

const CardCoupon = styled(Row)`
	${couponCss}
	flex-wrap: wrap;
	padding: 8px 12px;
`;

// The copy button comes from NubeSDK, inside the text that it copies.
const Code = styled(Text)`
	${textCss}
	display: inline-flex;
	align-items: center;
	gap: 6px;
	min-width: 0;
	font-size: 15px;
	line-height: 24px;
	font-weight: 700;
	white-space: nowrap;
	& button {
		flex: none;
		min-width: 24px;
		min-height: 24px;
		color: ${FOREGROUND};
		cursor: pointer;
	}
	& button:focus-visible { outline: 2px solid ${FOREGROUND}; outline-offset: 1px; }
`;

const BarCode = styled(Code)`
	@media (max-width: 374px) { font-size: 13px; gap: 2px; }
`;

const UNITS = [
	{ unit: "days", short: "d", long: "días" },
	{ unit: "hours", short: "h", long: "horas" },
	{ unit: "minutes", short: "m", long: "min" },
	{ unit: "seconds", short: "s", long: "seg" },
] as const;

const unitsOf = (withDays: boolean) =>
	UNITS.filter(({ unit }) => withDays || unit !== "days");

type BannerProps = {
	message: string;
	coupon: string;
	/** `null` for a banner without an end date. */
	clock: ClockSignals | null;
	withDays: boolean;
};

export function BannerBar({ message, coupon, clock, withDays }: BannerProps) {
	return (
		<Bar>
			<BarMessage>{message}</BarMessage>
			{clock || coupon ? (
				<BarExtras>
					{clock ? (
						<BarClock>
							{unitsOf(withDays).map(({ unit, short }) => (
								<BarUnit key={unit}>
									<BarNumber>{clock[unit]}</BarNumber>
									<UnitLabel>{short}</UnitLabel>
								</BarUnit>
							))}
						</BarClock>
					) : (
						<></>
					)}
					{coupon ? (
						<BarCoupon>
							<BarCouponLabel>Cupón</BarCouponLabel>
							<BarCode showCopyButton>{coupon}</BarCode>
						</BarCoupon>
					) : (
						<></>
					)}
				</BarExtras>
			) : (
				<></>
			)}
		</Bar>
	);
}

export function BannerCard({
	message,
	coupon,
	clock,
	withDays,
	end,
}: BannerProps & { end: string | null }) {
	return (
		<Card>
			<CardMessage>{message}</CardMessage>
			{clock ? (
				<CardClock>
					{unitsOf(withDays).map(({ unit, long }) => (
						<CardUnit key={unit}>
							<CardNumber>{clock[unit]}</CardNumber>
							<UnitLabel>{long}</UnitLabel>
						</CardUnit>
					))}
				</CardClock>
			) : (
				<></>
			)}
			{coupon ? (
				<CardCoupon>
					<UnitLabel>Usá el cupón</UnitLabel>
					<Code showCopyButton>{coupon}</Code>
				</CardCoupon>
			) : (
				<></>
			)}
			{end ? <CardEnd>{end}</CardEnd> : <></>}
		</Card>
	);
}
