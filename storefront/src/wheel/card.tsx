import {
	Card,
	CloseButton,
	CloseIcon,
	CouponCode,
	End,
	MainButton,
	Message,
	Title,
} from "../popup/card.tsx";
import type { Slice } from "./slices.ts";
import { Wheel } from "./wheel.tsx";

export function WheelCard({
	title,
	message,
	slices,
	winner,
	spinDays,
	onSpin,
	onClose,
}: {
	title: string;
	message: string;
	slices: Slice[];
	/** `null` until the shopper spins. */
	winner: number | null;
	spinDays: number;
	onSpin: () => void;
	onClose: () => void;
}) {
	const spinning = winner !== null;
	return (
		<Card>
			<CloseButton ariaLabel="Cerrar" onClick={onClose}>
				<CloseIcon />
			</CloseButton>
			<Title heading={2}>{title}</Title>
			{message ? <Message>{message}</Message> : <></>}
			<Wheel slices={slices} winner={winner} />
			<MainButton disabled={spinning} onClick={onSpin}>
				{spinning ? "Girando…" : "Girar la ruleta"}
			</MainButton>
			<End>
				{`Todas las porciones tienen la misma chance. Un giro cada ${spinDays} días.`}
			</End>
		</Card>
	);
}

export function ResultCard({
	prize,
	end,
	onClose,
}: {
	prize: Slice;
	end: string | null;
	onClose: () => void;
}) {
	return (
		<Card role="alert">
			<CloseButton ariaLabel="Cerrar" onClick={onClose}>
				<CloseIcon />
			</CloseButton>
			<Title heading={2}>
				{prize ? `¡Te tocó ${prize.label}!` : "Esta vez no hubo premio"}
			</Title>
			{prize ? (
				<>
					{prize.condition ? <Message>{prize.condition}</Message> : <></>}
					<CouponCode>{prize.coupon}</CouponCode>
					{end ? <End>{end}</End> : <></>}
					<End>
						Copiá el cupón ahora y usalo al pagar: esta ventana no se vuelve a
						abrir.
					</End>
				</>
			) : (
				<Message>Gracias por jugar.</Message>
			)}
			<MainButton onClick={onClose}>Seguir comprando</MainButton>
		</Card>
	);
}
