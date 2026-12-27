import type { SidebarRivalTier } from '../types/rapid';
export { getMetricDef } from '../engine/metricsCatalog';

export function getTierMaxRankLabel(tier: SidebarRivalTier): string {
  switch (tier) {
    case 'TOP_10':
      return 'Top 10';
    case 'TOP_20':
      return 'Top 20';
    case 'TOP_50':
      return 'Top 50';
    case 'TOP_100':
      return 'Top 100';
    case 'ALL':
    default:
      return 'Todos';
  }
}
