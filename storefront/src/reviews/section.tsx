import {
	Button,
	Column,
	Field,
	Row,
	Text,
	Textarea,
} from "@tiendanube/nube-sdk-jsx";
import { styled, theme } from "@tiendanube/nube-sdk-ui";
import type {
	ProductReview,
	ProductReviews,
} from "../../../shared/widget-config.ts";
import { ON_PRIMARY, PRIMARY, TEXT, pageBackground } from "../colors.ts";

const LINE = `color-mix(in srgb, ${TEXT} 18%, transparent)`;
// Readable over light and dark themes.
const STAR = "#c77700";

export const MAX_COMMENT = 1000;

export type Draft = {
	rating: number;
	author: string;
	email: string;
	comment: string;
};

export type FormStatus = "closed" | "open" | "sending" | "sent";

const Summary = styled(Row)`
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
	margin: 6px 0;
	color: ${TEXT};
	font-family: ${theme.typography.body.font};
`;

const Section = styled(Column)`
	box-sizing: border-box;
	width: 100%;
	max-width: 760px;
	margin: 32px auto;
	padding: 0 16px;
	gap: 16px;
	color: ${TEXT};
	font-family: ${theme.typography.body.font};
`;

const Title = styled(Text)`
	margin: 0;
	font-size: 22px;
	line-height: 1.3;
	font-weight: 700;
	color: ${TEXT};
`;

const Body = styled(Text)`
	margin: 0;
	font-size: 16px;
	line-height: 1.5;
	white-space: pre-line;
	overflow-wrap: anywhere;
	color: ${TEXT};
`;

const Small = styled(Text)`
	margin: 0;
	font-size: 14px;
	line-height: 1.4;
	overflow-wrap: anywhere;
	color: ${TEXT};
`;

const Strong = styled(Small)`
	font-weight: 700;
`;

const StarText = styled(Text)`
	margin: 0;
	font-size: 18px;
	line-height: 1;
	letter-spacing: 2px;
	color: ${STAR};
`;

const List = styled(Column)`
	width: 100%;
	gap: 16px;
`;

const Item = styled(Column)`
	width: 100%;
	min-width: 0;
	gap: 6px;
	padding: 16px 0 0;
	border-top: 1px solid ${LINE};
`;

const Meta = styled(Row)`
	flex-wrap: wrap;
	align-items: center;
	gap: 4px 10px;
`;

// NubeSDK draws the label of a `Field` after the input, for themes that float
// it inside. Patagonia does not float it, so it ended up below. This also undoes the
// floating, so that every theme looks the same.
// Below 16px, iPhones zoom in when a field is tapped. The theme's own colors
// for fields would not be visible where the section has another background.
const fieldStyles = `
	& .has-float-label { display: flex; flex-direction: column; }
	& .has-float-label label {
		order: -1;
		position: static !important;
		transform: none !important;
		margin: 0 0 6px !important;
		padding: 0 !important;
		font-size: 14px !important;
		opacity: 1 !important;
	}
	& .nube-textarea label { display: block; margin: 0 0 6px !important; }
	& textarea { font-size: 16px !important; }
	& input, & textarea {
		color: inherit !important;
		border-color: color-mix(in srgb, ${TEXT} 55%, transparent) !important;
	}
`;

const Form = styled(Column)`
	box-sizing: border-box;
	width: 100%;
	gap: 14px;
	padding: 20px;
	border: 1px solid ${LINE};
	border-radius: 12px;
	${fieldStyles}
`;

const RatingButton = styled(Button)`
	display: flex;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;
	min-width: 0;
	margin: 0;
	padding: 0;
	border: 0;
	border-radius: 8px;
	font-size: 32px;
	line-height: 1;
	background: transparent;
	color: ${STAR};
	cursor: pointer;
	&:focus-visible { outline: 3px solid ${PRIMARY}; outline-offset: -3px; }
`;

const MainButton = styled(Button)`
	box-sizing: border-box;
	width: auto;
	height: auto;
	align-self: flex-start;
	margin: 0;
	padding: 13px 22px;
	border: 0;
	border-radius: 12px;
	font-family: inherit;
	font-size: 16px;
	line-height: 1.3;
	font-weight: 700;
	background: ${PRIMARY};
	color: ${ON_PRIMARY};
	cursor: pointer;
	&:disabled { opacity: 0.6; cursor: default; }
	&:focus-visible { outline: 3px solid ${PRIMARY}; outline-offset: 2px; }
`;

const Problem = styled(Row)`
	padding: 12px 14px;
	border: 1px solid #b42318;
	border-radius: 8px;
	${pageBackground}
`;

const INPUT = {
	container: { width: "100%" },
	input: { width: "100%", boxSizing: "border-box", fontSize: "16px" },
} as const;

/** Such as "4,8", or "5" without decimals. */
const decimal = (value: number) =>
	String(Math.round(value * 10) / 10).replace(".", ",");

const countLabel = (count: number) =>
	count === 1 ? "1 reseña" : `${count} reseñas`;

/** Such as "22/12/2026", in Argentine time (UTC-3 all year round). */
const dateLabel = (createdAt: string) =>
	new Date(Date.parse(createdAt) - 3 * 3_600_000)
		.toISOString()
		.slice(0, 10)
		.split("-")
		.reverse()
		.join("/");

function Stars({ rating }: { rating: number }) {
	const full = Math.round(rating);
	return (
		<Row role="img" ariaLabel={`${decimal(rating)} de 5 estrellas`}>
			<StarText>{"★".repeat(full) + "☆".repeat(5 - full)}</StarText>
		</Row>
	);
}

export function RatingSummary({ average, count }: ProductReviews) {
	return (
		<Summary>
			<Stars rating={average} />
			<Small>{`${decimal(average)} (${countLabel(count)})`}</Small>
		</Summary>
	);
}

function Review({ review }: { review: ProductReview; key?: string }) {
	return (
		<Item>
			<Meta>
				<Stars rating={review.rating} />
				<Strong>{review.author}</Strong>
				<Small>{dateLabel(review.createdAt)}</Small>
			</Meta>
			<Body>{review.comment}</Body>
		</Item>
	);
}

function ReviewForm({
	draft,
	sending,
	error,
	onEdit,
	onRate,
	onSend,
}: {
	draft: Draft;
	sending: boolean;
	error: string | null;
	onEdit: (field: "author" | "email" | "comment", value: string) => void;
	onRate: (rating: number) => void;
	onSend: () => void;
}) {
	const edit =
		(field: "author" | "email" | "comment") =>
		({ value }: { value?: string }) => {
			if (value !== undefined) onEdit(field, value);
		};
	return (
		<Form>
			<Strong>
				{draft.rating === 0
					? "¿Cuántas estrellas le ponés?"
					: `Tu puntaje: ${draft.rating} de 5`}
			</Strong>
			{/* biome-ignore lint/a11y/useSemanticElements: NubeSDK has no <fieldset> */}
			<Row role="group" ariaLabel="Puntaje">
				{[1, 2, 3, 4, 5].map((rating) => (
					<RatingButton
						key={`star${rating}`}
						ariaLabel={rating === 1 ? "1 estrella" : `${rating} estrellas`}
						ariaCurrent={rating === draft.rating ? true : undefined}
						onClick={() => onRate(rating)}
					>
						{rating <= draft.rating ? "★" : "☆"}
					</RatingButton>
				))}
			</Row>
			<Field
				name="author"
				label="Tu nombre (se publica)"
				value={draft.author}
				style={INPUT}
				onChange={edit("author")}
				onBlur={edit("author")}
			/>
			<Field
				name="email"
				type="email"
				label="Tu email (no se publica)"
				value={draft.email}
				style={INPUT}
				onChange={edit("email")}
				onBlur={edit("email")}
			/>
			<Textarea
				name="comment"
				label="Tu reseña"
				row={4}
				maxLength={MAX_COMMENT}
				value={draft.comment}
				style={INPUT}
				onChange={edit("comment")}
				onBlur={edit("comment")}
			/>
			<Small>
				La tienda revisa cada reseña antes de publicarla. No guardamos tu email:
				lo convertimos en una clave que evita reseñas repetidas y permite borrar
				la tuya si lo pedís.
			</Small>
			{error ? (
				<Problem role="alert">
					<Small>{error}</Small>
				</Problem>
			) : (
				<></>
			)}
			<MainButton disabled={sending} onClick={onSend}>
				{sending ? "Enviando..." : "Enviar reseña"}
			</MainButton>
		</Form>
	);
}

export function ReviewsSection({
	data,
	acceptNew,
	status,
	draft,
	error,
	onOpen,
	onEdit,
	onRate,
	onSend,
}: {
	data: ProductReviews;
	acceptNew: boolean;
	status: FormStatus;
	draft: Draft;
	error: string | null;
	onOpen: () => void;
	onEdit: (field: "author" | "email" | "comment", value: string) => void;
	onRate: (rating: number) => void;
	onSend: () => void;
}) {
	return (
		<Section>
			<Title heading={2}>Reseñas de clientes</Title>
			{data.count > 0 ? (
				<RatingSummary {...data} />
			) : (
				<Body>Este producto todavía no tiene reseñas.</Body>
			)}
			{acceptNew && status === "closed" ? (
				<MainButton onClick={onOpen}>Escribir una reseña</MainButton>
			) : (
				<></>
			)}
			{acceptNew && (status === "open" || status === "sending") ? (
				<ReviewForm
					draft={draft}
					sending={status === "sending"}
					error={error}
					onEdit={onEdit}
					onRate={onRate}
					onSend={onSend}
				/>
			) : (
				<></>
			)}
			{status === "sent" ? (
				// biome-ignore lint/a11y/useSemanticElements: NubeSDK has no <output>
				<Form role="status">
					<Body>
						Gracias. La tienda va a revisar tu reseña antes de publicarla. Si ya
						habías dejado una para este producto, queda la primera.
					</Body>
				</Form>
			) : (
				<></>
			)}
			<List>
				{data.reviews.map((review, index) => {
					const key = `review${index}`;
					return <Review key={key} review={review} />;
				})}
			</List>
			{data.count > data.reviews.length ? (
				<Small>{`Se muestran las ${data.reviews.length} más nuevas.`}</Small>
			) : (
				<></>
			)}
		</Section>
	);
}
