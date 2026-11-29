import type { WeightEntry, WeightRangeFilter } from '../types/fitness';
import { getDateKeyOffset } from './nutritionCalculator';

export const MIN_WEIGHT_KG = 25;
export const MAX_WEIGHT_KG = 350;

export function roundWeightKg(value: number): number {
  const clamped = Math.min(MAX_WEIGHT_KG, Math.max(MIN_WEIGHT_KG, value));
  return Math.round(clamped * 10) / 10;
}

export function parseWeightInput(raw: string): number | null {
  const cleaned = raw.replace(',', '.').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < MIN_WEIGHT_KG || num > MAX_WEIGHT_KG) {
    return null;
  }
  return roundWeightKg(num);
}

/** Returns entries sorted ascending by `YYYY-MM-DD` date, deduplicated (latest wins). */
export function sortWeightEntries(entries: WeightEntry[]): WeightEntry[] {
  const byDate = new Map<string, WeightEntry>();
  for (const entry of entries) {
    if (!entry?.date || !Number.isFinite(entry.weightKg)) continue;
    const prev = byDate.get(entry.date);
    if (!prev || (entry.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) {
      byDate.set(entry.date, {
        ...entry,
        weightKg: roundWeightKg(entry.weightKg),
      });
    }
  }
  return Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
}

/** Inserts or updates an entry for `entry.date`, returning a newly sorted ascending list. */
export function upsertWeightEntry(
  entries: WeightEntry[],
  next: WeightEntry
): WeightEntry[] {
  const filtered = entries.filter((e) => e.date !== next.date);
  return sortWeightEntries([
    ...filtered,
    {
      ...next,
      weightKg: roundWeightKg(next.weightKg),
      note: next.note?.trim() || undefined,
    },
  ]);
}

export function filterWeightEntriesByRange(
  entries: WeightEntry[],
  range: WeightRangeFilter,
  todayKey: string
): WeightEntry[] {
  const sorted = sortWeightEntries(entries);
  if (range === 'all') return sorted;
  const days = range === '7d' ? -6 : -29;
  const cutoffKey = getDateKeyOffset(days, todayKey);
  return sorted.filter((e) => e.date >= cutoffKey && e.date <= todayKey);
}

export interface WeightSummaryStats {
  count: number;
  startKg: number;
  latestKg: number;
  deltaKg: number;
  minKg: number;
  maxKg: number;
  avgKg: number;
}

export function computeWeightSummary(
  entries: WeightEntry[]
): WeightSummaryStats | null {
  const sorted = sortWeightEntries(entries);
  if (sorted.length === 0) return null;

  const startKg = sorted[0].weightKg;
  const latestKg = sorted[sorted.length - 1].weightKg;
  const deltaKg = Math.round((latestKg - startKg) * 10) / 10;

  let minKg = sorted[0].weightKg;
  let maxKg = sorted[0].weightKg;
  let sum = 0;

  for (const item of sorted) {
    if (item.weightKg < minKg) minKg = item.weightKg;
    if (item.weightKg > maxKg) maxKg = item.weightKg;
    sum += item.weightKg;
  }

  return {
    count: sorted.length,
    startKg,
    latestKg,
    deltaKg,
    minKg,
    maxKg,
    avgKg: Math.round((sum / sorted.length) * 10) / 10,
  };
}

export interface WeightChartPoint {
  date: string;
  weightKg: number;
  note?: string;
  x: number;
  y: number;
}

export interface WeightChartGeometry {
  points: WeightChartPoint[];
  linePath: string;
  areaPath: string;
  yTicks: { value: number; y: number }[];
  baselineY: number;
}

export function computeWeightChartGeometry(
  entries: WeightEntry[],
  width: number,
  height: number,
  padding = { top: 16, right: 16, bottom: 26, left: 42 }
): WeightChartGeometry {
  const sorted = sortWeightEntries(entries);
  const plotW = Math.max(10, width - padding.left - padding.right);
  const plotH = Math.max(10, height - padding.top - padding.bottom);
  const baselineY = padding.top + plotH;

  if (sorted.length === 0) {
    return {
      points: [],
      linePath: '',
      areaPath: '',
      yTicks: [],
      baselineY,
    };
  }

  let rawMin = sorted[0].weightKg;
  let rawMax = sorted[0].weightKg;
  for (const e of sorted) {
    if (e.weightKg < rawMin) rawMin = e.weightKg;
    if (e.weightKg > rawMax) rawMax = e.weightKg;
  }

  const spread = rawMax - rawMin;
  const margin = spread < 0.8 ? 1.0 : spread * 0.2;
  const domainMin = Math.max(0, Math.floor((rawMin - margin) * 2) / 2);
  const domainMax = Math.ceil((rawMax + margin) * 2) / 2;
  const domainSpan = Math.max(0.5, domainMax - domainMin);

  const toY = (kg: number) => {
    const ratio = (kg - domainMin) / domainSpan;
    return padding.top + plotH * (1 - ratio);
  };

  const points: WeightChartPoint[] = sorted.map((entry, idx) => {
    const x =
      sorted.length === 1
        ? padding.left + plotW / 2
        : padding.left + (idx / (sorted.length - 1)) * plotW;
    return {
      date: entry.date,
      weightKg: entry.weightKg,
      note: entry.note,
      x: Math.round(x * 10) / 10,
      y: Math.round(toY(entry.weightKg) * 10) / 10,
    };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');

  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`
      : '';

  const midVal = Math.round(((domainMin + domainMax) / 2) * 10) / 10;
  const yTicks = [
    { value: Math.round(domainMax * 10) / 10, y: Math.round(toY(domainMax) * 10) / 10 },
    { value: midVal, y: Math.round(toY(midVal) * 10) / 10 },
    { value: Math.round(domainMin * 10) / 10, y: Math.round(toY(domainMin) * 10) / 10 },
  ];

  return {
    points,
    linePath,
    areaPath,
    yTicks,
    baselineY,
  };
}
