import type { Exercise, Template, WeightUnit, WorkRule } from '../types';
import { fromKg, parseBodyweight, toKg } from './weight';

export const ruleLabels: Record<WorkRule, string> = {
  individual: 'Each athlete', shared: 'Split work', synchronized: 'Together', alternating: 'Take turns',
};

export function exerciseLabel(ex: Exercise) {
  return ex.workRule ? ex.name + ' · ' + ruleLabels[ex.workRule] : ex.name;
}

export function selectVariant(base: Template, label?: string): Template {
  const match = base.variants?.find(v => v.label === label);
  if (!match) return base;
  const { id, name, createdAt, source, isBenchmark } = base;
  return { id, name, createdAt, source, isBenchmark, ...match.schedule, variant: match.label };
}

export function relativeExercises(template: Template) {
  const exercises = [...template.exercises];
  if (template.hasBuyInOut && template.buyInOutExercise) exercises.push(template.buyInOutExercise);
  return exercises.filter(ex => ex.bodyweightPercent !== undefined);
}

export const requiresSetup = (t: Template) => Boolean(t.variant || t.instructions ||
  (t.participation && t.participation !== 'solo') || relativeExercises(t).length);

export type LoadSetup = {
  bodyweight: string;
  // Preserve the saved mass across display-unit changes until the athlete edits it.
  bodyweightKg?: number;
  unit: WeightUnit;
  increment: number;
  overrides: Record<number, string>;
};

function decimal(s: string) {
  const value = s.trim().replace(',', '.');
  return /^(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(value) ? Number(value) : NaN;
}

export function loadText(ex: Exercise, setup: LoadSetup) {
  const { overrides, bodyweight, increment } = setup;
  if (overrides[ex.position] !== undefined) return overrides[ex.position];
  const kg = setup.bodyweightKg ?? parseBodyweight(bodyweight, setup.unit);
  if (kg === undefined) return '';
  const value = fromKg(kg, setup.unit) * (ex.bodyweightPercent ?? 0) / 100;
  return value > 0 ? String(Number((Math.round(value / increment) * increment).toFixed(2))) : '';
}

export function prepareSession(t: Template, setup: LoadSetup): Template | undefined {
  const loads = new Map<number, number>();
  for (const ex of relativeExercises(t)) {
    const value = decimal(loadText(ex, setup));
    if (!Number.isFinite(value) || value <= 0) return undefined;
    loads.set(ex.position, toKg(value, setup.unit));
  }
  function apply(ex: Exercise): Exercise {
    const valueKg = loads.get(ex.position);
    return valueKg === undefined ? ex : { ...ex, load: { valueKg, displayUnit: setup.unit, precise: true } };
  }
  return {
    ...t, variants: undefined, exercises: t.exercises.map(apply),
    buyInOutExercise: t.buyInOutExercise && apply(t.buyInOutExercise),
    emomIntervals: t.emomIntervals?.map(i => ({ ...i, exercises: i.exercises.map(apply) })),
  };
}
