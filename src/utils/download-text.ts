export function downloadText(
	body: string,
	filename: string,
	type = "text/markdown;charset=utf-8",
): void {
	const link = document.createElement("a");
	link.href = URL.createObjectURL(new Blob([body], { type }));
	link.download = filename;
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
