/** The toolbar template and script ship as a pair. Fail clearly if their selectors drift. */
export function part<K extends keyof HTMLElementTagNameMap>(
	root: ParentNode,
	selector: K,
): HTMLElementTagNameMap[K];
export function part<T extends HTMLElement = HTMLElement>(
	root: ParentNode,
	selector: string,
): T;
export function part(root: ParentNode, selector: string) {
	const element = root.querySelector<HTMLElement>(selector);
	if (!element) throw new Error(`Missing reader control ${selector}`);
	return element;
}
