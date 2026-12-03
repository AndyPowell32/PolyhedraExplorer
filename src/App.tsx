import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  ARCHIMEDEAN_SOLID_LIST,
  CATALAN_SOLID_LIST,
  computeViewProjection,
  generateIsometricSvgString,
  generateOrthographicSvgString,
  getRotatedVertices,
  PLATONIC_SOLID_LIST,
  POLYHEDRA,
  PolyhedronId,
  RotationAngles,
  SolidCategory,
} from './geometry/polyhedra';
import { DraftingSheet } from './components/DraftingSheet';
import { IsometricPreview } from './components/IsometricPreview';

export default function App() {
  const [category, setCategory] = useState<SolidCategory>('platonic');
  const [lastPlatonicId, setLastPlatonicId] = useState<PolyhedronId>('octahedron');
  const [lastArchimedeanId, setLastArchimedeanId] =
    useState<PolyhedronId>('cuboctahedron');
  const [lastCatalanId, setLastCatalanId] =
    useState<PolyhedronId>('rhombic-dodecahedron');
  const [solidId, setSolidId] = useState<PolyhedronId>('octahedron');
  const solid = POLYHEDRA[solidId];

  const [angles, setAngles] = useState<RotationAngles>(
    POLYHEDRA.octahedron.presets[0].angles
  );

  const handleSelectSolid = (nextId: PolyhedronId) => {
    const nextSolid = POLYHEDRA[nextId];
    setSolidId(nextId);
    setCategory(nextSolid.category);
    if (nextSolid.category === 'platonic') {
      setLastPlatonicId(nextId);
    } else if (nextSolid.category === 'archimedean') {
      setLastArchimedeanId(nextId);
    } else {
      setLastCatalanId(nextId);
    }
    setAngles({ ...nextSolid.presets[0].angles });
  };

  const handleSelectCategory = (nextCat: SolidCategory) => {
    setCategory(nextCat);
    const targetId =
      nextCat === 'platonic'
        ? lastPlatonicId
        : nextCat === 'archimedean'
        ? lastArchimedeanId
        : lastCatalanId;
    setSolidId(targetId);
    setAngles({ ...POLYHEDRA[targetId].presets[0].angles });
  };

  const activeList =
    category === 'platonic'
      ? PLATONIC_SOLID_LIST
      : category === 'archimedean'
      ? ARCHIMEDEAN_SOLID_LIST
      : CATALAN_SOLID_LIST;

  const rotatedVertices = useMemo(
    () => getRotatedVertices(solid, angles),
    [solid, angles]
  );

  const frontView = useMemo(
    () => computeViewProjection(solid, rotatedVertices, 'front'),
    [solid, rotatedVertices]
  );
  const topView = useMemo(
    () => computeViewProjection(solid, rotatedVertices, 'top'),
    [solid, rotatedVertices]
  );
  const sideView = useMemo(
    () => computeViewProjection(solid, rotatedVertices, 'side'),
    [solid, rotatedVertices]
  );

  const activePresetId = useMemo(() => {
    const eps = 0.25;
    const match = solid.presets.find(
      (p) =>
        Math.abs(p.angles.pitch - angles.pitch) < eps &&
        Math.abs(p.angles.yaw - angles.yaw) < eps &&
        Math.abs(p.angles.roll - angles.roll) < eps
    );
    return match?.id ?? null;
  }, [solid, angles]);

  const downloadSvg = (svgContent: string, filename: string) => {
    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportOrthographicSvg = () => {
    const svg = generateOrthographicSvgString({
      solid,
      front: frontView,
      top: topView,
      side: sideView,
      showHidden: true,
      showProjectionLines: true,
      showLabels: false,
      showShading: true,
      angles,
    });
    downloadSvg(svg, `${solid.id}-orthogonal-projections.svg`);
  };

  const handleExport3dSvg = () => {
    const svg = generateIsometricSvgString({
      solid,
      rotatedVertices,
      showHidden: true,
      showLabels: false,
      angles,
    });
    downloadSvg(svg, `${solid.id}-3d-view.svg`);
  };

  const handleReset = () => {
    setAngles({ ...solid.presets[0].angles });
  };

  // Bounding extents normalized to unit (or longest) edge length a = 1
  const widthInA = frontView.bounds.width / solid.edgePerRadius;
  const heightInA = frontView.bounds.height / solid.edgePerRadius;
  const depthInA = topView.bounds.height / solid.edgePerRadius;
  const vertexSpanInA = 2 / solid.edgePerRadius;
  const hasUniformEdges =
    Math.abs(solid.edgePerRadius - solid.minEdgePerRadius) < 1e-4;
  const edgeRatio = solid.edgePerRadius / solid.minEdgePerRadius;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-3.5">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Polyhedra Explorer
          </span>
        </div>
      </header>

      {/* Main Workspace */}
      <main id="top" className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {/* Workspace Header, Category Toggle & Solid Selector */}
        <div className="mb-5 flex flex-col gap-3.5">
          <div>
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 text-balance">
              {solid.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600 flex flex-wrap items-center gap-2">
              <span>{solid.classificationLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{solid.faceShape}</span>
              {solid.dualOf && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Dual of {solid.dualOf}</span>
                </>
              )}
            </p>
          </div>

          {/* Category Tabs & Solid Selector */}
          <div className="flex flex-col sm:flex-row sm:items-start gap-2.5">
            <div
              className="inline-flex items-center p-1 bg-slate-200/80 rounded-xl shrink-0 self-start"
              role="group"
              aria-label="Polyhedron Category"
            >
              <button
                type="button"
                onClick={() => handleSelectCategory('platonic')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === 'platonic'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                Platonic (5)
              </button>
              <button
                type="button"
                onClick={() => handleSelectCategory('archimedean')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === 'archimedean'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                Archimedean (13)
              </button>
              <button
                type="button"
                onClick={() => handleSelectCategory('catalan')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === 'catalan'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                Catalan (13)
              </button>
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/60 rounded-xl flex-1"
              role="tablist"
              aria-label="Select Polyhedron"
            >
              {activeList.map((item) => {
                const isSelected = item.id === solidId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleSelectSolid(item.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                  >
                    <span>{item.shortName}</span>
                    <span
                      className={`font-mono text-[11px] font-normal ${
                        isSelected ? 'text-sky-700' : 'text-slate-400'
                      }`}
                    >
                      {item.faces.length}F
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Main Responsive Grid:
            - Small screens: 3D View (1st) -> Orthogonal Projections (2nd) -> Presets & Geometry (3rd)
            - Desktop (lg+): Orthogonal Projections on left (8 cols), 3D View + Presets & Geometry on right (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[auto_1fr] gap-6 items-start">
          {/* 3D View Card */}
          <div className="order-1 lg:order-none lg:col-span-4 lg:col-start-9 lg:row-start-1">
            <IsometricPreview
              solid={solid}
              rotatedVertices={rotatedVertices}
              angles={angles}
              onChangeAngles={setAngles}
              showHidden={true}
              onExportSvg={handleExport3dSvg}
            />
          </div>

          {/* Orthogonal Projections Sheet */}
          <section
            className="order-2 lg:order-none lg:col-span-8 lg:col-start-1 lg:row-start-1 lg:row-span-2"
            aria-label="Orthogonal Projections"
          >
            <DraftingSheet
              solid={solid}
              front={frontView}
              top={topView}
              side={sideView}
              showHidden={true}
              showProjectionLines={true}
              showShading={true}
              showDimensions={false}
              edgeLengthUnit={1}
              angles={angles}
              onExportSvg={handleExportOrthographicSvg}
            />
          </section>

          {/* Orientation Presets & Geometric Properties */}
          <aside className="order-3 lg:order-none lg:col-span-4 lg:col-start-9 lg:row-start-2 flex flex-col gap-4">
            {/* Orientation Presets */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-sm font-semibold text-slate-900">Orientation Presets</h2>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-sky-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {solid.presets.map((preset) => {
                  const isActive = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setAngles({ ...preset.angles })}
                      className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-sky-50 border-sky-300 text-sky-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{preset.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                        {preset.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Projection Metrics & Geometric Invariants */}
            <div id="geometry-reference" className="rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-semibold text-slate-900 mb-3">
                {solid.shortName} Geometry ({hasUniformEdges ? 'Edge = a' : 'Max Edge = a'})
              </h2>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-500">Vertices</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900">
                    {solid.vertices.length}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-500">Edges</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900">
                    {solid.edges.length}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-500">Faces</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900">
                    {solid.faces.length}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-500">Bounding Span</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {vertexSpanInA.toFixed(3)}a
                  </dd>
                </div>
                <div className="col-span-2 flex items-baseline justify-between border-b border-slate-100 pb-1.5 gap-2">
                  <dt className="text-slate-500 shrink-0">Dihedral Angles</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 text-right">
                    {solid.dihedralAngle}
                  </dd>
                </div>
                {!hasUniformEdges && (
                  <div className="col-span-2 flex items-baseline justify-between border-b border-slate-100 pb-1.5 gap-2">
                    <dt className="text-slate-500 shrink-0">Edge Ratio (Max/Min)</dt>
                    <dd className="font-mono tabular-nums font-semibold text-slate-900">
                      1 : {edgeRatio.toFixed(3)}
                    </dd>
                  </div>
                )}
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-500">Projected Width</dt>
                  <dd className="font-mono tabular-nums font-medium text-sky-700">
                    {widthInA.toFixed(3)}a
                  </dd>
                </div>
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-1.5">
                  <dt className="text-slate-500">Projected Height</dt>
                  <dd className="font-mono tabular-nums font-medium text-sky-700">
                    {heightInA.toFixed(3)}a
                  </dd>
                </div>
                <div className="col-span-2 flex items-baseline justify-between">
                  <dt className="text-slate-500">Projected Depth</dt>
                  <dd className="font-mono tabular-nums font-medium text-sky-700">
                    {depthInA.toFixed(3)}a
                  </dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
