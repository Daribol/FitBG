import { COLORS } from '../theme/colors';
import type {
  BodyMeasurementEntry,
  BodyMeasurementField,
  FitnessGoal,
} from '../types/fitness';

export const MIN_MEASUREMENT_CM = 15;
export const MAX_MEASUREMENT_CM = 250;

export interface MeasurementFieldMeta {
  key: BodyMeasurementField;
  label: string;
  shortLabel: string;
  placeholder: string;
  color: string;
}

export const MEASUREMENT_FIELDS: MeasurementFieldMeta[] = [
  {
    key: 'waistCm',
    label: 'Талия',
    shortLabel: 'Талия',
    placeholder: '82',
    color: COLORS.steps,
  },
  {
    key: 'chestCm',
    label: 'Гърди',
    shortLabel: 'Гърди',
    placeholder: '102',
    color: COLORS.accent,
  },
  {
    key: 'armCm',
    label: 'Ръка (бицепс)',
    shortLabel: 'Ръка',
    placeholder: '37',
    color: COLORS.protein,
  },
  {
    key: 'thighCm',
    label: 'Бедро',
    shortLabel: 'Бедро',
    placeholder: '58',
    color: COLORS.carbs,
  },
  {
    key: 'hipsCm',
    label: 'Ханш',
    shortLabel: 'Ханш',
    placeholder: '96',
    color: COLORS.fats,
  },
  {
    key: 'calfCm',
    label: 'Прасец',
    shortLabel: 'Прасец',
    placeholder: '38',
    color: COLORS.water,
  },
];

export function roundCm(value: number): number {
  const clamped = Math.min(
    MAX_MEASUREMENT_CM,
    Math.max(MIN_MEASUREMENT_CM, value)
  );
  return Math.round(clamped * 10) / 10;
}

export function parseCmInput(raw: string): number | undefined {
  const cleaned = raw.replace(',', '.').trim();
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  if (
    !Number.isFinite(num) ||
    num < MIN_MEASUREMENT_CM ||
    num > MAX_MEASUREMENT_CM
  ) {
    return undefined;
  }
  return roundCm(num);
}

export function hasAnyMeasurementValue(
  entry: Partial<BodyMeasurementEntry>
): boolean {
  return MEASUREMENT_FIELDS.some((f) => {
    const val = entry[f.key];
    return typeof val === 'number' && Number.isFinite(val) && val > 0;
  });
}

export function sanitizeMeasurementEntry(
  entry: BodyMeasurementEntry
): BodyMeasurementEntry | null {
  if (!entry?.date) return null;
  const sanitized: BodyMeasurementEntry = {
    date: entry.date.trim(),
    note: entry.note?.trim() || undefined,
    updatedAt: entry.updatedAt,
  };
  let count = 0;
  for (const field of MEASUREMENT_FIELDS) {
    const raw = entry[field.key];
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
      sanitized[field.key] = roundCm(raw);
      count += 1;
    }
  }
  return count > 0 ? sanitized : null;
}

export function sortMeasurementEntries(
  entries: BodyMeasurementEntry[]
): BodyMeasurementEntry[] {
  const byDate = new Map<string, BodyMeasurementEntry>();
  for (const raw of entries) {
    const clean = sanitizeMeasurementEntry(raw);
    if (!clean) continue;
    const prev = byDate.get(clean.date);
    if (!prev || (clean.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) {
      byDate.set(clean.date, clean);
    }
  }
  return Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
}

export function upsertMeasurementEntry(
  entries: BodyMeasurementEntry[],
  next: BodyMeasurementEntry
): BodyMeasurementEntry[] {
  const clean = sanitizeMeasurementEntry(next);
  if (!clean) return sortMeasurementEntries(entries);
  const filtered = entries.filter((e) => e.date !== clean.date);
  return sortMeasurementEntries([...filtered, clean]);
}

export interface MeasurementSeriesPoint {
  date: string;
  valueCm: number;
  note?: string;
}

export function extractMeasurementSeries(
  entries: BodyMeasurementEntry[],
  field: BodyMeasurementField
): MeasurementSeriesPoint[] {
  const sorted = sortMeasurementEntries(entries);
  const series: MeasurementSeriesPoint[] = [];
  for (const item of sorted) {
    const val = item[field];
    if (typeof val === 'number' && Number.isFinite(val)) {
      series.push({ date: item.date, valueCm: val, note: item.note });
    }
  }
  return series;
}

export interface MeasurementSeriesSummary {
  count: number;
  startCm: number;
  latestCm: number;
  deltaCm: number;
  minCm: number;
  maxCm: number;
}

export function summarizeMeasurementSeries(
  points: MeasurementSeriesPoint[]
): MeasurementSeriesSummary | null {
  if (points.length === 0) return null;
  const startCm = points[0].valueCm;
  const latestCm = points[points.length - 1].valueCm;
  const deltaCm = Math.round((latestCm - startCm) * 10) / 10;
  let minCm = startCm;
  let maxCm = startCm;
  for (const p of points) {
    if (p.valueCm < minCm) minCm = p.valueCm;
    if (p.valueCm > maxCm) maxCm = p.valueCm;
  }
  return {
    count: points.length,
    startCm,
    latestCm,
    deltaCm,
    minCm,
    maxCm,
  };
}

export function getLatestFieldValues(
  entries: BodyMeasurementEntry[]
): Partial<Record<BodyMeasurementField, number>> {
  const sorted = sortMeasurementEntries(entries);
  const latest: Partial<Record<BodyMeasurementField, number>> = {};
  for (const entry of sorted) {
    for (const field of MEASUREMENT_FIELDS) {
      const val = entry[field.key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        latest[field.key] = val;
      }
    }
  }
  return latest;
}

export function getMeasurementDeltaColor(
  field: BodyMeasurementField,
  deltaCm: number,
  goal: FitnessGoal
): string {
  if (Math.abs(deltaCm) < 0.1) return COLORS.textSecondary;
  if (field === 'waistCm' || field === 'hipsCm') {
    return deltaCm < 0 ? COLORS.steps : COLORS.carbs;
  }
  if (goal === 'gain') {
    return deltaCm > 0 ? COLORS.steps : COLORS.carbs;
  }
  return COLORS.accent;
}

export interface MeasurementChartPoint {
  date: string;
  valueCm: number;
  note?: string;
  x: number;
  y: number;
}

export interface MeasurementChartGeometry {
  points: MeasurementChartPoint[];
  linePath: string;
  areaPath: string;
  yTicks: { value: number; y: number }[];
  baselineY: number;
}

export function computeMeasurementChartGeometry(
  series: MeasurementSeriesPoint[],
  width: number,
  height: number,
  padding = { top: 16, right: 16, bottom: 26, left: 42 }
): MeasurementChartGeometry {
  const plotW = Math.max(10, width - padding.left - padding.right);
  const plotH = Math.max(10, height - padding.top - padding.bottom);
  const baselineY = padding.top + plotH;

  if (series.length === 0) {
    return {
      points: [],
      linePath: '',
      areaPath: '',
      yTicks: [],
      baselineY,
    };
  }

  let rawMin = series[0].valueCm;
  let rawMax = series[0].valueCm;
  for (const p of series) {
    if (p.valueCm < rawMin) rawMin = p.valueCm;
    if (p.valueCm > rawMax) rawMax = p.valueCm;
  }

  const spread = rawMax - rawMin;
  const margin = spread < 1.0 ? 1.0 : spread * 0.2;
  const domainMin = Math.max(0, Math.floor((rawMin - margin) * 2) / 2);
  const domainMax = Math.ceil((rawMax + margin) * 2) / 2;
  const domainSpan = Math.max(1.0, domainMax - domainMin);

  const toY = (cm: number) => {
    const ratio = (cm - domainMin) / domainSpan;
    return padding.top + plotH * (1 - ratio);
  };

  const points: MeasurementChartPoint[] = series.map((pt, idx) => {
    const x =
      series.length === 1
        ? padding.left + plotW / 2
        : padding.left + (idx / (series.length - 1)) * plotW;
    return {
      date: pt.date,
      valueCm: pt.valueCm,
      note: pt.note,
      x: Math.round(x * 10) / 10,
      y: Math.round(toY(pt.valueCm) * 10) / 10,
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
    {
      value: Math.round(domainMax * 10) / 10,
      y: Math.round(toY(domainMax) * 10) / 10,
    },
    { value: midVal, y: Math.round(toY(midVal) * 10) / 10 },
    {
      value: Math.round(domainMin * 10) / 10,
      y: Math.round(toY(domainMin) * 10) / 10,
    },
  ];

  return {
    points,
    linePath,
    areaPath,
    yTicks,
    baselineY,
  };
}
