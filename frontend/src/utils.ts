// Immutable helpers for editing arrays and ids.

export const replaceAt = <T>(list: T[], index: number, item: T): T[] =>
  list.map((current, i) => (i === index ? item : current));

export const removeAt = <T>(list: T[], index: number): T[] =>
  list.filter((_, i) => i !== index);

/** Move an item by `delta` positions (-1 up, +1 down), clamped to the list. */
export const moveAt = <T>(list: T[], index: number, delta: number): T[] => {
  const target = Math.min(Math.max(index + delta, 0), list.length - 1);
  const copy = [...list];
  const [item] = copy.splice(index, 1);
  copy.splice(target, 0, item);
  return copy;
};

export const slugify = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "call";

/** Return `base` or `base_2`, `base_3`... so that it is not in `taken`. */
export const uniqueId = (base: string, taken: Iterable<string>): string => {
  const used = new Set(taken);
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}_${n}`;
  return id;
};

export const clone = <T>(value: T): T => structuredClone(value);

export const formatDate = (iso: string | null | undefined): string =>
  iso ? new Date(iso).toLocaleString() : "—";
