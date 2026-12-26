/** One measurement per column at the same ordered steps. */
export interface LabData {
	axis: string;
	steps: number[];
	series: { label: string; values: number[] }[];
}
const kdFields = [
	"seed",
	"CE_correct",
	"uniform_tail_correct",
	"shuffled_tail_correct",
	"KD_correct",
];
const kdLabels = ["仅硬标签", "均分其余项", "打乱其余项", "完整蒸馏"];
const kdTotals = [
	"mean_accuracy_pct",
	"sample_sd_pp",
	"KD_minus_mode_pp",
	"KD_wins",
	"KD_ties",
];
export const kdTestSize = 360;

// Numeric CSV from training logs. Quoted headers may include commas and escaped quotes.
function fields(line: string, n: number): string[] {
	const pattern = /(?:"((?:[^"]|"")*)"|([^",]*))(?:,|$)/y;
	const result: string[] = [];
	if (line.endsWith(",")) throw Error(`第 ${n} 行有缺失值。`);
	while (pattern.lastIndex < line.length) {
		const token = pattern.exec(line);
		if (!token) throw Error(`第 ${n} 行引号不匹配。`);
		result.push((token[1] ?? token[2]).replaceAll('""', '"').trim());
		if (result.length > 9) throw Error("最多支持 8 列指标。");
	}
	return result;
}
export function parseLabCsv(input: string): LabData {
	const lines = input.trim().split(/\r?\n/);
	if (lines.length < 3) throw Error("需要表头和至少两行数据。");
	const names = fields(lines[0], 1);
	if (
		names.length < 2 ||
		names.some((n) => !n) ||
		new Set(names).size !== names.length
	)
		throw Error("第一列为横轴，后面请放 1 至 8 列指标。列名不能为空或重复。");
	const kd =
		names.length === kdFields.length &&
		names.every((s, i) => s === kdFields[i]);
	const steps: number[] = [];
	const series = names
		.slice(1)
		.map((label) => ({ label, values: [] as number[] }));
	let summary = 0;
	for (let i = 1; i < lines.length; i++) {
		const row = fields(lines[i], i + 1);
		if (row.length !== names.length)
			throw Error(`第 ${i + 1} 行的列数与表头不符。`);
		// The published KD data includes derived rows. Never plot them as extra runs.
		const isSummary = kd && row[0] === kdTotals[summary];
		const values = row.slice(isSummary ? 1 : 0).map((token, j) => {
			const value = Number(token);
			if (
				!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(token) ||
				!Number.isFinite(value)
			)
				throw Error(
					`第 ${i + 1} 行的「${names[j + (isSummary ? 1 : 0)]}」需要填写有限数字。`,
				);
			return value;
		});
		if (isSummary) {
			summary++;
			continue;
		}
		if (summary) throw Error("汇总行应放在所有实验数据之后。");
		if (steps.length && values[0] <= steps[steps.length - 1])
			throw Error(`第 ${i + 1} 行的横轴值需要严格递增。`);
		if (steps.length >= 20000)
			throw Error("最多支持 20,000 行，请先缩减日志。");
		steps.push(values[0]);
		series.forEach((s, j) => {
			s.values.push(values[j + 1]);
		});
	}
	if (steps.length < 2) throw Error("至少需要两次测量。");
	const high = Math.max(...series.map((s) => Math.max(...s.values)));
	const low = Math.min(...series.map((s) => Math.min(...s.values)));
	if (
		!Number.isFinite(high - low) ||
		!Number.isFinite(steps[steps.length - 1] - steps[0])
	)
		throw Error("数值跨度过大，请先缩放到相同量级。");
	return { axis: names[0], steps, series };
}

export function distillationExperiment(csv: string): LabData {
	const { axis, steps, series } = parseLabCsv(csv);
	if (
		axis !== kdFields[0] ||
		series.length !== kdLabels.length ||
		series.some((s, i) => s.label !== kdFields[i + 1]) ||
		steps.some((seed) => !Number.isInteger(seed) || seed < 0) ||
		series.some((s) =>
			s.values.some((v) => !Number.isInteger(v) || v < 0 || v > kdTestSize),
		)
	)
		throw Error("蒸馏实验的数据列、种子或答对张数与当前实验设计不符。");
	return {
		axis: "种子",
		steps,
		series: series.map((s, i) => ({
			label: kdLabels[i],
			values: s.values.map((n) => (100 * n) / kdTestSize),
		})),
	};
}

export function compareExperiments(
	data: LabData,
	baseline: number,
): { mean: number; delta: number; wins: number; ties: number; sd: number }[] {
	const reference = data.series[baseline].values;
	return data.series.map(({ values }) => {
		const mean = values.reduce(
			(total, value) => total + value / values.length,
			0,
		);
		const diff = values.map((v, i) => v - reference[i]);
		return {
			mean,
			delta: diff.reduce((a, b) => a + b / diff.length, 0),
			wins: diff.filter((v) => v > 0).length,
			ties: diff.filter((v) => v === 0).length,
			sd: Math.sqrt(
				values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length - 1),
			),
		};
	});
}
