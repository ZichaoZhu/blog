import type Swup from "@swup/astro/client/Swup";
import { url } from "@/utils/url-utils";
/**
 * 导航工具函数
 * 提供统一的页面导航功能，支持 Swup 无刷新跳转
 */

/**
 * 导航到指定页面
 * @param url 目标页面URL
 * @param options 导航选项
 */
export function navigateToPage(
	url: string,
	options?: {
		replace?: boolean;
		force?: boolean;
	},
): void {
	// 检查 URL 是否有效
	if (!url || typeof url !== "string") {
		console.warn("navigateToPage: Invalid URL provided");
		return;
	}

	// 如果是外部链接，直接跳转
	if (
		url.startsWith("http://") ||
		url.startsWith("https://") ||
		url.startsWith("//")
	) {
		window.open(url, "_blank");
		return;
	}

	// 如果是锚点链接，滚动到对应位置
	if (url.startsWith("#")) {
		const element = document.getElementById(url.slice(1));
		if (element) {
			element.scrollIntoView({ behavior: "smooth" });
		}
		return;
	}

	// 检查 Swup 是否可用
	if (typeof window !== "undefined" && window.swup) {
		try {
			// 使用 Swup 进行无刷新跳转
			if (options?.replace) {
				window.swup.navigate(url, { history: false });
			} else {
				window.swup.navigate(url);
			}
		} catch (error) {
			console.error("Swup navigation failed:", error);
			// 降级到普通跳转
			fallbackNavigation(url, options);
		}
	} else {
		// Swup 不可用时的降级处理
		fallbackNavigation(url, options);
	}
}

/**
 * 降级导航函数
 * 当 Swup 不可用时使用普通的页面跳转
 */
function fallbackNavigation(
	url: string,
	options?: {
		replace?: boolean;
		force?: boolean;
	},
): void {
	if (options?.replace) {
		window.location.replace(url);
	} else {
		window.location.href = url;
	}
}

/**
 * 检查 Swup 是否已准备就绪
 */
export function isSwupReady(): boolean {
	return typeof window !== "undefined" && !!window.swup;
}

/**
 * 等待 Swup 准备就绪
 * @param timeout 超时时间（毫秒）
 */
export function waitForSwup(timeout = 5000): Promise<boolean> {
	return new Promise((resolve) => {
		if (isSwupReady()) {
			resolve(true);
			return;
		}

		let timeoutId: NodeJS.Timeout;

		const checkSwup = () => {
			if (isSwupReady()) {
				clearTimeout(timeoutId);
				document.removeEventListener("swup:enable", checkSwup);
				resolve(true);
			}
		};

		// 监听 Swup 启用事件
		document.addEventListener("swup:enable", checkSwup);

		// 设置超时
		timeoutId = setTimeout(() => {
			document.removeEventListener("swup:enable", checkSwup);
			resolve(false);
		}, timeout);
	});
}

// 只预取站内公开目录及笔记，排除搜索条件、锚点、附件和 Swup 忽略的链接。
function eligible(link: HTMLAnchorElement, swup: Swup): boolean {
	const { connection } = navigator as Navigator & {
		connection?: { saveData?: boolean; effectiveType?: string };
	};
	return (
		!document.hidden &&
		!connection?.saveData &&
		(!connection?.effectiveType || connection.effectiveType === "4g") &&
		!link.search &&
		!link.hash &&
		link.pathname !== location.pathname &&
		/^\/(courses|papers|research|projects|topics|notes|archive)\//.test(
			link.pathname,
		) &&
		link.pathname.endsWith("/") &&
		!swup.shouldIgnoreVisit(link.href, { el: link }) &&
		!swup.cache.has(link.pathname)
	);
}

async function preloadPage(swup: Swup, url: string, signal: AbortSignal) {
	try {
		const response = await fetch(url, {
			headers: swup.options.requestHeaders,
			priority: "low",
			redirect: "error",
			signal,
		});
		if (
			response.ok &&
			response.headers.get("content-type")?.startsWith("text/html")
		)
			return await response.text();
	} catch {
		// 取消或网络中断时不写缓存，点击仍由 Swup 正常加载。
	}
}

/** 只保留一次有效意图。点击时共享未完成的请求，不把掠过的文章留在缓存。 */
export function setupLinkPreload(swup: Swup): void {
	let timer: number | undefined;
	let scheduled: HTMLAnchorElement | undefined;
	let pending:
		| {
				url: string;
				request: ReturnType<typeof preloadPage>;
				controller: AbortController;
		  }
		| undefined;
	function schedule(event: Event) {
		const link = event.target;
		if (!(link instanceof HTMLAnchorElement) || !link.hasAttribute("href"))
			return;
		// 键盘聚焦会滚动页面，经过静止鼠标的其他链接不能取消这次预取。
		if (event instanceof PointerEvent) {
			if (event.pointerType !== "mouse" || scheduled?.matches(":focus-visible"))
				return;
		} else if (!link.matches(":focus-visible")) return;
		clearTimeout(timer);
		scheduled = link;
		timer = window.setTimeout(() => {
			scheduled = undefined;
			if (!link.isConnected || !eligible(link, swup)) return;
			const url = link.pathname;
			if (pending?.url === url) return;
			pending?.controller.abort();
			const controller = new AbortController();
			const timeout = window.setTimeout(() => controller.abort(), 4000);
			const request = preloadPage(swup, url, controller.signal).finally(() =>
				clearTimeout(timeout),
			);
			pending = { url, request, controller };
		}, 150);
	}
	function cancel(event: Event) {
		if (event.target !== scheduled) return;
		if (event.type === "pointerleave" && scheduled?.matches(":focus-visible"))
			return;
		clearTimeout(timer);
		scheduled = undefined;
	}
	document.addEventListener("pointerenter", schedule, true);
	document.addEventListener("pointerleave", cancel, true);
	document.addEventListener("focusin", schedule);
	document.addEventListener("focusout", cancel);
	swup.hooks.before("page:load", async ({ to, cache }) => {
		clearTimeout(timer);
		scheduled = undefined;
		const target = pending;
		pending = undefined;
		if (!target) return;
		if (!cache.read || to.url !== target.url) return target.controller.abort();
		const html = await target.request;
		if (html) swup.cache.set(to.url, { url: to.url, html });
	});
}

/**
 * 获取当前页面路径
 */
export function getCurrentPath(): string {
	return typeof window !== "undefined" ? window.location.pathname : "";
}

/**
 * 检查是否为首页
 */
export function isHomePage(): boolean {
	const path = getCurrentPath();
	return path === url("/") || path === url("");
}

/**
 * 检查是否为文章页面
 */
export function isPostPage(): boolean {
	const path = getCurrentPath();
	return path.startsWith(url("/notes/"));
}

/**
 * 检查两个路径是否相等
 */
export function pathsEqual(path1: string, path2: string): boolean {
	// 标准化路径（移除末尾斜杠）
	const normalize = (path: string) => {
		return path.endsWith("/") && path.length > 1 ? path.slice(0, -1) : path;
	};

	return normalize(path1) === normalize(path2);
}
