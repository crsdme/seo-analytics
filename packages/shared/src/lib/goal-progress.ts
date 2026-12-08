import type { GoalMetric } from '../schemas/goal.js'

/** Avg SERP position: lower rank number is better (5 beats 9). */
export function isLowerBetterGoalMetric(metric: GoalMetric | string): boolean {
  return metric === 'page_position'
}

export function isGoalTargetMet(
  current: number,
  target: number,
  lowerIsBetter: boolean,
): boolean {
  if (target <= 0) return false
  if (lowerIsBetter) return current > 0 && current <= target
  return current >= target
}

export function goalProgressRatio(
  current: number,
  target: number,
  lowerIsBetter: boolean,
): number {
  if (target <= 0) return 0
  if (lowerIsBetter) {
    if (current <= 0) return 0
    if (current <= target) return 1
    return Math.min(1, target / current)
  }
  return Math.min(1, current / target)
}
