import { Column, Icon, Row, Text } from "@tiendanube/nube-sdk-jsx";
import { styled, theme } from "@tiendanube/nube-sdk-ui";
import type { ShippingProgress } from "./progress.ts";

// The colors of the store's main button, so the widget belongs to any theme.
const PRIMARY = `var(--button-primary-background, ${theme.color.accent})`;
const ON_PRIMARY = `var(--button-primary-color, ${theme.color.main.background})`;

// NubeSDK cuts the bar off at 15% of the screen height: about 100px on a phone.
const Bar = styled(Column)`
	box-sizing: border-box;
	width: 100%;
	align-items: center;
	gap: 7px;
	padding: 9px 16px;
	background: ${PRIMARY};
	color: ${ON_PRIMARY};
	font-family: ${theme.typography.body.font};
	@media (max-height: 420px) { padding: 4px 12px; gap: 3px; }
`;

const Line = styled(Row)`
	align-items: center;
	justify-content: center;
	gap: 8px;
`;

const BarMessage = styled(Text)`
	margin: 0;
	min-width: 0;
	font-size: 15px;
	line-height: 1.25;
	font-weight: 700;
	text-align: center;
	text-wrap: balance;
	color: ${ON_PRIMARY};
	@media (max-width: 374px) { font-size: 14px; }
`;

const Track = styled(Row)`
	width: 100%;
	max-width: 420px;
	height: 6px;
	overflow: hidden;
	border-radius: 999px;
	background: color-mix(in srgb, ${ON_PRIMARY} 28%, transparent);
`;

const Fill = styled(Row)`
	height: 100%;
	border-radius: 999px;
	background: ${ON_PRIMARY};
`;

const Label = styled(Row)`
	box-sizing: border-box;
	width: fit-content;
	max-width: 100%;
	align-items: center;
	gap: 8px;
	margin: 12px 0;
	padding: 8px 14px;
	border: 1px solid ${PRIMARY};
	border-radius: 8px;
	background: color-mix(in srgb, ${PRIMARY} 9%, transparent);
	font-family: ${theme.typography.body.font};
`;

const LabelText = styled(Text)`
	margin: 0;
	min-width: 0;
	font-size: 15px;
	line-height: 1.3;
	font-weight: 700;
	color: ${PRIMARY};
`;

export function ShippingBar({ message, percent }: ShippingProgress) {
	return (
		<Bar>
			<Line>
				<Icon name="truck" size="20px" color={ON_PRIMARY} />
				<BarMessage>{message}</BarMessage>
			</Line>
			{percent === null ? (
				<></>
			) : (
				<Track>
					<Fill style={{ width: `${percent}%` }} />
				</Track>
			)}
		</Bar>
	);
}

export function ShippingLabel({ message }: { message: string }) {
	return (
		<Label>
			<Icon name="truck" size="20px" color={PRIMARY} />
			<LabelText>{message}</LabelText>
		</Label>
	);
}
