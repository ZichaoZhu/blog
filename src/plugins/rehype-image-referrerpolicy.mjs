import { visit } from "unist-util-visit";
import { shouldAddNoReferrer } from "../utils/image-utils.ts";

/**
 * 为文章内容中的图片添加 referrerpolicy="no-referrer"
 * 仅处理 src 主机名匹配 noReferrerDomains（支持 * 通配符）的图片。
 *
 * 站内通过 ImageWrapper.astro 渲染的图片已在构建期加了 referrerpolicy，
 * 但 Markdown 正文里的裸 <img> 不经过 ImageWrapper，故在此构建期补上，
 * 取代 Layout.astro 客户端脚本对全文档图片的首次遍历。
 *
 * @param {Object} options
 * @param {string[]} [options.domains] - 需要加 no-referrer 的域名模式列表
 * @returns {Function} rehype transformer
 */
export default function rehypeImageReferrerPolicy({ domains = [] } = {}) {
	return (tree) => {
		visit(tree, "element", (node) => {
			if (node.tagName !== "img") return;
			const props = node.properties;
			if ("referrerPolicy" in props || "referrerpolicy" in props) return;
			if (shouldAddNoReferrer(props.src, domains))
				props.referrerPolicy = "no-referrer";
		});
	};
}
