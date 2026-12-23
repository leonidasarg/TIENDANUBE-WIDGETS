import { Button, Column, Icon, Row, Text } from "@tiendanube/nube-sdk-jsx";
import { styled, theme } from "@tiendanube/nube-sdk-ui";

// The colors of the store's main button, so the popup belongs to any theme.
export const PRIMARY = `var(--button-primary-background, ${theme.color.accent})`;
export const ON_PRIMARY = `var(--button-primary-color, ${theme.color.main.background})`;
export const BACKGROUND = `${theme.color.main.background}`;
export const TEXT = `${theme.color.main.foreground}`;

// NubeSDK adds the dialog around it, with a transparent backdrop.
export const Card = styled(Column)`
	position: relative;
	box-sizing: border-box;
	width: min(400px, calc(100vw - 32px));
	max-height: calc(100vh - 32px);
	overflow-y: auto;
	align-items: center;
	gap: 12px;
	padding: 48px 24px 24px;
	border: 1px solid color-mix(in srgb, ${TEXT} 15%, transparent);
	border-radius: 16px;
	box-shadow: 0 12px 40px rgb(0 0 0 / 0.3);
	background: ${BACKGROUND};
	color: ${TEXT};
	font-family: ${theme.typography.body.font};
	text-align: center;
`;

export const CloseButton = styled(Button)`
	position: absolute;
	top: 4px;
	right: 4px;
	display: flex;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;
	min-width: 0;
	margin: 0;
	padding: 0;
	border: 0;
	border-radius: 50%;
	background: transparent;
	color: ${TEXT};
	cursor: pointer;
	&:focus-visible { outline: 3px solid ${PRIMARY}; outline-offset: -3px; }
`;

export const Title = styled(Text)`
	margin: 0;
	max-width: 100%;
	font-size: 24px;
	line-height: 1.2;
	font-weight: 700;
	text-wrap: balance;
	overflow-wrap: anywhere;
	color: ${TEXT};
`;

export const Message = styled(Text)`
	margin: 0;
	max-width: 100%;
	font-size: 16px;
	line-height: 1.4;
	text-wrap: balance;
	overflow-wrap: anywhere;
	color: ${TEXT};
`;

const Coupon = styled(Row)`
	box-sizing: border-box;
	width: 100%;
	align-items: center;
	justify-content: center;
	margin: 4px 0;
	padding: 12px;
	border: 2px dashed ${PRIMARY};
	border-radius: 12px;
	background: color-mix(in srgb, ${PRIMARY} 9%, transparent);
`;

// The copy button comes from NubeSDK, inside the text that it copies.
const Code = styled(Text)`
	display: inline-flex;
	align-items: center;
	gap: 8px;
	min-width: 0;
	margin: 0;
	font-size: 20px;
	line-height: 1.3;
	font-weight: 700;
	overflow-wrap: anywhere;
	color: ${TEXT};
	& button {
		flex: none;
		min-width: 44px;
		min-height: 44px;
		color: ${TEXT};
		cursor: pointer;
	}
	& button:focus-visible { outline: 3px solid ${PRIMARY}; }
`;

export const End = styled(Text)`
	margin: 0;
	font-size: 14px;
	line-height: 1.3;
	text-wrap: balance;
	color: ${TEXT};
`;

export const MainButton = styled(Button)`
	box-sizing: border-box;
	width: 100%;
	height: auto;
	margin: 4px 0 0;
	padding: 14px 18px;
	border: 0;
	border-radius: 12px;
	font-family: inherit;
	font-size: 16px;
	line-height: 1.3;
	font-weight: 700;
	background: ${PRIMARY};
	color: ${ON_PRIMARY};
	cursor: pointer;
	&:focus-visible { outline: 3px solid ${PRIMARY}; outline-offset: 2px; }
	&:disabled { opacity: 0.7; cursor: default; }
`;

export const CloseIcon = () => <Icon name="close" size="20px" color={TEXT} />;

export const CouponCode = ({ children }: { children: string }) => (
	<Coupon>
		<Code showCopyButton>{children}</Code>
	</Coupon>
);

export function PopupCard({
	title,
	message,
	coupon,
	end,
	onClose,
}: {
	title: string;
	message: string;
	coupon: string;
	end: string | null;
	onClose: () => void;
}) {
	return (
		<Card>
			<CloseButton ariaLabel="Cerrar" onClick={onClose}>
				<CloseIcon />
			</CloseButton>
			<Title heading={2}>{title}</Title>
			{message ? <Message>{message}</Message> : <></>}
			<CouponCode>{coupon}</CouponCode>
			{end ? <End>{end}</End> : <></>}
			<MainButton onClick={onClose}>Seguir comprando</MainButton>
		</Card>
	);
}
