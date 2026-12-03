import React, { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import {
  computeIsometricPreview,
  PolyhedronDef,
  RotationAngles,
  Vec3,
} from '../geometry/polyhedra';

interface IsometricPreviewProps {
  solid: PolyhedronDef;
  rotatedVertices: Vec3[];
  angles: RotationAngles;
  onChangeAngles: (next: RotationAngles) => void;
  showHidden: boolean;
  onExportSvg: () => void;
}

export const IsometricPreview: React.FC<IsometricPreviewProps> = ({
  solid,
  rotatedVertices,
  angles,
  onChangeAngles,
  showHidden,
  onExportSvg,
}) => {
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startAngles: RotationAngles;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const iso = computeIsometricPreview(solid, rotatedVertices);

  const cx = 160;
  const cy = 120;
  const scale = 78;

  const normalizeAngle = (deg: number) => {
    let n = ((deg + 180) % 360 + 360) % 360 - 180;
    return Math.round(n * 10) / 10;
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startAngles: { ...angles },
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current?.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    onChangeAngles({
      yaw: normalizeAngle(dragRef.current.startAngles.yaw + dx * 0.6),
      pitch: normalizeAngle(dragRef.current.startAngles.pitch + dy * 0.6),
      roll: dragRef.current.startAngles.roll,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current?.active) {
      dragRef.current.active = false;
      setIsDragging(false);
      try {
        (e.currentTarget as Element).releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-sm font-semibold text-slate-900 whitespace-nowrap">
            3D View
          </span>
          <span className="text-xs text-slate-400 whitespace-nowrap">Drag to rotate</span>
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
        viewBox="0 0 320 240"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`w-full h-auto block touch-none select-none bg-slate-50/50 ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        role="img"
        aria-label={`Interactive 3D isometric reference of the ${solid.name.toLowerCase()}`}
      >
        {/* Subtle floor reference ellipse */}
        <ellipse
          cx={cx}
          cy={cy + 84}
          rx={72}
          ry={16}
          fill="rgba(148, 163, 184, 0.1)"
          stroke="#e2e8f0"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Shaded visible faces */}
        {iso.faces.map((face) => {
          const pts = face.points
            .map((p) => `${(cx + p.x * scale).toFixed(2)},${(cy + p.y * scale).toFixed(2)}`)
            .join(' ');
          const l = Math.round(236 - (1 - face.lightIntensity) * 58);
          return (
            <polygon
              key={`iso-face-${face.id}`}
              points={pts}
              fill={`rgb(${Math.max(185, l - 28)}, ${Math.max(205, l - 6)}, ${Math.min(255, l + 16)})`}
              fillOpacity="0.86"
              stroke="none"
            />
          );
        })}

        {/* Hidden back edges */}
        {showHidden &&
          iso.edges
            .filter((e) => !e.visible)
            .map((e) => (
              <line
                key={`iso-hid-${e.id}`}
                x1={cx + e.a.x * scale}
                y1={cy + e.a.y * scale}
                x2={cx + e.b.x * scale}
                y2={cy + e.b.y * scale}
                stroke="#94a3b8"
                strokeWidth="1.15"
                strokeDasharray="4 4"
                strokeLinecap="round"
              />
            ))}

        {/* Visible front edges */}
        {iso.edges
          .filter((e) => e.visible)
          .map((e) => (
            <line
              key={`iso-vis-${e.id}`}
              x1={cx + e.a.x * scale}
              y1={cy + e.a.y * scale}
              x2={cx + e.b.x * scale}
              y2={cy + e.b.y * scale}
              stroke="#0f172a"
              strokeWidth={e.isSilhouette ? 2.0 : 1.5}
              strokeLinecap="round"
            />
          ))}
      </svg>
    </div>
  );
};
