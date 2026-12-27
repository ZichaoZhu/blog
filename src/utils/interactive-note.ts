import type { Lesson } from "../data/interactive-lessons";
import { hiragana, katakana, romaji } from "../data/kana";
import css from "../styles/interactive-note.css?inline";
import {
	attention,
	convolve,
	descent,
	filters,
	patch,
	pixels,
	softened,
	teacher,
	values,
} from "./lesson-math";
import { part } from "./reader-dom";

function percentage(value: number): string {
	return `${(value * 100).toFixed(2)}%`;
}

function sliders(root: ShadowRoot, kind: Lesson["kind"]) {
	const input = part(root, "input");
	const status = part(root, "[role=status]");
	const back = root.querySelector<HTMLButtonElement>("[data-back]");
	const next = root.querySelector<HTMLButtonElement>("[data-next]");
	const maxSteps = kind === "grid" ? 4 : 8;
	let step = 0;

	function draw() {
		const x = input.valueAsNumber;
		part(root, "[data-value]").textContent = x.toFixed(1);
		if (back && next) {
			back.disabled = step === 0;
			next.disabled = step === maxSteps;
			part(root, "[data-step]").textContent = `${step} / ${maxSteps}`;
		}
		if (kind === "grid") {
			const grid = values(x, step);
			for (const cell of root.querySelectorAll<HTMLElement>("[data-cell]")) {
				const value = grid[Number(cell.dataset.cell)];
				cell.textContent = value.toFixed(3);
				cell.parentElement?.style.setProperty("--intensity", `${value * 90}%`);
			}
			status.textContent = `第 ${step} 轮 · 起点价值 ${grid[0].toFixed(3)}。${step === maxSteps ? "最短路径走 4 步，价值为 γ³，已收敛。" : "每轮奖励向外传播一格。"}`;
		} else if (kind === "gradient") {
			// Keep the scale fixed between steps, even when the trajectory diverges.
			const trail = descent(x, maxSteps);
			const now = trail[step];
			const scale = Math.max(...trail.map(Math.abs));
			const points = trail
				.slice(0, step + 1)
				.map((v) => [170 + (156 * v) / scale, 138 - 126 * (v / scale) ** 2]);
			const marker = part(root, "circle");
			part(root, "polyline").setAttribute(
				"points",
				points.map((p) => p.join(",")).join(" "),
			);
			marker.setAttribute("cx", String(points[step][0]));
			marker.setAttribute("cy", String(points[step][1]));
			const behavior =
				x < 1
					? "逐步靠近最低点"
					: x === 1
						? "一步到达最低点"
						: x < 2
							? "振荡收敛"
							: x === 2
								? "来回振荡"
								: "发散";
			status.textContent = `第 ${step} 步 · x = ${now.toFixed(3)}，L = ${(now ** 2 / 2).toFixed(3)}。当前学习率会${behavior}。`;
		} else {
			const att = kind === "attention" ? attention(x) : null;
			const weights = att ? att.weights : softened(x);
			root.querySelectorAll(".bar").forEach((bar, i) => {
				part(bar, "i").style.width = percentage(weights[i]);
				part(bar, "b").textContent = percentage(weights[i]);
			});
			if (att) {
				status.textContent = `加权输出 = ${att.output.toFixed(3)}。权重越大，对应值变化对输出的影响越大。`;
			} else {
				const gap = (weights[0] - weights[1]) * 100;
				const change = Math.abs(gap - (teacher[0] - teacher[1]) * 100);
				status.textContent =
					x === 1
						? "猫和狗的概率相差 61 个百分点。试着升温，看看谁分到了更多概率。"
						: `猫和狗的概率相差 ${gap.toFixed(2)} 个百分点，比 T = 1 时${x < 1 ? "扩大" : "缩小"}了 ${change.toFixed(2)} 个百分点。`;
			}
		}
	}
	if (back && next) {
		back.onclick = () => {
			step--;
			draw();
		};
		next.onclick = () => {
			step++;
			draw();
		};
	}
	input.oninput = draw;
	part(root, "[data-reset]").onclick = () => {
		step = 0;
		input.value = input.defaultValue;
		draw();
	};
	draw();
}

function convolution(root: ShadowRoot) {
	const buttons = root.querySelectorAll<HTMLButtonElement>("[data-filter]");
	const cells = root.querySelectorAll<HTMLButtonElement>(".result button");
	let filter = 0;
	let position = 4;
	function draw() {
		const kernel = filters[filter].weights;
		const indices = patch(position);
		const output = convolve(kernel);
		buttons.forEach((button, i) => {
			button.setAttribute("aria-pressed", String(filter === i));
		});
		root.querySelectorAll(".pixels span").forEach((el, i) => {
			el.classList.toggle("selected", indices.includes(i));
		});
		root.querySelectorAll(".kernel span").forEach((el, i) => {
			el.textContent = String(kernel[i]);
		});
		cells.forEach((button, i) => {
			button.textContent = String(output[i]);
			button.setAttribute(
				"aria-label",
				`第 ${Math.floor(i / 3) + 1} 行第 ${(i % 3) + 1} 列，输出 ${output[i]}`,
			);
			button.setAttribute("aria-pressed", String(position === i));
		});
		const terms = indices
			.map((p, i) => pixels[p] * kernel[i])
			.join(" + ")
			.replaceAll("+ -", "− ");
		part(root, "[role=status]").textContent =
			`窗口点积 · ${terms} = ${output[position]}`;
	}
	buttons.forEach((button, i) => {
		button.onclick = () => {
			filter = i;
			draw();
		};
	});
	cells.forEach((button, i) => {
		button.onclick = () => {
			position = i;
			draw();
		};
	});
	part(root, "[data-reset]").onclick = () => {
		filter = 0;
		position = 4;
		draw();
	};
	draw();
}

function shuffled<T>(input: T[]): T[] {
	const items = input.slice();
	for (let i = items.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[items[i], items[j]] = [items[j], items[i]];
	}
	return items;
}

function quiz(root: ShadowRoot) {
	const status = part(root, "[role=status]");
	const sets = root.querySelectorAll<HTMLButtonElement>("[data-alphabet]");
	const choices = root.querySelectorAll<HTMLButtonElement>(".choices button");
	const next = part<HTMLButtonElement>(root, "[data-next]");
	let order: number[];
	let step: number;
	let score: number;
	let script = 0;
	function question() {
		const i = order[step];
		sets.forEach((button, index) => {
			button.setAttribute("aria-pressed", String(index === script));
		});
		const kana = [hiragana, katakana][script][i];
		part(root, ".kana").textContent = kana;
		if (next.disabled) status.textContent = `${kana} 的罗马音是什么？`;
	}
	sets.forEach((button, index) => {
		button.onclick = () => {
			script = index;
			question();
		};
	});
	function show() {
		const index = order[step];
		const answer = romaji[index];
		const options = shuffled([
			answer,
			...shuffled(romaji.filter((v) => v !== answer)).slice(0, 3),
		]);
		let missed = false;
		next.disabled = true;
		next.textContent = step === order.length - 1 ? "再练一轮" : "下一题";
		part(root, "[data-score]").textContent =
			`第 ${step + 1} / ${order.length} 题`;
		question();
		choices.forEach((button, i) => {
			button.textContent = options[i];
			button.disabled = false;
			button.className = "";
			button.onclick = () => {
				if (options[i] !== answer) {
					missed = true;
					button.className = "miss";
					status.textContent = `再试一次。${options[i]} 对应 ${[hiragana, katakana][script][romaji.indexOf(options[i])]}。`;
					return;
				}
				if (!missed) score++;
				button.className = "hit";
				next.disabled = false;
				next.focus({ preventScroll: true });
				for (const choice of choices) choice.disabled = true;
				status.textContent = `答对了！${hiragana[index]} / ${katakana[index]} · ${answer}。本轮首次答对 ${score} / ${step + 1} 题。`;
			};
		});
	}
	function restart() {
		order = shuffled(romaji.map((_, i) => i));
		step = 0;
		score = 0;
		show();
	}
	next.onclick = () => {
		if (++step === order.length) restart();
		else show();
		choices[0].focus({ preventScroll: true });
	};
	part(root, "[data-reset]").onclick = restart;
	restart();
}

class NoteExperiment extends HTMLElement {
	connectedCallback() {
		const article = this.closest("article");
		if (!article || article.querySelector("[data-lesson]")) return;
		const heading = part(
			article,
			`.note-body #${CSS.escape(String(this.dataset.anchor))}`,
		);
		const host = document.createElement("div");
		// Reader marks and text search use the exact text nodes of .note-body.
		// Keep all changing labels out of that tree, including on Swup visits.
		const root = host.attachShadow({ mode: "open" });
		const style = document.createElement("style");
		style.textContent = css;
		root.append(style, part(this, "template").content.cloneNode(true));
		const kind = this.dataset.kind as Lesson["kind"];
		host.dataset.lesson = kind;
		if (kind === "kana") quiz(root);
		else if (kind === "convolution") convolution(root);
		else sliders(root, kind);
		heading.after(host);
		part(article, "[data-lesson-jump]").hidden = false;
	}
}
if (!customElements.get("note-experiment"))
	customElements.define("note-experiment", NoteExperiment);
