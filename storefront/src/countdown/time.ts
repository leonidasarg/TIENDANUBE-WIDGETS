export type TimeLeft = {
	days: number;
	hours: number;
	minutes: number;
	seconds: number;
};

/** Rounds up, so that the clock reaches zero exactly at the end. */
export function timeLeft(milliseconds: number): TimeLeft {
	const total = Math.max(0, Math.ceil(milliseconds / 1000));
	return {
		days: Math.floor(total / 86_400),
		hours: Math.floor(total / 3600) % 24,
		minutes: Math.floor(total / 60) % 60,
		seconds: total % 60,
	};
}

/** Such as "Termina el 10/01 a las 23:59", in Argentine time. */
export function endLabel(endsAt: number): string {
	// Argentina is at UTC-3 all year round.
	const [date, time] = new Date(endsAt - 3 * 3_600_000)
		.toISOString()
		.split("T");
	const [, month, day] = date.split("-");
	return `Termina el ${day}/${month} a las ${time.slice(0, 5)}`;
}
