import { Column, Row, Text } from "@tiendanube/nube-sdk-jsx";
import { keyframes, styled, theme } from "@tiendanube/nube-sdk-ui";
import type { InstallmentsOffer } from "./message.ts";

// The colors of the store's main button, so the card belongs to any theme.
const BACKGROUND = `var(--button-primary-background, ${theme.color.accent})`;
const FOREGROUND = `var(--button-primary-color, ${theme.color.main.background})`;

const appear = keyframes`
	from { opacity: 0; transform: translateY(6px); }
	to { opacity: 1; transform: none; }
`;

const Card = styled(Row)`
	box-sizing: border-box;
	width: 100%;
	max-width: 420px;
	margin: 14px 0;
	align-items: stretch;
	overflow: hidden;
	border-radius: 12px;
	background: ${BACKGROUND};
	color: ${FOREGROUND};
	font-family: ${theme.typography.body.font};
	animation: ${appear} 320ms ease-out;
	@media (prefers-reduced-motion: reduce) { animation: none; }
`;

const Count = styled(Column)`
	flex: none;
	align-items: center;
	justify-content: center;
	padding: 12px 20px;
	border-right: 2px dashed ${FOREGROUND};
`;

const CountNumber = styled(Text)`
	margin: 0;
	font-size: 44px;
	line-height: 1;
	font-weight: 700;
	color: ${FOREGROUND};
`;

const CountLabel = styled(Text)`
	margin: 2px 0 0;
	font-size: 14px;
	line-height: 1.2;
	font-weight: 600;
	color: ${FOREGROUND};
`;

const Details = styled(Column)`
	flex: 1;
	min-width: 0;
	justify-content: center;
	padding: 12px 18px;
`;

const Headline = styled(Text)`
	margin: 0;
	font-size: 16px;
	line-height: 1.3;
	font-weight: 600;
	color: ${FOREGROUND};
`;

const Amount = styled(Text)`
	margin: 0;
	font-size: 26px;
	line-height: 1.2;
	font-weight: 700;
	color: ${FOREGROUND};
`;

const Total = styled(Text)`
	margin: 2px 0 0;
	font-size: 14px;
	line-height: 1.3;
	color: ${FOREGROUND};
`;

export function InstallmentsCard({ count, amount, total }: InstallmentsOffer) {
	return (
		<Card>
			<Count>
				<CountNumber>{`${count}`}</CountNumber>
				<CountLabel>cuotas</CountLabel>
			</Count>
			<Details>
				<Headline>sin interés de</Headline>
				<Amount>{amount}</Amount>
				<Total>{`Pagás ${total} en total`}</Total>
			</Details>
		</Card>
	);
}
