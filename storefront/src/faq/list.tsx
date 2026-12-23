import { Accordion, Column, Text } from "@tiendanube/nube-sdk-jsx";
import { styled, theme } from "@tiendanube/nube-sdk-ui";
import type { FaqConfig } from "../../../shared/widget-config.ts";

const TEXT = `${theme.color.main.foreground}`;

const Section = styled(Column)`
	box-sizing: border-box;
	width: 100%;
	margin: 24px 0;
	gap: 8px;
	color: ${TEXT};
	font-family: ${theme.typography.body.font};
`;

const Title = styled(Text)`
	margin: 0;
	font-size: 18px;
	line-height: 1.3;
	font-weight: 700;
	color: ${TEXT};
`;

const Question = styled(Text)`
	margin: 0;
	font-size: 16px;
	line-height: 1.4;
	font-weight: 600;
	text-align: left;
	color: ${TEXT};
`;

const Answer = styled(Text)`
	margin: 0;
	font-size: 15px;
	line-height: 1.5;
	white-space: pre-line;
	overflow-wrap: anywhere;
	color: ${TEXT};
`;

export function FaqList({ questions }: FaqConfig) {
	return (
		<Section>
			<Title heading={2}>Preguntas frecuentes</Title>
			<Accordion.Root>
				{questions.map(({ question, answer }, index) => {
					const id = `faq-${index}`;
					return (
						<Accordion.Item key={id} value={id}>
							<Accordion.Header showIcon>
								<Question>{question}</Question>
							</Accordion.Header>
							<Accordion.Content>
								<Answer>{answer}</Answer>
							</Accordion.Content>
						</Accordion.Item>
					);
				})}
			</Accordion.Root>
		</Section>
	);
}
