export type SortOrderOption = "name_asc" | "name_desc" | "latest";

const PLACEHOLDER_ORG_NAMES = new Set([
  "",
  "—",
  "-",
  "unknown entity",
  "unnamed entity",
  "new registration draft",
  "(none)",
]);

export function normalizeOrgSortKey(name?: string | null): string {
  return String(name ?? "").trim().replace(/\s+/g, " ");
}

export function isPlaceholderOrgName(name?: string | null): boolean {
  const normalized = normalizeOrgSortKey(name).toLowerCase();
  return PLACEHOLDER_ORG_NAMES.has(normalized);
}

/**
 * Compares two organization/entity names A -> Z (case-insensitive, natural numeric order).
 * Blank or placeholder names ("Unknown Entity", "—", etc.) sort after named organizations.
 */
export function compareOrganizationNamesAsc(
  nameA?: string | null,
  nameB?: string | null,
  refA?: string | null,
  refB?: string | null
): number {
  const cleanA = normalizeOrgSortKey(nameA);
  const cleanB = normalizeOrgSortKey(nameB);
  const emptyA = isPlaceholderOrgName(cleanA);
  const emptyB = isPlaceholderOrgName(cleanB);

  if (emptyA && !emptyB) return 1;
  if (!emptyA && emptyB) return -1;

  const cmp = cleanA.localeCompare(cleanB, undefined, { sensitivity: "base", numeric: true });
  if (cmp !== 0) return cmp;

  return String(refA ?? "").localeCompare(String(refB ?? ""), undefined, {
    sensitivity: "base",
    numeric: true,
  });
}

/**
 * Compares two organization/entity names Z -> A (case-insensitive, natural numeric order),
 * still keeping blank/placeholder names at the bottom.
 */
export function compareOrganizationNamesDesc(
  nameA?: string | null,
  nameB?: string | null,
  refA?: string | null,
  refB?: string | null
): number {
  const cleanA = normalizeOrgSortKey(nameA);
  const cleanB = normalizeOrgSortKey(nameB);
  const emptyA = isPlaceholderOrgName(cleanA);
  const emptyB = isPlaceholderOrgName(cleanB);

  if (emptyA && !emptyB) return 1;
  if (!emptyA && emptyB) return -1;

  const cmp = cleanB.localeCompare(cleanA, undefined, { sensitivity: "base", numeric: true });
  if (cmp !== 0) return cmp;

  return String(refB ?? "").localeCompare(String(refA ?? ""), undefined, {
    sensitivity: "base",
    numeric: true,
  });
}

function parseSortableTimestamp(val?: string | number | Date | null): number {
  if (!val) return 0;
  if (val instanceof Date) return isNaN(val.getTime()) ? 0 : val.getTime();
  if (typeof val === "number") return isFinite(val) ? val : 0;
  const s = String(val).trim();
  if (!s || s === "—") return 0;
  // Support DD/MM/YYYY formatted display dates returned by /api/submissions
  const ddmmyyyy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    return Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd));
  }
  const t = new Date(s).getTime();
  return isNaN(t) ? 0 : t;
}

export function sortRecordsByOption<T>(
  items: readonly T[],
  sortOrder: SortOrderOption,
  getName: (item: T) => string | null | undefined,
  getRef?: (item: T) => string | null | undefined,
  getDate?: (item: T) => string | number | Date | null | undefined
): T[] {
  const copy = [...items];
  if (sortOrder === "latest") {
    if (!getDate) return copy;
    return copy.sort((a, b) => parseSortableTimestamp(getDate(b)) - parseSortableTimestamp(getDate(a)));
  }
  if (sortOrder === "name_desc") {
    return copy.sort((a, b) =>
      compareOrganizationNamesDesc(getName(a), getName(b), getRef?.(a), getRef?.(b))
    );
  }
  return copy.sort((a, b) =>
    compareOrganizationNamesAsc(getName(a), getName(b), getRef?.(a), getRef?.(b))
  );
}
