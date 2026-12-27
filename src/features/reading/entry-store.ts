import { readList, saveList, withReadingLock } from "../../utils/reader-store";

export const newEntryId = (): string =>
	Array.from(crypto.getRandomValues(new Uint32Array(3))).join("-");

export async function saveEntry<T extends { id: string }>(
	key: string,
	valid: (x: unknown) => x is T,
	before: T | undefined,
	value: T | undefined,
	prepare?: (value: T, latest: T[]) => T,
): Promise<T[]> {
	return withReadingLock(() => {
		const rows = readList(key, valid);
		if (!rows) throw Error("无法读取本机数据，已停止保存。");
		// A queued form must check uniqueness against the same list it will write.
		const next = value && prepare ? prepare(value, rows) : value;
		const id = before?.id ?? next?.id;
		if (
			JSON.stringify(rows.find((row) => row.id === id)) !==
			JSON.stringify(before)
		)
			throw Error("这条记录已在另一窗口变更，请先复制当前内容，再刷新核对。");
		const result = rows.filter((row) => row.id !== id);
		if (next) result.unshift(next);
		if (!saveList(key, result))
			throw Error("保存失败，请检查浏览器存储权限和剩余空间。");
		return result;
	});
}
