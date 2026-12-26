import {
	type NavBarConfig,
	type NavBarLink,
	type NavBarSearchConfig,
	NavBarSearchMethod,
} from "../types/navBarConfig";
export const navBarSearchConfig: NavBarSearchConfig = {
	method: NavBarSearchMethod.PageFind,
};
export const LinkPresets: Record<string, NavBarLink> = {};
export const navBarConfig: NavBarConfig = {
	links: [
		{ name: "首页", url: "/", icon: "material-symbols:home" },
		{ name: "课程", url: "/courses/", icon: "material-symbols:school" },
		{ name: "论文", url: "/papers/", icon: "material-symbols:description" },
		{ name: "研究", url: "/research/", icon: "material-symbols:science" },
		{
			name: "项目",
			url: "/projects/",
			icon: "material-symbols:rocket-launch",
		},
		{
			name: "归档",
			url: "/archive/",
			icon: "material-symbols:archive-outline-rounded",
		},
	],
};
