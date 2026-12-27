import type { DisplaySettingsConfig } from "../types/displaySettingsConfig";
import { resolveDisplaySettingsConfig } from "../utils/display-settings-utils";

// 主题和壁纸等设置沿用 Firefly 配置。阅读设置由 ReadingSettings 独立管理。
export const displaySettingsConfig: DisplaySettingsConfig =
	resolveDisplaySettingsConfig({
		// ── 总开关 (Master switch) ────────────────────────────

		// 关闭时所有子项均关闭。PUBLIC_DISPLAY_SETTINGS 可覆盖总开关。
		// 开启后由布局和主题逻辑读取各子项，不会在导航栏添加面板。
		enable: false,

		// ── 外观 (Appearance) ──────────────────────────────────

		// 主题色选择器开关
		themeColorSwitchable: true,

		// 文章列表布局切换开关
		layoutSwitchable: true,

		// 卡片边框和阴影开关
		cardBorderSwitchable: true,

		// 卡片风格跟随主题色开关
		cardFollowThemeSwitchable: true,

		// ── 壁纸 (Wallpaper) ──────────────────────────────────

		// 壁纸模式切换开关
		wallpaperModeSwitchable: true,

		// 全屏壁纸布局切换开关（classic / hero）
		fullscreenLayoutSwitchable: true,

		// 水波纹动画开关
		wavesSwitchable: true,

		// 渐变过渡效果开关
		gradientSwitchable: true,

		// 横幅标题显示开关
		bannerTitleSwitchable: true,

		// 壁纸轮播开关
		bannerCarouselSwitchable: true,

		// 全屏壁纸/透明覆盖模式参数调节开关
		// 设为 false 关闭所有滑块，或用对象形式单独控制每个滑块
		overlaySwitchable: {
			opacity: true,
			blur: true,
			cardOpacity: true,
		},

		// ── 特效 (Effects) ────────────────────────────────────

		// 樱花特效开关
		sakuraSwitchable: true,
	});
