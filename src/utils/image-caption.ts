/** Match only the complete default names exported by Typora and NotebookLM. */
export function isGeneratedImageCaption(alt: string): boolean {
	return /^(?:image[-_]\d{12,17}(?:\.png)?|NotebookLM Mind Map \(\d+\))$/i.test(
		alt.trim(),
	);
}
