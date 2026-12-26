import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
	compareExperiments,
	distillationExperiment,
	parseLabCsv,
} from "../../src/utils/lab-data";

const results = readFileSync("public/kd-demo/kd_digits.csv", "utf8");

test("the published demo calculates the note's paired results from runs alone", () => {
	const source = parseLabCsv(results);
	assert.deepEqual(source.steps, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
	assert.deepEqual(source.series[0].values.slice(0, 2), [344, 346]);
	const kd = distillationExperiment(results);
	const baseline = compareExperiments(kd, 0);
	assert.deepEqual(
		baseline.map((line) => line.mean.toFixed(2)),
		["95.81", "94.83", "94.86", "94.92"],
	);
	assert.deepEqual(
		baseline.map((line) => line.sd.toFixed(4)),
		["0.7343", "1.5449", "1.4537", "1.4347"],
	);
	const full = baseline[3];
	assert.equal(full.delta.toFixed(4), "-0.8889");
	assert.deepEqual([full.wins, full.ties], [0, 2]);
	const shuffled = compareExperiments(kd, 2)[3];
	assert.deepEqual(
		[shuffled.wins, shuffled.ties, shuffled.delta.toFixed(4)],
		[4, 5, "0.0556"],
	);
	assert.deepEqual(
		distillationExperiment(results.split("mean_accuracy_pct")[0]),
		kd,
	);
});

test("only the designated experiment can have summary rows, invalid counts cannot enter it", () => {
	assert.throws(
		() => distillationExperiment(results.replace("344", "361")),
		/答对张数/,
	);
	assert.throws(() => distillationExperiment("seed,CE\n1,1\n2,2"), /数据列/);
	assert.throws(
		() => parseLabCsv("step,score\n1,88\n2,93\nKD_wins,1"),
		/有限数字/,
	);
	assert.throws(
		() => parseLabCsv(`${results.trim()}\n11,330,330,329,330`),
		/汇总行/,
	);
});

test("local logs accept UTF-8 BOM, escaped CSV headers, decimals and scientific notation", () => {
	assert.deepEqual(
		parseLabCsv(
			'\uFEFFstep,"损失, 训练","val ""loss"""\r\n0,1e-4,-.7\r\n5,".04",+2.0\r\n',
		),
		{
			axis: "step",
			steps: [0, 5],
			series: [
				{ label: "损失, 训练", values: [0.0001, 0.04] },
				{ label: 'val "loss"', values: [-0.7, 2] },
			],
		},
	);
});

test("invalid local logs fail with useful Chinese diagnostics", () => {
	const files: [string, RegExp][] = [
		["a,b\n1,2", /表头/],
		["a,a\n1,2\n2,3", /列名/],
		["a,b\n1,2\n1,3", /递增/],
		["a,b\n1,2\n2,3,4", /第 3 行的列数/],
		["a,b\n1,2\n2,", /缺失/],
		['a,b\n1,2\n2,"3', /引号/],
		["a,b\n1,2\n2,1e309", /第 3 行的「b」/],
		["a,b\n1,1e308\n2,-1e308", /跨度/],
		["a,b\n1,3\n2,0x10", /有限数字/],
		["a,b,c,d,e,f,g,h,i,j\n1,2\n2,3", /8 列/],
		[
			`a,b\n${Array.from({ length: 20001 }, (_, i) => `${i},2`).join("\n")}`,
			/20,000/,
		],
	];
	for (const [input, diagnosis] of files)
		assert.throws(() => parseLabCsv(input), diagnosis);
});
