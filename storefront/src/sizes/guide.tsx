import { Accordion, Column, Table, Text } from "@tiendanube/nube-sdk-jsx";
import { styled, theme } from "@tiendanube/nube-sdk-ui";
import type {
	SizeGuideConfig,
	SizeTable,
} from "../../../shared/widget-config.ts";

const TEXT = `${theme.color.main.foreground}`;

const Section = styled(Column)`
	box-sizing: border-box;
	width: 100%;
	margin: 16px 0;
	color: ${TEXT};
	font-family: ${theme.typography.body.font};
`;

const Label = styled(Text)`
	margin: 0;
	font-size: 16px;
	line-height: 1.4;
	font-weight: 600;
	color: ${TEXT};
`;

const Tables = styled(Column)`
	width: 100%;
	min-width: 0;
	gap: 20px;
`;

const Block = styled(Column)`
	width: 100%;
	min-width: 0;
	gap: 8px;
`;

const Title = styled(Text)`
	margin: 0;
	font-size: 15px;
	line-height: 1.4;
	font-weight: 700;
	color: ${TEXT};
`;

// A wide table scrolls on its own instead of stretching the page.
const Scroll = styled(Column)`
	display: block;
	width: 100%;
	overflow-x: auto;
	&:focus-visible { outline: 2px solid ${TEXT}; outline-offset: 2px; }
`;

const Note = styled(Text)`
	margin: 0;
	font-size: 14px;
	line-height: 1.5;
	white-space: pre-line;
	overflow-wrap: anywhere;
	color: ${TEXT};
`;

const CELL = { whiteSpace: "nowrap" } as const;

function Measurements({ table }: { table: SizeTable; key?: string }) {
	const { title, columns, rows, note } = table;
	return (
		<Block>
			{title ? <Title>{title}</Title> : <></>}
			<Scroll
				// biome-ignore lint/a11y/useSemanticElements: NubeSDK has no <section>
				role="region"
				ariaLabel={title ? `Medidas de ${title}` : "Medidas"}
				tabIndex={0}
			>
				<Table.Root size="1" variant="surface">
					<Table.Header>
						<Table.Row>
							{columns.map((column, index) => {
								const key = `h${index}`;
								return (
									<Table.ColumnHeaderCell key={key} style={CELL}>
										{column}
									</Table.ColumnHeaderCell>
								);
							})}
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{rows.map((row, line) => {
							const rowKey = `r${line}`;
							return (
								<Table.Row key={rowKey}>
									{row.map((cell, index) => {
										const key = `c${index}`;
										return index === 0 ? (
											<Table.RowHeaderCell key={key} style={CELL}>
												{cell}
											</Table.RowHeaderCell>
										) : (
											<Table.Cell key={key} style={CELL}>
												{cell || "-"}
											</Table.Cell>
										);
									})}
								</Table.Row>
							);
						})}
					</Table.Body>
				</Table.Root>
			</Scroll>
			{note ? <Note>{note}</Note> : <></>}
		</Block>
	);
}

export function SizeGuide({ tables }: SizeGuideConfig) {
	return (
		<Section>
			<Accordion.Root>
				<Accordion.Item value="sizes">
					<Accordion.Header showIcon>
						<Label>Tabla de talles</Label>
					</Accordion.Header>
					<Accordion.Content>
						<Tables>
							{tables.map((table, index) => {
								const key = `t${index}`;
								return <Measurements key={key} table={table} />;
							})}
						</Tables>
					</Accordion.Content>
				</Accordion.Item>
			</Accordion.Root>
		</Section>
	);
}
