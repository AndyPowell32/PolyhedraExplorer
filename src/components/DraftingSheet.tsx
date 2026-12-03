import React from 'react';
import { Download } from 'lucide-react';
import {
  PolyhedronDef,
  RotationAngles,
  ViewProjection,
} from '../geometry/polyhedra';

interface DraftingSheetProps {
  solid: PolyhedronDef;
  front: ViewProjection;
  top: ViewProjection;
  side: ViewProjection;
  showHidden: boolean;
  showProjectionLines: boolean;
  showShading: boolean;
  showDimensions: boolean;
  edgeLengthUnit: number;
  angles: RotationAngles;
  onExportSvg: () => void;
}

function formatDim(
  normLength: number,
  edgePerRadius: number,
  edgeLengthUnit: number
): string {
  const scaled = (normLength / edgePerRadius) * edgeLengthUnit;
  return `${scaled.toFixed(2)}a`.replace(/a$/, edgeLengthUnit === 1 ? 'a' : '');
}

function renderSingleViewElements(params: {
  view: ViewProjection;
  cx: number;
  cy: number;
  scale: number;
  showHidden: boolean;
  showShading: boolean;
  showDimensions: boolean;
  edgePerRadius: number;
  edgeLengthUnit: number;
}) {
  const {
    view,
    cx,
    cy,
    scale,
    showHidden,
    showShading,
    showDimensions,
    edgePerRadius,
    edgeLengthUnit,
  } = params;

  const minX = cx + view.bounds.minX * scale;
  const maxX = cx + view.bounds.maxX * scale;
  const minY = cy + view.bounds.minY * scale;
  const maxY = cy + view.bounds.maxY * scale;

  const denseVerts = view.vertices.length > 24;

  return (
    <g>
      {/* Subtle view center axes */}
      <line
        x1={cx - scale * 1.18}
        y1={cy}
        x2={cx + scale * 1.18}
        y2={cy}
        stroke="#e2e8f0"
        strokeWidth="1"
        strokeDasharray="10 4 2 4"
      />
      <line
        x1={cx}
        y1={cy - scale * 1.18}
        x2={cx}
        y2={cy + scale * 1.18}
        stroke="#e2e8f0"
        strokeWidth="1"
        strokeDasharray="10 4 2 4"
      />

      {/* Optional subtle shaded faces */}
      {showShading &&
        view.faces.map((face) => {
          const pts = face.points
            .map((p) => `${(cx + p.x * scale).toFixed(2)},${(cy + p.y * scale).toFixed(2)}`)
            .join(' ');
          const alpha = 0.06 + face.lightIntensity * 0.14;
          return (
            <polygon
              key={`face-${view.kind}-${face.id}`}
              points={pts}
              fill={`rgba(2, 132, 199, ${alpha.toFixed(3)})`}
              stroke="none"
            />
          );
        })}

      {/* Hidden edges (drawn beneath visible edges) */}
      {showHidden &&
        view.edges
          .filter((e) => !e.visible)
          .map((e) => (
            <line
              key={`hidden-${view.kind}-${e.id}`}
              x1={cx + e.a.x * scale}
              y1={cy + e.a.y * scale}
              x2={cx + e.b.x * scale}
              y2={cy + e.b.y * scale}
              stroke="#94a3b8"
              strokeWidth={denseVerts ? 0.95 : 1.3}
              strokeDasharray="5 4"
              strokeLinecap="round"
              opacity={denseVerts ? 0.65 : 0.9}
            />
          ))}

      {/* Visible edges */}
      {view.edges
        .filter((e) => e.visible)
        .map((e) => (
          <line
            key={`vis-${view.kind}-${e.id}`}
            x1={cx + e.a.x * scale}
            y1={cy + e.a.y * scale}
            x2={cx + e.b.x * scale}
            y2={cy + e.b.y * scale}
            stroke="#0f172a"
            strokeWidth={
              e.isSilhouette
                ? denseVerts
                  ? 1.85
                  : 2.25
                : denseVerts
                ? 1.25
                : 1.65
            }
            strokeLinecap="round"
          />
        ))}

      {/* Optional dimension callouts */}
      {showDimensions && (
        <g className="select-none pointer-events-none">
          {/* Width dimension below or above bounds */}
          <line
            x1={minX}
            y1={maxY + 14}
            x2={minX}
            y2={maxY + 26}
            stroke="#94a3b8"
            strokeWidth="0.9"
          />
          <line
            x1={maxX}
            y1={maxY + 14}
            x2={maxX}
            y2={maxY + 26}
            stroke="#94a3b8"
            strokeWidth="0.9"
          />
          <line
            x1={minX}
            y1={maxY + 21}
            x2={maxX}
            y2={maxY + 21}
            stroke="#64748b"
            strokeWidth="1"
          />
          <rect
            x={(minX + maxX) / 2 - 22}
            y={maxY + 13}
            width="44"
            height="15"
            rx="2"
            fill="#ffffff"
          />
          <text
            x={(minX + maxX) / 2}
            y={maxY + 24}
            textAnchor="middle"
            fontFamily="IBM Plex Mono, monospace"
            fontSize="10"
            fill="#475569"
          >
            {formatDim(view.bounds.width, edgePerRadius, edgeLengthUnit)}
          </text>

          {/* Height dimension to left of bounds */}
          <line
            x1={minX - 14}
            y1={minY}
            x2={minX - 26}
            y2={minY}
            stroke="#94a3b8"
            strokeWidth="0.9"
          />
          <line
            x1={minX - 14}
            y1={maxY}
            x2={minX - 26}
            y2={maxY}
            stroke="#94a3b8"
            strokeWidth="0.9"
          />
          <line
            x1={minX - 21}
            y1={minY}
            x2={minX - 21}
            y2={maxY}
            stroke="#64748b"
            strokeWidth="1"
          />
          <rect
            x={minX - 42}
            y={(minY + maxY) / 2 - 8}
            width="40"
            height="16"
            rx="2"
            fill="#ffffff"
          />
          <text
            x={minX - 22}
            y={(minY + maxY) / 2 + 3.5}
            textAnchor="middle"
            fontFamily="IBM Plex Mono, monospace"
            fontSize="10"
            fill="#475569"
          >
            {formatDim(view.bounds.height, edgePerRadius, edgeLengthUnit)}
          </text>
        </g>
      )}

    </g>
  );
}

export const DraftingSheet: React.FC<DraftingSheetProps> = ({
  solid,
  front,
  top,
  side,
  showHidden,
  showProjectionLines,
  showShading,
  showDimensions,
  edgeLengthUnit,
  onExportSvg,
}) => {
  const width = 920;
  const height = 720;
  const scale = 110;
  const offset = 286;

  const frontCx = 278;
  const frontCy = 492;
  const topCx = frontCx;
  const topCy = frontCy - offset;
  const sideCx = frontCx + offset;
  const sideCy = frontCy;

  // Outer placement of view titles so projection rays never intersect typography
  const topLabelY = topCy - 146;
  const frontLabelY = frontCy + 148;
  const sideLabelY = sideCy + 148;

  return (
    <div className="drafting-grid relative rounded-xl border border-slate-200 overflow-hidden bg-white">
      <div className="px-4 py-2.5 border-b border-slate-100 bg-white flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-3 min-w-0">
          <span className="text-sm font-semibold text-slate-900 whitespace-nowrap">
            Orthogonal Projections
          </span>
        </div>

        <button
          type="button"
          onClick={onExportSvg}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export SVG</span>
        </button>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label={`Synchronized Front, Top, and Side orthogonal projections of a ${solid.name.toLowerCase()}`}
      >
        {/* Outer architectural border */}
        <rect
          x="16"
          y="16"
          width={width - 32}
          height={height - 32}
          fill="none"
          stroke="#cbd5e1"
          strokeWidth="1.25"
        />

        {/* Quadrant divider guide lines */}
        <line
          x1={frontCx + offset / 2}
          y1="24"
          x2={frontCx + offset / 2}
          y2={height - 24}
          stroke="#f1f5f9"
          strokeWidth="1"
        />
        <line
          x1="24"
          y1={frontCy - offset / 2}
          x2={width - 24}
          y2={frontCy - offset / 2}
          stroke="#f1f5f9"
          strokeWidth="1"
        />

        {/* Projection Alignment Rays */}
        {showProjectionLines && (
          <g className="pointer-events-none">
            {front.vertices.map((fv, idx) => {
              const tv = top.vertices[idx];
              const sv = side.vertices[idx];

              const fx = frontCx + fv.pos2d.x * scale;
              const fy = frontCy + fv.pos2d.y * scale;
              const tx = topCx + tv.pos2d.x * scale;
              const ty = topCy + tv.pos2d.y * scale;
              const sx = sideCx + sv.pos2d.x * scale;
              const sy = sideCy + sv.pos2d.y * scale;

              const denseSheet = solid.vertices.length > 24;

              return (
                <g key={`proj-ray-${idx}`}>
                  {/* Vertical ray: Top <-> Front */}
                  <line
                    x1={tx}
                    y1={ty}
                    x2={fx}
                    y2={fy}
                    stroke="#cbd5e1"
                    strokeWidth={denseSheet ? 0.6 : 0.85}
                    strokeDasharray="3 3"
                    opacity={denseSheet ? 0.35 : 0.75}
                  />
                  {/* Horizontal ray: Front <-> Side */}
                  <line
                    x1={fx}
                    y1={fy}
                    x2={sx}
                    y2={sy}
                    stroke="#cbd5e1"
                    strokeWidth={denseSheet ? 0.6 : 0.85}
                    strokeDasharray="3 3"
                    opacity={denseSheet ? 0.35 : 0.75}
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* Render Top, Front, and Side Views */}
        {renderSingleViewElements({
          view: top,
          cx: topCx,
          cy: topCy,
          scale,
          showHidden,
          showShading,
          showDimensions,
          edgePerRadius: solid.edgePerRadius,
          edgeLengthUnit,
        })}

        {renderSingleViewElements({
          view: front,
          cx: frontCx,
          cy: frontCy,
          scale,
          showHidden,
          showShading,
          showDimensions,
          edgePerRadius: solid.edgePerRadius,
          edgeLengthUnit,
        })}

        {renderSingleViewElements({
          view: side,
          cx: sideCx,
          cy: sideCy,
          scale,
          showHidden,
          showShading,
          showDimensions,
          edgePerRadius: solid.edgePerRadius,
          edgeLengthUnit,
        })}

        {/* View Titles (placed outside projection zone) */}
        <g className="select-none pointer-events-none">
          {/* Top View Title */}
          <text
            x={topCx}
            y={topLabelY}
            textAnchor="middle"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="13.5"
            fontWeight="600"
            fill="#0f172a"
          >
            {top.title}
          </text>

          {/* Front View Title */}
          <text
            x={frontCx}
            y={frontLabelY}
            textAnchor="middle"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="13.5"
            fontWeight="600"
            fill="#0f172a"
          >
            {front.title}
          </text>

          {/* Side View Title */}
          <text
            x={sideCx}
            y={sideLabelY}
            textAnchor="middle"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontSize="13.5"
            fontWeight="600"
            fill="#0f172a"
          >
            {side.title}
          </text>
        </g>
      </svg>
    </div>
  );
};
