export function today(date: Date = new Date()): string {
	return [
		date.getFullYear(),
		String(date.getMonth() + 1).padStart(2, "0"),
		String(date.getDate()).padStart(2, "0"),
	].join("-");
}
// Calendar dates in front matter have no time zone. Shift whole days, even across DST.
export function shiftDay(day: string, days: number): string {
	const dt = new Date(`${day}T00:00:00Z`);
	dt.setUTCDate(dt.getUTCDate() + days);
	return dt.toISOString().slice(0, 10);
}
