import React, { useMemo, useState } from 'react';
import type { ComputedPlayerRow, FilterState, MetricDefinition, PlayerRecord } from '../types/rapid';
import type { TelemetryMatchScope } from '../engine/physicalTelemetry';
import {
  TopIndexFeaturedPanel,
  type TopIndexChartVariant,
} from './TopIndexFeaturedPanel';
import { CompetitiveLoadDashboard } from './players/CompetitiveLoadDashboard';
import {
  computePlayerLoad,
  type LoadFormatFilter,
  type LoadWindowKey,
} from './players/competitiveLoadData';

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
 * - Row 1: Exact same `TopIndexFeaturedPanel` (Curva/Barras + NeonTickRing + ADN) used by the podium.
 * - Row 2: Exact same ICC v2 `CompetitiveLoadDashboard` used by Players (unified physical load engine).
 * Note: "Comparar vs..." button intentionally removed.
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
  const [loadWindow, setLoadWindow] = useState<LoadWindowKey>('14D');
  const [loadFormat, setLoadFormat] = useState<LoadFormatFilter>('MIXTO');

  const { playerRecord, loadByWindow } = useMemo(() => {
    const record = allPlayers.find((p) => p.identity.playerId === row.player.playerId) ?? null;
    if (!record) return { playerRecord: null, loadByWindow: null };
    const tourPlayers = allPlayers.filter((p) => p.identity.tour === record.identity.tour);
    const now = new Date();
    return {
      playerRecord: record,
      loadByWindow: {
        '14D': computePlayerLoad(record, tourPlayers, '14D', loadFormat, now),
        '30D': computePlayerLoad(record, tourPlayers, '30D', loadFormat, now),
      },
    };
  }, [allPlayers, row.player.playerId, loadFormat]);

  return (
    <div className="relative space-y-3 w-full">
      {/* ROW 1: Unified OPCIÓN 1 / Curva TopIndexFeaturedPanel */}
      {!hideTopPair && (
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
      )}

      {/* ROW 2: Unified ICC v2 CompetitiveLoadDashboard (same engine & UI as Players) */}
      {playerRecord && loadByWindow && (
        <CompetitiveLoadDashboard
          playerName={playerRecord.identity.officialName}
          data={loadByWindow[loadWindow]}
          windowKey={loadWindow}
          formatFilter={loadFormat}
          onChangeWindow={setLoadWindow}
          onChangeFormat={setLoadFormat}
          otherWindowMatchCount={
            loadWindow === '14D' ? loadByWindow['30D'].matchesCount : loadByWindow['14D'].matchesCount
          }
          onClose={() => onOpenPropsForPlayer(row.player.playerId)}
          embedded
          onOpenInPlayers={() => onOpenPropsForPlayer(row.player.playerId)}
        />
      )}
    </div>
  );
};
