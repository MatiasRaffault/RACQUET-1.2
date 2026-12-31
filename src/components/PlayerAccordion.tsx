import React from 'react';
import type { ComputedPlayerRow, FilterState, MetricDefinition, PlayerRecord } from '../types/rapid';
import type { TelemetryMatchScope } from '../engine/physicalTelemetry';
import {
  TopIndexFeaturedPanel,
  type TopIndexChartVariant,
} from './TopIndexFeaturedPanel';

interface PlayerAccordionProps {
  row: ComputedPlayerRow;
  metricDef: MetricDefinition;
  filters: FilterState;
  top100Avg?: number | null;
  compareCandidates?: ComputedPlayerRow[];
  telemetryScope?: TelemetryMatchScope;
  onTelemetryScopeChange?: (scope: TelemetryMatchScope) => void;
  chartVariant?: TopIndexChartVariant;
  onChartVariantChange?: (variant: TopIndexChartVariant) => void;
  onPeriodChange?: (period: FilterState['period']) => void;
  onOpenPropsForPlayer: (playerId: string) => void;
  onOpenDnaForPlayer?: (playerId: string) => void;
  allPlayers?: PlayerRecord[];
  hideTopPair?: boolean;
}

/**
 * Unified Top Index expandable row accordion:
 * Displays `TopIndexFeaturedPanel` (Curva/Barras + NeonTickRing + ADN).
 * Note: ICC CompetitiveLoadDashboard lives exclusively in Players.
 */
export const PlayerAccordion: React.FC<PlayerAccordionProps> = ({
  row,
  metricDef,
  filters,
  top100Avg,
  compareCandidates = [],
  chartVariant,
  onChartVariantChange,
  onPeriodChange,
  onOpenPropsForPlayer,
  onOpenDnaForPlayer,
  allPlayers = [],
  hideTopPair = false,
}) => {
  if (hideTopPair) return null;

  return (
    <div className="relative w-full">
      <TopIndexFeaturedPanel
        row={row}
        metricDef={metricDef}
        filters={filters}
        top100Avg={top100Avg}
        compareCandidates={compareCandidates}
        chartVariant={chartVariant}
        onChartVariantChange={onChartVariantChange}
        onPeriodChange={onPeriodChange}
        onOpenPropsForPlayer={onOpenPropsForPlayer}
        onOpenDnaForPlayer={onOpenDnaForPlayer}
        allPlayers={allPlayers}
        variant="accordion"
      />
    </div>
  );
};
