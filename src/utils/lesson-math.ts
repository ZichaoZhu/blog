export function softmax(scores: number[], temperature: number): number[] {
	const max = Math.max(...scores);
	const weights = scores.map((score) => Math.exp((score - max) / temperature));
	const sum = weights.reduce((a, b) => a + b);
	return weights.map((w) => w / sum);
}

export const teacher = [0.8, 0.19, 0.01] as const;
export function softened(temperature: number): number[] {
	return softmax(teacher.map(Math.log), temperature);
}

// q=(x,1); keys=(-2,0), (0,2), (2,0); scalar values=1,2,4.
export function attention(x: number): { weights: number[]; output: number } {
	const weights = softmax([-2 * x, 2, 2 * x], Math.SQRT2);
	return { weights, output: weights[0] + 2 * weights[1] + 4 * weights[2] };
}

export function descent(rate: number, steps: number): number[] {
	const x = [3];
	for (let i = 0; i < steps; i++) x.push(x[i] - rate * x[i]);
	return x;
}

// A 3×3 grid, blocked center, bottom-right terminal; only legal neighbors.
export const wall = 4;
export const goal = 8;
export function values(discount: number, iterations: number): number[] {
	let grid: number[] = Array(9).fill(0);
	for (let k = 0; k < iterations; k++) {
		grid = grid.map((_, i) => {
			if (i === wall || i === goal) return 0;
			const neighbors = [i - 3, i + 3];
			if (i % 3 !== 0) neighbors.push(i - 1);
			if (i % 3 !== 2) neighbors.push(i + 1);
			return Math.max(
				...neighbors
					.filter((j) => j >= 0 && j < grid.length && j !== wall)
					.map((j) => (j === goal ? 1 : discount * grid[j])),
			);
		});
	}
	return grid;
}

export const pixels = [
	0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0,
] as const;

export const filters = [
	{ label: "竖直边缘", weights: [-1, 0, 1, -1, 0, 1, -1, 0, 1] },
	{ label: "水平边缘", weights: [-1, -1, -1, 0, 0, 0, 1, 1, 1] },
] as const;

export function patch(position: number): number[] {
	const start = Math.floor(position / 3) * 5 + (position % 3);
	return [0, 1, 2, 5, 6, 7, 10, 11, 12].map((i) => start + i);
}

export function convolve(kernel: readonly number[]): number[] {
	return Array.from({ length: 9 }, (_, position) =>
		patch(position).reduce((s, p, i) => s + pixels[p] * kernel[i], 0),
	);
}
