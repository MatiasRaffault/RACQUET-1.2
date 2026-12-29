import React from 'react';
import type { ProfileCourtZone, ProfileMode } from './playersProfileData';

export interface ProfileCourtSvgProps {
  mode: ProfileMode;
  zones: ProfileCourtZone[];
}

/**
 * Interpolates X along the vertical perspective tennis court trapezoid.
 * t = 0 at top baseline (RECEPTOR), t = 1 at bottom baseline (SERVIDOR).
 * u = 0 at left doubles sideline, u = 1 at right doubles sideline.
 */
function courtPt(t: number, u: number): [number, number] {
  const yTop = 28;
  const yBot = 194;
  const y = yTop + t * (yBot - yTop);
  const xL = 180 - t * 34; // 180 -> 146
  const xR = 268 + t * 34; // 268 -> 302
  const x = xL + u * (xR - xL);
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function polyPoints(pts: Array<[number, number]>): string {
  return pts.map(([x, y]) => `${x},${y}`).join(' ');
}

function approxPillWidth(scoreText: string): number {
  return Math.max(26, scoreText.length * 7.2 + 12);
}

/**
 * Exact native SVG vertical perspective tennis court matching the RACQUET Profile design.
 * Renders 4 glowing tactical zones with angled connectors and external metric badges.
 */
export const ProfileCourtSvg: React.FC<ProfileCourtSvgProps> = ({ mode, zones }) => {
  const isStrength = mode === 'strengths';
  const topZone = zones.find((z) => z.id === 'top') ?? zones[0];
  const midZone = zones.find((z) => z.id === 'mid') ?? zones[1];
  const serveZone = zones.find((z) => z.id === 'serve') ?? zones[2];
  const baseZone = zones.find((z) => z.id === 'baseline') ?? zones[3];

  const courtOutline = polyPoints([
    courtPt(0, 0),
    courtPt(0, 1),
    courtPt(1, 1),
    courtPt(1, 0),
  ]);

  const singlesLeftTop = courtPt(0, 0.125);
  const singlesLeftBot = courtPt(1, 0.125);
  const singlesRightTop = courtPt(0, 0.875);
  const singlesRightBot = courtPt(1, 0.875);

  const srvTopL = courtPt(0.24, 0.125);
  const srvTopR = courtPt(0.24, 0.875);
  const srvBotL = courtPt(0.76, 0.125);
  const srvBotR = courtPt(0.76, 0.875);

  const midCenterTop = courtPt(0.24, 0.5);
  const midCenterBot = courtPt(0.76, 0.5);

  const netL = courtPt(0.5, 0);
  const netR = courtPt(0.5, 1);

  // Zone polygons inside perspective court
  const topZonePoly = polyPoints([
    courtPt(0.03, 0.34),
    courtPt(0.03, 0.855),
    courtPt(0.215, 0.855),
    courtPt(0.215, 0.34),
  ]);

  const midZonePoly = polyPoints([
    courtPt(0.32, 0.515),
    courtPt(0.32, 0.855),
    courtPt(0.61, 0.855),
    courtPt(0.61, 0.515),
  ]);

  const serveZonePoly = polyPoints([
    courtPt(0.535, 0.145),
    courtPt(0.535, 0.485),
    courtPt(0.735, 0.485),
    courtPt(0.735, 0.145),
  ]);

  const baseZonePoly = polyPoints([
    courtPt(0.785, 0.145),
    courtPt(0.785, 0.855),
    courtPt(0.965, 0.855),
    courtPt(0.965, 0.145),
  ]);

  // Anchor points for connectors
  const topAnchor = courtPt(0.12, 0.855);
  const midAnchor = courtPt(0.425, 0.855);
  const serveAnchor = courtPt(0.635, 0.145);
  const baseAnchor = courtPt(0.875, 0.855);

  const courtCenterX = 224;
  const rightBadgeX = 324;
  const leftBadgeEndX = 128;

  const netGlowColor = isStrength ? '#38BDF8' : '#F43F5E';

  return (
    <svg
      viewBox="0 0 510 224"
      className="w-full h-auto select-none overflow-visible"
      role="img"
      aria-label={
        isStrength
          ? 'Cancha táctica de fortalezas del jugador'
          : 'Cancha táctica de debilidades del jugador'
      }
    >
      <defs>
        <linearGradient id="racquet-court-surface" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0E1729" stopOpacity="0.96" />
          <stop offset="50%" stopColor="#0C1526" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#0A1220" stopOpacity="0.96" />
        </linearGradient>
        <linearGradient id="racquet-net-sheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={netGlowColor} stopOpacity="0.18" />
          <stop offset="50%" stopColor="#E2E8F0" stopOpacity="0.55" />
          <stop offset="100%" stopColor={netGlowColor} stopOpacity="0.18" />
        </linearGradient>
        <filter id="racquet-zone-glow" x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="4.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="racquet-dot-glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Top & bottom orientation labels */}
      <text
        x={courtCenterX}
        y="16"
        textAnchor="middle"
        fill="#64748B"
        fontSize="10"
        fontWeight="700"
        letterSpacing="0.12em"
      >
        RECEPTOR
      </text>
      <text
        x={courtCenterX}
        y="214"
        textAnchor="middle"
        fill="#64748B"
        fontSize="10"
        fontWeight="700"
        letterSpacing="0.12em"
      >
        SERVIDOR
      </text>

      {/* Court surface base */}
      <polygon
        points={courtOutline}
        fill="url(#racquet-court-surface)"
        stroke="#334155"
        strokeWidth="1.4"
      />

      {/* Ambient ground halo underneath court */}
      <polygon
        points={courtOutline}
        fill="none"
        stroke={isStrength ? '#10B981' : '#F43F5E'}
        strokeOpacity="0.14"
        strokeWidth="6"
      />

      {/* Subtle inner court grid lines */}
      <line
        x1={singlesLeftTop[0]}
        y1={singlesLeftTop[1]}
        x2={singlesLeftBot[0]}
        y2={singlesLeftBot[1]}
        stroke="#334155"
        strokeWidth="1.15"
      />
      <line
        x1={singlesRightTop[0]}
        y1={singlesRightTop[1]}
        x2={singlesRightBot[0]}
        y2={singlesRightBot[1]}
        stroke="#334155"
        strokeWidth="1.15"
      />
      <line
        x1={srvTopL[0]}
        y1={srvTopL[1]}
        x2={srvTopR[0]}
        y2={srvTopR[1]}
        stroke="#334155"
        strokeWidth="1.15"
      />
      <line
        x1={srvBotL[0]}
        y1={srvBotL[1]}
        x2={srvBotR[0]}
        y2={srvBotR[1]}
        stroke="#334155"
        strokeWidth="1.15"
      />
      <line
        x1={midCenterTop[0]}
        y1={midCenterTop[1]}
        x2={midCenterBot[0]}
        y2={midCenterBot[1]}
        stroke="#334155"
        strokeWidth="1.15"
      />
      {/* Baseline center marks */}
      <line x1={courtCenterX} y1="28" x2={courtCenterX} y2="34" stroke="#475569" strokeWidth="1.3" />
      <line x1={courtCenterX} y1="188" x2={courtCenterX} y2="194" stroke="#475569" strokeWidth="1.3" />

      {/* 4 Illuminated tactical zones */}
      {/* 1. Top / Return zone */}
      <g filter="url(#racquet-zone-glow)">
        <polygon
          points={topZonePoly}
          fill={topZone.color}
          fillOpacity="0.28"
          stroke={topZone.color}
          strokeOpacity="0.88"
          strokeWidth="1.35"
        />
      </g>

      {/* 2. Mid / T zone */}
      <g filter="url(#racquet-zone-glow)">
        <polygon
          points={midZonePoly}
          fill={midZone.color}
          fillOpacity="0.25"
          stroke={midZone.color}
          strokeOpacity="0.88"
          strokeWidth="1.35"
        />
      </g>

      {/* 3. Service box zone */}
      <g filter="url(#racquet-zone-glow)">
        <polygon
          points={serveZonePoly}
          fill={serveZone.color}
          fillOpacity="0.27"
          stroke={serveZone.color}
          strokeOpacity="0.9"
          strokeWidth="1.35"
        />
      </g>

      {/* 4. Bottom baseline zone */}
      <g filter="url(#racquet-zone-glow)">
        <polygon
          points={baseZonePoly}
          fill={baseZone.color}
          fillOpacity="0.3"
          stroke={baseZone.color}
          strokeOpacity="0.92"
          strokeWidth="1.4"
        />
      </g>

      {/* Subtle horizontal net across middle with side posts */}
      <rect
        x={netL[0] - 5}
        y={netL[1] - 5}
        width={netR[0] - netL[0] + 10}
        height="10"
        fill="#0F172A"
        fillOpacity="0.35"
      />
      <line
        x1={netL[0] - 7}
        y1={netL[1] - 4}
        x2={netR[0] + 7}
        y2={netR[1] - 4}
        stroke="url(#racquet-net-sheen)"
        strokeWidth="1.8"
      />
      <line
        x1={netL[0] - 7}
        y1={netL[1] + 2}
        x2={netR[0] + 7}
        y2={netR[1] + 2}
        stroke="#475569"
        strokeWidth="0.9"
        strokeDasharray="2 2.5"
      />
      {/* Net side posts */}
      <line
        x1={netL[0] - 7}
        y1={netL[1] - 7}
        x2={netL[0] - 7}
        y2={netL[1] + 6}
        stroke="#94A3B8"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <line
        x1={netR[0] + 7}
        y1={netR[1] - 7}
        x2={netR[0] + 7}
        y2={netR[1] + 6}
        stroke="#94A3B8"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Connector lines & glowing anchor dots */}
      {/* Top right connector */}
      <polyline
        points={`${topAnchor[0]},${topAnchor[1]} 302,${topAnchor[1]} ${rightBadgeX - 6},46`}
        fill="none"
        stroke={topZone.color}
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      <circle
        cx={topAnchor[0]}
        cy={topAnchor[1]}
        r="3"
        fill={topZone.color}
        filter="url(#racquet-dot-glow)"
      />

      {/* Mid right connector */}
      <polyline
        points={`${midAnchor[0]},${midAnchor[1]} 308,${midAnchor[1]} ${rightBadgeX - 6},99`}
        fill="none"
        stroke={midZone.color}
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      <circle
        cx={midAnchor[0]}
        cy={midAnchor[1]}
        r="3"
        fill={midZone.color}
        filter="url(#racquet-dot-glow)"
      />

      {/* Serve left connector */}
      <polyline
        points={`${serveAnchor[0]},${serveAnchor[1]} 146,${serveAnchor[1]} ${leftBadgeEndX + 6},132`}
        fill="none"
        stroke={serveZone.color}
        strokeOpacity="0.7"
        strokeWidth="1.2"
      />
      <circle
        cx={serveAnchor[0]}
        cy={serveAnchor[1]}
        r="3"
        fill={serveZone.color}
        filter="url(#racquet-dot-glow)"
      />

      {/* Baseline right connector */}
      <polyline
        points={`${baseAnchor[0]},${baseAnchor[1]} 308,${baseAnchor[1]} ${rightBadgeX - 6},169`}
        fill="none"
        stroke={baseZone.color}
        strokeOpacity="0.7"
        strokeWidth="1.2"
      />
      <circle
        cx={baseAnchor[0]}
        cy={baseAnchor[1]}
        r="3"
        fill={baseZone.color}
        filter="url(#racquet-dot-glow)"
      />

      {/* External Badges (right rail: Top, Mid, Baseline) */}
      {[
        { zone: topZone, y: 46 },
        { zone: midZone, y: 99 },
        { zone: baseZone, y: 169 },
      ].map(({ zone, y }) => {
        const pillW = approxPillWidth(zone.scoreText);
        const labelApproxW = zone.label.length * 6.8 + 8;
        const pillX = rightBadgeX + labelApproxW;
        return (
          <g key={zone.id}>
            <text
              x={rightBadgeX}
              y={y + 1}
              fill={zone.textColor}
              fontSize="12"
              fontWeight="700"
              dominantBaseline="middle"
            >
              {zone.label}
            </text>
            <rect
              x={pillX}
              y={y - 9}
              width={pillW}
              height="18"
              rx="5"
              fill={zone.color}
              fillOpacity="0.16"
              stroke={zone.color}
              strokeOpacity="0.58"
              strokeWidth="1"
            />
            <text
              x={pillX + pillW / 2}
              y={y + 1}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={zone.textColor}
              fontSize="10.5"
              fontWeight="800"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {zone.scoreText}
            </text>
            <text
              x={rightBadgeX}
              y={y + 16}
              fill="#94A3B8"
              fontSize="9.5"
              fontWeight="500"
            >
              {zone.subtitle}
            </text>
          </g>
        );
      })}

      {/* External Badge (left rail: Serve) */}
      {(() => {
        const y = 132;
        const pillW = approxPillWidth(serveZone.scoreText);
        const pillX = leftBadgeEndX - pillW;
        const labelX = pillX - 7;
        return (
          <g>
            <rect
              x={pillX}
              y={y - 9}
              width={pillW}
              height="18"
              rx="5"
              fill={serveZone.color}
              fillOpacity="0.16"
              stroke={serveZone.color}
              strokeOpacity="0.58"
              strokeWidth="1"
            />
            <text
              x={pillX + pillW / 2}
              y={y + 1}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={serveZone.textColor}
              fontSize="10.5"
              fontWeight="800"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {serveZone.scoreText}
            </text>
            <text
              x={labelX}
              y={y + 1}
              textAnchor="end"
              dominantBaseline="middle"
              fill={serveZone.textColor}
              fontSize="12"
              fontWeight="700"
            >
              {serveZone.label}
            </text>
            <text
              x={leftBadgeEndX}
              y={y + 16}
              textAnchor="end"
              fill="#94A3B8"
              fontSize="9.2"
              fontWeight="500"
            >
              {serveZone.subtitle}
            </text>
          </g>
        );
      })()}
    </svg>
  );
};
