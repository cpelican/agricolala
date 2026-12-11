import { format } from "date-fns";

// Values of <input type="date"> and <input type="datetime-local">, in the browser's time zone.
export const toDayInput = (date: Date) => format(date, "yyyy-MM-dd");
export const toDateTimeInput = (date: Date) =>
	format(date, "yyyy-MM-dd'T'HH:mm");

/** The moment to save for a day picked without a time: now for today, otherwise noon. */
export function dayToInstant(day: string, now = new Date()) {
	return day === toDayInput(now) ? now : new Date(`${day}T12:00`);
}
