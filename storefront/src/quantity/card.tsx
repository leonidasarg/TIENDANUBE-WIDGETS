import { Button, Column, Row, Text } from "@tiendanube/nube-sdk-jsx";
import { styled, theme } from "@tiendanube/nube-sdk-ui";
import { ON_PRIMARY, PRIMARY, TEXT } from "../colors.ts";
import type { QuantityOption } from "./offer.ts";

export type AddStatus = "idle" | "adding" | "added" | "failed";

const Card = styled(Column)`
	box-sizing: border-box;
	width: 100%;
	margin: 16px 0;
	gap: 14px;
	color: ${TEXT};
	font-family: ${theme.typography.body.font};
`;

const Options = styled(Column)`
	width: 100%;
	gap: 14px;
`;

const Title = styled(Text)`
	margin: 0;
	font-size: 18px;
	line-height: 1.3;
	font-weight: 700;
	color: ${TEXT};
`;

const optionCss = (border: string, background: string) => `
	position: relative;
	box-sizing: border-box;
	display: flex;
	align-items: center;
	gap: 12px;
	width: 100%;
	height: auto;
	margin: 0;
	padding: 16px 14px;
	text-align: left;
	text-transform: none;
	letter-spacing: normal;
	white-space: normal;
	font-family: inherit;
	color: ${TEXT};
	border-radius: 12px;
	border: 2px solid ${border};
	background: ${background};
	cursor: pointer;
	&:focus-visible { outline: 3px solid ${PRIMARY}; outline-offset: 2px; }
`;

const Option = styled(Button)`
	${optionCss(`color-mix(in srgb, ${TEXT} 25%, transparent)`, "transparent")}
	&:hover { border-color: ${PRIMARY}; }
`;

const SelectedOption = styled(Button)`
	${optionCss(PRIMARY, `color-mix(in srgb, ${PRIMARY} 9%, transparent)`)}
`;

const dotCss = `
	box-sizing: border-box;
	flex: none;
	width: 20px;
	height: 20px;
	border-radius: 50%;
`;

const Dot = styled(Row)`
	${dotCss}
	border: 2px solid color-mix(in srgb, ${TEXT} 45%, transparent);
`;

const SelectedDot = styled(Row)`
	${dotCss}
	border: 6px solid ${PRIMARY};
`;

const Badge = styled(Text)`
	position: absolute;
	top: -11px;
	right: 12px;
	margin: 0;
	padding: 3px 10px;
	border-radius: 999px;
	font-size: 12px;
	line-height: 16px;
	font-weight: 700;
	background: ${PRIMARY};
	color: ${ON_PRIMARY};
`;

const Main = styled(Column)`
	flex: 1;
	min-width: 0;
	align-items: flex-start;
	gap: 2px;
`;

const Prices = styled(Column)`
	flex: none;
	align-items: flex-end;
	gap: 2px;
`;

const Name = styled(Text)`
	margin: 0;
	font-size: 16px;
	line-height: 1.3;
	font-weight: 700;
	color: ${TEXT};
`;

const Heading = styled(Row)`
	flex-wrap: wrap;
	align-items: center;
	gap: 2px 8px;
`;

const Percent = styled(Text)`
	margin: 0;
	padding: 1px 7px;
	border: 1px solid ${PRIMARY};
	border-radius: 6px;
	font-size: 13px;
	line-height: 18px;
	font-weight: 700;
	white-space: nowrap;
	color: ${PRIMARY};
`;

const Detail = styled(Text)`
	margin: 0;
	font-size: 14px;
	line-height: 1.3;
	font-weight: 400;
	color: ${TEXT};
`;

const Savings = styled(Text)`
	margin: 0;
	font-size: 14px;
	line-height: 1.3;
	font-weight: 700;
	color: ${PRIMARY};
`;

const Total = styled(Text)`
	margin: 0;
	font-size: 18px;
	line-height: 1.3;
	font-weight: 700;
	color: ${TEXT};
`;

const FullTotal = styled(Text)`
	margin: 0;
	font-size: 14px;
	line-height: 1.3;
	font-weight: 400;
	text-decoration: line-through;
	color: ${TEXT};
`;

const AddButton = styled(Button)`
	box-sizing: border-box;
	width: 100%;
	height: auto;
	margin: 0;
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
	&:disabled { opacity: 0.6; cursor: default; }
`;

const Message = styled(Row)`
	flex-wrap: wrap;
	align-items: center;
	gap: 4px 12px;
`;

const CartLink = styled(Button)`
	width: auto;
	height: auto;
	margin: 0;
	padding: 4px 0;
	border: 0;
	background: transparent;
	font-family: inherit;
	text-transform: none;
	letter-spacing: normal;
	cursor: pointer;
	font-size: 14px;
	line-height: 1.3;
	font-weight: 700;
	text-decoration: underline;
	color: ${PRIMARY};
	&:focus-visible { outline: 3px solid ${PRIMARY}; outline-offset: 2px; }
`;

const nameOf = ({ quantity }: QuantityOption) =>
	quantity === 1 ? "1 unidad" : `Llevando ${quantity}`;

/** Everything a card says, for screen readers. */
const describe = (option: QuantityOption) =>
	[
		nameOf(option),
		option.percent > 0 && `${option.percent}% de descuento`,
		`total ${option.total}`,
		option.savings && `ahorrás ${option.savings}`,
		option.label,
	]
		.filter(Boolean)
		.join(", ");

const MESSAGES: Record<AddStatus, string | null> = {
	idle: null,
	adding: null,
	added: "¡Listo! Ya están en tu carrito.",
	failed: "No pudimos agregarlos. Probá de nuevo o con menos unidades.",
};

export function QuantityCard({
	options,
	selected,
	status,
	onSelect,
	onAdd,
	onViewCart,
}: {
	options: QuantityOption[];
	selected: number;
	status: AddStatus;
	onSelect: (quantity: number) => void;
	onAdd: () => void;
	onViewCart: () => void;
}) {
	const message = MESSAGES[status];
	return (
		<Card>
			<Title>Llevá más y pagá menos</Title>
			<Options>
				{options.map((option) => {
					const isSelected = option.quantity === selected;
					const Container = isSelected ? SelectedOption : Option;
					return (
						<Container
							key={`${option.quantity}`}
							ariaLabel={describe(option)}
							ariaCurrent={isSelected}
							onClick={() => onSelect(option.quantity)}
						>
							{option.label ? <Badge>{option.label}</Badge> : <></>}
							{isSelected ? <SelectedDot /> : <Dot />}
							<Main>
								<Heading>
									<Name>{nameOf(option)}</Name>
									{option.percent > 0 ? (
										<Percent>{`${option.percent}% OFF`}</Percent>
									) : (
										<></>
									)}
								</Heading>
								{option.unitPrice ? (
									<Detail>{`${option.unitPrice} c/u`}</Detail>
								) : (
									<></>
								)}
								{option.savings ? (
									<Savings>{`Ahorrás ${option.savings}`}</Savings>
								) : (
									<></>
								)}
							</Main>
							<Prices>
								<Total>{option.total}</Total>
								{option.fullTotal ? (
									<FullTotal>{option.fullTotal}</FullTotal>
								) : (
									<></>
								)}
							</Prices>
						</Container>
					);
				})}
			</Options>
			<AddButton disabled={status === "adding"} onClick={onAdd}>
				{status === "adding" ? "Agregando…" : `Agregar ${selected} al carrito`}
			</AddButton>
			{message ? (
				<Message>
					<Detail>{message}</Detail>
					{status === "added" ? (
						<CartLink onClick={onViewCart}>Ver carrito</CartLink>
					) : (
						<></>
					)}
				</Message>
			) : (
				<></>
			)}
		</Card>
	);
}
