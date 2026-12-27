<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { onMount } from "svelte";
import DropdownItem from "@/components/common/DropdownItem.svelte";
import Icon from "@/components/common/Icon.svelte";
import { DARK_MODE, LIGHT_MODE, SYSTEM_MODE } from "@/constants/constants";
import type { LIGHT_DARK_MODE } from "@/types/config.ts";
import { getStoredTheme, setTheme } from "@/utils/setting-utils";

let mode: LIGHT_DARK_MODE = $state(LIGHT_MODE);
let displayedMode: LIGHT_DARK_MODE = $state(LIGHT_MODE);

function updateSwitch() {
	mode = getStoredTheme();
	displayedMode = document.documentElement.classList.contains("dark")
		? DARK_MODE
		: LIGHT_MODE;
}

function switchScheme(newMode: LIGHT_DARK_MODE) {
	setTheme(newMode);
	updateSwitch();
}

onMount(() => {
	updateSwitch();
	window.addEventListener("theme-change", updateSwitch);
	window.addEventListener("firefly:page-view", updateSwitch);
	return () => {
		window.removeEventListener("theme-change", updateSwitch);
		window.removeEventListener("firefly:page-view", updateSwitch);
	};
});
</script>

<div class="z-50">
	<button aria-label="明暗模式" aria-haspopup="menu" aria-controls="theme-mode-panel" aria-expanded="false" class="relative nav-tool" id="scheme-switch">
        <div class="absolute inset-0 flex items-center justify-center" class:opacity-0={displayedMode !== LIGHT_MODE}>
            <Icon icon="material-symbols:wb-sunny-outline-rounded" class="text-[1.25rem]"></Icon>
        </div>
        <div class="absolute inset-0 flex items-center justify-center" class:opacity-0={displayedMode !== DARK_MODE}>
            <Icon icon="material-symbols:dark-mode-outline-rounded" class="text-[1.25rem]"></Icon>
        </div>
    </button>
    <div id="theme-mode-panel" class="float-panel float-panel-closed absolute transition-all top-21 right-4 p-2 z-50" role="menu" aria-labelledby="scheme-switch" data-floating-panel data-floating-panel-trigger="scheme-switch" inert aria-hidden="true">
        <DropdownItem
            role="menuitem"
            isActive={mode === LIGHT_MODE}
            isLast={false}
            onclick={() => switchScheme(LIGHT_MODE)}
        >
            <Icon icon="material-symbols:wb-sunny-outline-rounded" class="text-[1.25rem] mr-3"></Icon>
            {i18n(I18nKey.lightMode)}
        </DropdownItem>
        <DropdownItem
            role="menuitem"
            isActive={mode === DARK_MODE}
            isLast={false}
            onclick={() => switchScheme(DARK_MODE)}
        >
            <Icon icon="material-symbols:dark-mode-outline-rounded" class="text-[1.25rem] mr-3"></Icon>
            {i18n(I18nKey.darkMode)}
        </DropdownItem>
        <DropdownItem
            role="menuitem"
            isActive={mode === SYSTEM_MODE}
            isLast={true}
            onclick={() => switchScheme(SYSTEM_MODE)}
        >
            <Icon icon="material-symbols:brightness-auto-outline-rounded" class="text-[1.25rem] mr-3"></Icon>
            {i18n(I18nKey.systemMode)}
        </DropdownItem>
    </div>
</div>
