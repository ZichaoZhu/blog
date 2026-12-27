// A denied or unavailable clipboard leaves each control to offer its own manual copy UI.
export async function tryCopyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return false;
	}
}
