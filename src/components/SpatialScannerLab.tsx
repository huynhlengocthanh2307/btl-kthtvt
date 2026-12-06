import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Eye, Layers, Plus } from 'lucide-react';
import { DetectorType, WavelengthNm, WeatherType } from '../simulation/lidarPhysics';
import {
  MeasurementMode,
  PointCloudHit,
  SCENARIOS,
  ScannerMode,
  ScenarioId,
  SceneObject,
  castLidarRay,
  createScenarioObjects,
  getScannerFovDeg,
  stepScenarioObjects,
} from '../simulation/spatialScenes';
import { MetricReadout, SegmentedControl, SliderControl } from './LabControls';

interface TelemetrySummary {
  totalPoints: number;
  ghostPoints: number;
  secondReturnPoints: number;
  nearestDistanceM: number | null;
  maxVelocityMs: number;
  estimatedCanopyHeightM: number | null;
}

interface SpatialScannerLabProps {
  scenario?: ScenarioId;
  onScenarioChange?: (next: ScenarioId) => void;
  hideScenarioButtons?: boolean;
}

export const SpatialScannerLab: React.FC<SpatialScannerLabProps> = ({
  scenario: controlledScenario,
  onScenarioChange,
  hideScenarioButtons = false,
}) => {
  const [internalScenario, setInternalScenario] = useState<ScenarioId>('autonomous');
  const scenario = controlledScenario ?? internalScenario;
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [scannerMode, setScannerMode] = useState<ScannerMode>('mechanical');
  const [measurementMode, setMeasurementMode] = useState<MeasurementMode>('fmcw');
  const [wavelengthNm, setWavelengthNm] = useState<WavelengthNm>(1550);
  const [detector, setDetector] = useState<DetectorType>('APD');
  const [weather, setWeather] = useState<WeatherType>('clear');
  const [solarWm2, setSolarWm2] = useState<number>(350);
  const [interferenceActive, setInterferenceActive] = useState<boolean>(false);
  const [filterCanopy, setFilterCanopy] = useState<boolean>(false);
  const [showGroundTruth, setShowGroundTruth] = useState<boolean>(true);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [orbitYawDeg, setOrbitYawDeg] = useState<number>(38);
  const [probeInfo, setProbeInfo] = useState<{ x: number; y: number; dist: number; label: string } | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetrySummary>({
    totalPoints: 0,
    ghostPoints: 0,
    secondReturnPoints: 0,
    nearestDistanceM: null,
    maxVelocityMs: 0,
    estimatedCanopyHeightM: null,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const objectsRef = useRef<SceneObject[]>(createScenarioObjects('autonomous'));
  const pointsRef = useRef<PointCloudHit[]>([]);
  const scanAngleRef = useRef<number>(0);
  const scanDirRef = useRef<number>(1);
  const frameCounterRef = useRef<number>(0);
  const customCountRef = useRef<number>(0);

  // Store reactive props in ref so animation loop runs smoothly without resetting canvas
  const configRef = useRef({
    scenario,
    viewMode,
    scannerMode,
    measurementMode,
    wavelengthNm,
    detector,
    weather,
    solarWm2,
    interferenceActive,
    filterCanopy,
    showGroundTruth,
    isRunning,
    orbitYawDeg,
  });
  configRef.current = {
    scenario,
    viewMode,
    scannerMode,
    measurementMode,
    wavelengthNm,
    detector,
    weather,
    solarWm2,
    interferenceActive,
    filterCanopy,
    showGroundTruth,
    isRunning,
    orbitYawDeg,
  };

  const activeScenarioMeta = SCENARIOS.find((s) => s.id === scenario) ?? SCENARIOS[0];
  const scannerInfo = getScannerFovDeg(scannerMode);

  const handleSelectScenario = (nextId: ScenarioId) => {
    if (onScenarioChange) {
      onScenarioChange(nextId);
    } else {
      setInternalScenario(nextId);
    }
  };

  const handleResetScene = () => {
    const freshObjects = createScenarioObjects(scenario);
    objectsRef.current = freshObjects;
    pointsRef.current = [];
    customCountRef.current = 0;
  };

  const computeTelemetrySnapshot = (
    pts: PointCloudHit[],
    filterCanopyActive: boolean
  ): TelemetrySummary => {
    let ghostCount = 0;
    let secondReturnCount = 0;
    let nearest: number | null = null;
    let maxVel = 0;
    let maxCanopyZ = 0;

    for (const p of pts) {
      if (filterCanopyActive && p.objectKind === 'canopy') continue;
      if (p.isGhost) ghostCount += 1;
      if (p.returnIndex === 2) secondReturnCount += 1;
      if (!p.isGhost && (nearest === null || p.distanceM < nearest)) {
        nearest = p.distanceM;
      }
      if (Math.abs(p.radialVelocityMs) > maxVel) {
        maxVel = Math.abs(p.radialVelocityMs);
      }
      if (p.objectKind === 'canopy' && p.z > maxCanopyZ) {
        maxCanopyZ = p.z;
      }
    }

    return {
      totalPoints: pts.length,
      ghostPoints: ghostCount,
      secondReturnPoints: secondReturnCount,
      nearestDistanceM: nearest,
      maxVelocityMs: maxVel,
      estimatedCanopyHeightM: maxCanopyZ > 0 ? maxCanopyZ : null,
    };
  };

  // Sync objects, default scanner, and seed initial sweep points whenever scenario changes
  useEffect(() => {
    const meta = SCENARIOS.find((s) => s.id === scenario) ?? SCENARIOS[0];
    setScannerMode(meta.defaultScanner);
    if (scenario === 'archaeology') {
      setFilterCanopy(false);
    }
    const freshObjects = createScenarioObjects(scenario);
    objectsRef.current = freshObjects;
    customCountRef.current = 0;

    const seedHits: PointCloudHit[] = [];
    const totalRays = 160;
    for (let i = 0; i < totalRays; i++) {
      const ang = (i / totalRays) * Math.PI * 2 - Math.PI;
      const hits = castLidarRay({
        angleRad: ang,
        maxRangeM: meta.maxRangeM,
        objects: freshObjects,
        wavelengthNm: configRef.current.wavelengthNm,
        weather: configRef.current.weather,
        detector: configRef.current.detector,
        measurementMode: configRef.current.measurementMode,
        solarIrradianceWm2: configRef.current.solarWm2,
        interferenceActive: configRef.current.interferenceActive,
        randomVal: (i * 0.6180339) % 1,
      });
      seedHits.push(...hits);
    }
    pointsRef.current = seedHits;
    setTelemetry(computeTelemetrySnapshot(seedHits, scenario === 'archaeology' ? false : configRef.current.filterCanopy));
  }, [scenario]);

  // Main Canvas Animation Loop (throttled cleanly to ~24 FPS for crisp performance & low CPU)
  useEffect(() => {
    let rafId = 0;
    let lastTick = performance.now();

    const renderFrame = (now: number) => {
      rafId = requestAnimationFrame(renderFrame);
      const elapsedMs = now - lastTick;
      if (elapsedMs < 40) return;
      const dt = Math.min(0.08, elapsedMs / 1000);
      lastTick = now;

      const cfg = configRef.current;
      const meta = SCENARIOS.find((s) => s.id === cfg.scenario) ?? SCENARIOS[0];
      const maxRange = meta.maxRangeM;

      if (cfg.isRunning) {
        objectsRef.current = stepScenarioObjects(objectsRef.current, dt, maxRange);

        // Fade existing point cloud hits
        const decay = cfg.scannerMode === 'solid_state' ? dt * 1.4 : dt * 0.52;
        const kept: PointCloudHit[] = [];
        for (const p of pointsRef.current) {
          const nextAge = p.age - decay;
          if (nextAge > 0.08) {
            p.age = nextAge;
            kept.push(p);
          }
        }
        pointsRef.current = kept;

        // Cast rays according to scanner mechanism
        const newHits: PointCloudHit[] = [];
        if (cfg.scannerMode === 'mechanical') {
          const raysPerFrame = 20;
          const stepRad = (Math.PI * 2) / 180;
          for (let i = 0; i < raysPerFrame; i++) {
            scanAngleRef.current = (scanAngleRef.current + stepRad) % (Math.PI * 2);
            const hits = castLidarRay({
              angleRad: scanAngleRef.current,
              maxRangeM: maxRange,
              objects: objectsRef.current,
              wavelengthNm: cfg.wavelengthNm,
              weather: cfg.weather,
              detector: cfg.detector,
              measurementMode: cfg.measurementMode,
              solarIrradianceWm2: cfg.solarWm2,
              interferenceActive: cfg.interferenceActive,
              randomVal: Math.random(),
            });
            newHits.push(...hits);
          }
        } else if (cfg.scannerMode === 'mems') {
          const halfFov = (60 * Math.PI) / 180;
          const raysPerFrame = 16;
          const stepRad = 0.024;
          for (let i = 0; i < raysPerFrame; i++) {
            scanAngleRef.current += stepRad * scanDirRef.current;
            if (scanAngleRef.current > halfFov) {
              scanAngleRef.current = halfFov;
              scanDirRef.current = -1;
            } else if (scanAngleRef.current < -halfFov) {
              scanAngleRef.current = -halfFov;
              scanDirRef.current = 1;
            }
            const hits = castLidarRay({
              angleRad: scanAngleRef.current,
              maxRangeM: maxRange,
              objects: objectsRef.current,
              wavelengthNm: cfg.wavelengthNm,
              weather: cfg.weather,
              detector: cfg.detector,
              measurementMode: cfg.measurementMode,
              solarIrradianceWm2: cfg.solarWm2,
              interferenceActive: cfg.interferenceActive,
              randomVal: Math.random(),
            });
            newHits.push(...hits);
          }
        } else {
          const halfFov = (55 * Math.PI) / 180;
          const flashRays = 36;
          for (let i = 0; i < flashRays; i++) {
            const frac = i / (flashRays - 1);
            const ang = -halfFov + frac * (2 * halfFov) + (Math.random() - 0.5) * 0.015;
            const hits = castLidarRay({
              angleRad: ang,
              maxRangeM: maxRange,
              objects: objectsRef.current,
              wavelengthNm: cfg.wavelengthNm,
              weather: cfg.weather,
              detector: cfg.detector,
              measurementMode: cfg.measurementMode,
              solarIrradianceWm2: cfg.solarWm2,
              interferenceActive: cfg.interferenceActive,
              randomVal: Math.random(),
            });
            newHits.push(...hits);
          }
        }

        pointsRef.current.push(...newHits);
        if (pointsRef.current.length > 850) {
          pointsRef.current = pointsRef.current.slice(pointsRef.current.length - 850);
        }
      }

      // Draw Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(320, Math.round(rect.width));
        const h = Math.max(260, Math.round(rect.height));
        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          ctx.fillStyle = '#090F1D';
          ctx.fillRect(0, 0, w, h);

          if (cfg.weather === 'fog') {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
            ctx.fillRect(0, 0, w, h);
          } else if (cfg.weather === 'rain') {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
            ctx.fillRect(0, 0, w, h);
          }

          if (cfg.viewMode === '2d') {
            drawTopDown2D(ctx, w, h, maxRange, cfg, objectsRef.current, pointsRef.current, scanAngleRef.current);
          } else {
            drawIsometric3D(ctx, w, h, maxRange, cfg, pointsRef.current);
          }

          ctx.restore();
        }
      }

      // Throttled telemetry state update (~4 Hz)
      frameCounterRef.current += 1;
      if (frameCounterRef.current % 6 === 0) {
        setTelemetry(computeTelemetrySnapshot(pointsRef.current, cfg.filterCanopy));
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (viewMode !== '2d') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const maxRange = activeScenarioMeta.maxRangeM;
    const originX = scannerMode === 'mechanical' ? rect.width * 0.5 : rect.width * 0.16;
    const originY = rect.height * 0.5;
    const scale = Math.min(rect.width * (scannerMode === 'mechanical' ? 0.44 : 0.76), rect.height * 0.44) / maxRange;

    const worldX = (px - originX) / scale;
    const worldY = -(py - originY) / scale;
    const dist = Math.hypot(worldX, worldY);
    if (dist < 1.2 || dist > maxRange * 0.95) return;

    customCountRef.current += 1;
    const size = Math.max(0.8, maxRange * 0.045);
    objectsRef.current = [
      ...objectsRef.current,
      {
        id: `custom-${customCountRef.current}`,
        label: `Mục tiêu #${customCountRef.current}`,
        kind: 'custom',
        x: worldX,
        y: worldY,
        width: size,
        height: size,
        elevationZ: maxRange < 20 ? 1.2 : 3.5,
        vx: 0,
        vy: 0,
        reflectivity: 0.85,
      },
    ];
  };

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (viewMode !== '2d') {
      setProbeInfo(null);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const maxRange = activeScenarioMeta.maxRangeM;
    const originX = scannerMode === 'mechanical' ? rect.width * 0.5 : rect.width * 0.16;
    const originY = rect.height * 0.5;
    const scale = Math.min(rect.width * (scannerMode === 'mechanical' ? 0.44 : 0.76), rect.height * 0.44) / maxRange;

    const worldX = (px - originX) / scale;
    const worldY = -(py - originY) / scale;
    const dist = Math.hypot(worldX, worldY);

    let closestLabel = 'Không gian trống';
    let bestD = maxRange * 0.08;
    for (const p of pointsRef.current) {
      if (filterCanopy && p.objectKind === 'canopy') continue;
      const d = Math.hypot(p.x - worldX, p.y - worldY);
      if (d < bestD) {
        bestD = d;
        closestLabel = p.objectLabel;
      }
    }
    setProbeInfo({ x: worldX, y: worldY, dist, label: closestLabel });
  };

  return (
    <section className="space-y-4" aria-label="Mô phỏng quét LiDAR không gian 3D và ứng dụng thực tế">
      {/* Compact Scenario Header */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Chương 1, 3 &amp; 7</span>
            <span aria-hidden="true">·</span>
            <span>{activeScenarioMeta.chapterRef}</span>
            <span aria-hidden="true">·</span>
            <span>{scannerInfo.rpmEquivalent}</span>
          </div>
          <h1 className="text-base sm:text-lg font-semibold text-slate-900 mt-0.5">{activeScenarioMeta.name}</h1>
        </div>
        {!hideScenarioButtons ? (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chọn kịch bản ứng dụng LiDAR">
            {SCENARIOS.map((sc) => {
              const active = sc.id === scenario;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleSelectScenario(sc.id)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-600 ${
                    active
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {sc.shortName}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-600 max-w-md lg:text-right">{activeScenarioMeta.keyInsight}</p>
        )}
      </div>

      {/* Main Split Laboratory Console */}
      <div className="grid grid-cols-1 lg:grid-cols-[324px_1fr] gap-4 items-stretch">
        {/* Left Control Column */}
        <aside className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="pb-2.5 border-b border-slate-100">
              <p className="text-xs text-slate-600 leading-relaxed">{activeScenarioMeta.summary}</p>
            </div>

            <SegmentedControl
              label="Cơ chế quét (Mục 3.3)"
              value={scannerMode}
              onChange={setScannerMode}
              columns={3}
              options={[
                { value: 'mechanical', label: 'Quay 360°' },
                { value: 'mems', label: 'MEMS' },
                { value: 'solid_state', label: 'Thể rắn' },
              ]}
            />

            <SegmentedControl
              label="Nguyên lý đo (Chương 2)"
              value={measurementMode}
              onChange={setMeasurementMode}
              columns={2}
              options={[
                { value: 'tof', label: 'ToF (Xung)' },
                { value: 'fmcw', label: 'FMCW + Doppler' },
              ]}
            />

            <SegmentedControl
              label="Bước sóng nguồn Laser (Mục 3.2)"
              value={String(wavelengthNm) as '905' | '1550'}
              onChange={(v) => setWavelengthNm(Number(v) as WavelengthNm)}
              columns={2}
              options={[
                { value: '905', label: '905 nm (Si)' },
                { value: '1550', label: '1550 nm (InGaAs)' },
              ]}
            />

            <SegmentedControl
              label="Cảm biến thu quang (Mục 3.4)"
              value={detector}
              onChange={setDetector}
              columns={3}
              options={[
                { value: 'PIN', label: 'PIN' },
                { value: 'APD', label: 'APD' },
                { value: 'SPAD', label: 'SPAD' },
              ]}
            />

            <SegmentedControl
              label="Điều kiện khí quyển (Mục 4.1)"
              value={weather}
              onChange={setWeather}
              columns={4}
              options={[
                { value: 'clear', label: 'Quang' },
                { value: 'haze', label: 'Bụi' },
                { value: 'fog', label: 'Sương' },
                { value: 'rain', label: 'Mưa' },
              ]}
            />

            <SliderControl
              label="Nhiễu nền ánh sáng mặt trời"
              value={solarWm2}
              min={0}
              max={1000}
              step={50}
              unit="W/m²"
              onChange={setSolarWm2}
            />

            {/* Interactive Checkboxes */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={interferenceActive}
                  onChange={(e) => setInterferenceActive(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
                />
                <span>
                  <strong className="font-medium text-slate-900">Nhiễu giao thoa LiDAR khác</strong>
                  <span className="block text-[11px] text-slate-500">
                    Gây điểm ma ở ToF, bị triệt tiêu ở FMCW Coherent
                  </span>
                </span>
              </label>

              {(scenario === 'archaeology' || scenario === 'forestry') && (
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={filterCanopy}
                    onChange={(e) => setFilterCanopy(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
                  />
                  <span>
                    <strong className="font-medium text-slate-900">Lọc tán cây (Chỉ giữ Last Return)</strong>
                    <span className="block text-[11px] text-slate-500">
                      Loại bỏ phản hồi tầng lá để hiển thị bề mặt ẩn bên dưới
                    </span>
                  </span>
                </label>
              )}

              <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={showGroundTruth}
                  onChange={(e) => setShowGroundTruth(e.target.checked)}
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-600"
                />
                <span>Hiển thị khung vật thể tham chiếu (2D)</span>
              </label>
            </div>
          </div>

          {/* Playback Action Bar */}
          <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsRunning((r) => !r)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isRunning ? 'Tạm dừng' : 'Tiếp tục quét'}
            </button>
            <button
              type="button"
              onClick={handleResetScene}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              aria-label="Đặt lại kịch bản"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          </div>
        </aside>

        {/* Right Interactive Canvas Viewport */}
        <div className="flex flex-col gap-3">
          <div className="bg-[#090F1D] border border-slate-800 rounded-xl overflow-hidden flex flex-col flex-1 min-h-[400px]">
            {/* Viewport Top Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-slate-900/90 border-b border-slate-800 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewMode('2d')}
                  aria-pressed={viewMode === '2d'}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                    viewMode === '2d'
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Mặt bằng 2D
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  aria-pressed={viewMode === '3d'}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                    viewMode === '3d'
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Đám mây điểm 3D
                </button>
              </div>

              {viewMode === '3d' ? (
                <div className="flex items-center gap-2 text-slate-300">
                  <label htmlFor="orbit-yaw" className="text-[11px] whitespace-nowrap">
                    Góc xoay 3D:
                  </label>
                  <input
                    id="orbit-yaw"
                    type="range"
                    min={-180}
                    max={180}
                    value={orbitYawDeg}
                    onChange={(e) => setOrbitYawDeg(Number(e.target.value))}
                    className="w-28 h-1.5"
                  />
                  <span className="font-mono tabular-nums text-[11px] w-10 text-right">
                    {orbitYawDeg}°
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Plus className="w-3.5 h-3.5 text-sky-400" />
                  <span>Nhấp vào vùng quét để đặt thêm vật cản thử nghiệm</span>
                </div>
              )}
            </div>

            {/* Canvas Stage */}
            <div className="relative flex-1 min-h-[355px]">
              <canvas
                ref={canvasRef}
                data-testid="lidar-spatial-canvas"
                onClick={handleCanvasClick}
                onMouseMove={handleCanvasMove}
                onMouseLeave={() => setProbeInfo(null)}
                className="w-full h-full block cursor-crosshair"
              />

              {/* Compact Coordinate Probe HUD */}
              <div className="pointer-events-none absolute top-3 left-3 bg-slate-950/85 border border-slate-700/80 rounded-lg px-3 py-2 text-[11px] text-slate-200 font-mono tabular-nums space-y-0.5">
                {probeInfo ? (
                  <>
                    <div className="text-sky-300 font-sans font-medium">{probeInfo.label}</div>
                    <div>
                      X: {probeInfo.x.toFixed(1)} m · Y: {probeInfo.y.toFixed(1)} m · R: {probeInfo.dist.toFixed(1)} m
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-slate-300 font-sans">
                      {viewMode === '2d' ? 'Di chuột để đo tọa độ điểm' : 'Chế độ Point Cloud 3D (X, Y, Z)'}
                    </div>
                    <div className="text-slate-400">
                      Tầm quét: {activeScenarioMeta.maxRangeM} m · λ = {wavelengthNm} nm
                    </div>
                  </>
                )}
              </div>

              {/* Compact Legend */}
              <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-1.5 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-sky-400" />
                  Phản hồi chính
                </span>
                {(scenario === 'archaeology' || scenario === 'forestry') && (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      Tán cây (1st Return)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-400" />
                      Công trình / Thân (Last Return)
                    </span>
                  </>
                )}
                {measurementMode === 'fmcw' && scenario === 'autonomous' && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    Vecto vận tốc Doppler
                  </span>
                )}
                {interferenceActive && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    Điểm ma (Nhiễu)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Bottom 4-Column Quantitative Telemetry Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetricReadout
              label="Mật độ đám mây điểm"
              value={String(telemetry.totalPoints)}
              unit="điểm"
              subtext={
                telemetry.secondReturnPoints > 0
                  ? `${telemetry.secondReturnPoints} điểm xuyên tán (2nd)`
                  : 'Cập nhật thời gian thực'
              }
              tone="nominal"
            />
            <MetricReadout
              label="Vật cản gần nhất"
              value={telemetry.nearestDistanceM !== null ? telemetry.nearestDistanceM.toFixed(1) : '—'}
              unit="m"
              subtext={
                telemetry.nearestDistanceM !== null && telemetry.nearestDistanceM < 1.0
                  ? '▲ Sát vùng mù (< 0.5 m)'
                  : 'Trong vùng đo an toàn'
              }
              tone={
                telemetry.nearestDistanceM !== null && telemetry.nearestDistanceM < 1.0
                  ? 'warning'
                  : 'neutral'
              }
            />
            <MetricReadout
              label={
                scenario === 'archaeology' || scenario === 'forestry'
                  ? 'Đỉnh tán cây đo được'
                  : 'Vận tốc Doppler cực đại'
              }
              value={
                scenario === 'archaeology' || scenario === 'forestry'
                  ? telemetry.estimatedCanopyHeightM
                    ? telemetry.estimatedCanopyHeightM.toFixed(1)
                    : filterCanopy
                      ? 'Đã lọc'
                      : '—'
                  : measurementMode === 'fmcw'
                    ? telemetry.maxVelocityMs.toFixed(1)
                    : 'N/A'
              }
              unit={
                scenario === 'archaeology' || scenario === 'forestry'
                  ? telemetry.estimatedCanopyHeightM
                    ? 'm'
                    : ''
                  : measurementMode === 'fmcw'
                    ? 'm/s'
                    : ''
              }
              subtext={
                scenario === 'archaeology' || scenario === 'forestry'
                  ? filterCanopy
                    ? '● Đang hiển thị bề mặt ẩn'
                    : 'Đo đa phản hồi (Multi-return)'
                  : measurementMode === 'fmcw'
                    ? '● FMCW tách f_d tức thời'
                    : 'ToF cần ≥ 2 khung hình'
              }
              tone={measurementMode === 'fmcw' || filterCanopy ? 'nominal' : 'neutral'}
            />
            <MetricReadout
              label="Điểm ma (Nhiễu giao thoa)"
              value={String(telemetry.ghostPoints)}
              unit="điểm"
              subtext={
                !interferenceActive
                  ? 'Không có nguồn nhiễu'
                  : measurementMode === 'fmcw'
                    ? '● FMCW kháng nhiễu hoàn toàn'
                    : '▲ Xuất hiện điểm sai vị trí'
              }
              tone={
                telemetry.ghostPoints > 0
                  ? 'critical'
                  : interferenceActive && measurementMode === 'fmcw'
                    ? 'nominal'
                    : 'neutral'
              }
            />
          </div>
        </div>
      </div>
    </section>
  );
};

// ---------------------------------------------------------------------------
// Canvas Rendering Helpers (2D Top-Down & 3D Isometric Point Cloud)
// ---------------------------------------------------------------------------

function drawTopDown2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  maxRange: number,
  cfg: {
    scannerMode: ScannerMode;
    measurementMode: MeasurementMode;
    wavelengthNm: WavelengthNm;
    filterCanopy: boolean;
    showGroundTruth: boolean;
    scenario: ScenarioId;
  },
  objects: SceneObject[],
  points: PointCloudHit[],
  scanAngleRad: number
) {
  const originX = cfg.scannerMode === 'mechanical' ? w * 0.5 : w * 0.16;
  const originY = h * 0.5;
  const scale = Math.min(w * (cfg.scannerMode === 'mechanical' ? 0.44 : 0.76), h * 0.44) / maxRange;

  const toScreen = (x: number, y: number) => ({
    sx: originX + x * scale,
    sy: originY - y * scale,
  });

  // Concentric range rings
  const ringCount = 4;
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.55)';
  ctx.lineWidth = 1;
  ctx.font = '10px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#64748B';

  for (let i = 1; i <= ringCount; i++) {
    const rM = (maxRange / ringCount) * i;
    const rPx = rM * scale;
    ctx.beginPath();
    if (cfg.scannerMode === 'mechanical') {
      ctx.arc(originX, originY, rPx, 0, Math.PI * 2);
    } else {
      const halfFov = ((cfg.scannerMode === 'mems' ? 60 : 55) * Math.PI) / 180;
      ctx.arc(originX, originY, rPx, -halfFov, halfFov);
    }
    ctx.stroke();
    if (cfg.scannerMode === 'mechanical') {
      ctx.fillText(`${Math.round(rM)}m`, originX + 5, originY + rPx - 4);
    } else {
      ctx.fillText(`${Math.round(rM)}m`, originX + rPx - 20, originY + 13);
    }
  }

  // FOV sector boundary lines for MEMS / Solid-State
  if (cfg.scannerMode !== 'mechanical') {
    const halfFov = ((cfg.scannerMode === 'mems' ? 60 : 55) * Math.PI) / 180;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(originX + Math.cos(halfFov) * maxRange * scale, originY - Math.sin(halfFov) * maxRange * scale);
    ctx.moveTo(originX, originY);
    ctx.lineTo(originX + Math.cos(-halfFov) * maxRange * scale, originY - Math.sin(-halfFov) * maxRange * scale);
    ctx.stroke();
  }

  // Ground truth outlines (subtle wireframe)
  if (cfg.showGroundTruth) {
    for (const obj of objects) {
      if (cfg.filterCanopy && obj.kind === 'canopy') continue;
      const topLeft = toScreen(obj.x - obj.width / 2, obj.y + obj.height / 2);
      const pw = obj.width * scale;
      const ph = obj.height * scale;

      ctx.strokeStyle =
        obj.kind === 'pyramid'
          ? 'rgba(245, 158, 11, 0.48)'
          : obj.kind === 'canopy'
            ? 'rgba(16, 185, 129, 0.30)'
            : obj.kind === 'pedestrian'
              ? 'rgba(251, 113, 133, 0.65)'
              : 'rgba(148, 163, 184, 0.30)';
      ctx.fillStyle =
        obj.kind === 'pyramid'
          ? 'rgba(245, 158, 11, 0.08)'
          : obj.kind === 'canopy'
            ? 'rgba(16, 185, 129, 0.06)'
            : 'rgba(30, 41, 59, 0.35)';
      ctx.lineWidth = 1;
      ctx.fillRect(topLeft.sx, topLeft.sy, pw, ph);
      ctx.strokeRect(topLeft.sx, topLeft.sy, pw, ph);

      // Subtle object label for static/large objects (moving vehicles show velocity tag cleanly instead)
      if (pw > 30 && Math.hypot(obj.vx, obj.vy) < 0.2) {
        ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
        ctx.font = '10px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(obj.label, topLeft.sx + 3, topLeft.sy - 4);
      }
    }
  }

  // Active scan beam sweep visualization
  const beamColor = cfg.wavelengthNm === 1550 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(248, 113, 113, 0.22)';
  const beamEdge = cfg.wavelengthNm === 1550 ? 'rgba(56, 189, 248, 0.75)' : 'rgba(248, 113, 113, 0.75)';
  if (cfg.scannerMode === 'solid_state') {
    const halfFov = (55 * Math.PI) / 180;
    const grad = ctx.createRadialGradient(originX, originY, 4, originX, originY, maxRange * scale);
    grad.addColorStop(0, beamColor);
    grad.addColorStop(1, 'rgba(14, 165, 233, 0.02)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.arc(originX, originY, maxRange * scale, -halfFov, halfFov);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = beamEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(
      originX + Math.cos(scanAngleRad) * maxRange * scale,
      originY - Math.sin(scanAngleRad) * maxRange * scale
    );
    ctx.stroke();

    ctx.fillStyle = beamColor;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.arc(originX, originY, maxRange * scale, -scanAngleRad, -scanAngleRad + 0.16);
    ctx.closePath();
    ctx.fill();
  }

  // Fast Point Cloud rendering using fillRect
  for (const p of points) {
    if (cfg.filterCanopy && p.objectKind === 'canopy') continue;
    const { sx, sy } = toScreen(p.x, p.y);
    const alpha = Math.max(0.22, Math.min(1, p.age * (0.48 + p.intensity * 0.55)));

    if (p.isGhost) {
      ctx.fillStyle = `rgba(244, 63, 94, ${alpha})`;
      ctx.fillRect(sx - 2.5, sy - 2.5, 5, 5);
      continue;
    }

    if (p.objectKind === 'pyramid') {
      ctx.fillStyle = `rgba(251, 191, 36, ${alpha})`;
    } else if (p.objectKind === 'canopy') {
      ctx.fillStyle = `rgba(52, 211, 153, ${alpha * 0.78})`;
    } else if (p.objectKind === 'tree') {
      ctx.fillStyle = `rgba(251, 191, 36, ${alpha})`;
    } else if (p.objectKind === 'pedestrian') {
      ctx.fillStyle = `rgba(251, 113, 133, ${alpha})`;
    } else if (cfg.measurementMode === 'fmcw' && Math.abs(p.radialVelocityMs) > 0.6) {
      ctx.fillStyle =
        p.radialVelocityMs > 0
          ? `rgba(251, 191, 36, ${alpha})`
          : `rgba(56, 189, 248, ${alpha})`;
    } else {
      ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`;
    }

    const sz = p.returnIndex === 2 ? 4.4 : 3.6;
    ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
  }

  // FMCW Doppler Velocity Vectors with clean non-overlapping pill tags
  if (cfg.measurementMode === 'fmcw') {
    ctx.font = '10px "IBM Plex Mono", monospace';
    for (const obj of objects) {
      const speed = Math.hypot(obj.vx, obj.vy);
      if (speed < 0.2) continue;
      const center = toScreen(obj.x, obj.y);
      const vxPx = obj.vx * 2.0;
      const vyPx = -obj.vy * 2.0;
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(center.sx, center.sy);
      ctx.lineTo(center.sx + vxPx, center.sy + vyPx);
      ctx.stroke();

      const labelText = `v=${speed.toFixed(1)}m/s`;
      const tw = ctx.measureText(labelText).width;
      const lx = center.sx - tw / 2;
      const ly = obj.y >= 0 ? center.sy - 18 : center.sy + 20;
      ctx.fillStyle = 'rgba(9, 15, 29, 0.82)';
      ctx.fillRect(lx - 3, ly - 9, tw + 6, 12);
      ctx.fillStyle = '#FCD34D';
      ctx.fillText(labelText, lx, ly);
    }
  }

  // LiDAR Sensor Origin Marker
  ctx.fillStyle = '#0EA5E9';
  ctx.beginPath();
  ctx.arc(originX, originY, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#E0F2FE';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawIsometric3D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  maxRange: number,
  cfg: {
    filterCanopy: boolean;
    orbitYawDeg: number;
    measurementMode: MeasurementMode;
  },
  points: PointCloudHit[]
) {
  const yaw = (cfg.orbitYawDeg * Math.PI) / 180;
  const pitch = 0.56; // ~32 deg isometric elevation
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const scale = Math.min(w, h) / (maxRange * 1.45);
  const cx = w * 0.5;
  const cy = h * 0.62;

  const project = (x: number, y: number, z: number) => {
    const rx = x * cosY - y * sinY;
    const ry = x * sinY + y * cosY;
    const sx = cx + rx * scale;
    const sy = cy - (z * cosP - ry * sinP) * scale;
    return { sx, sy, depth: ry };
  };

  // Draw Ground Reference Grid
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
  ctx.lineWidth = 1;
  const gridSpan = maxRange * 0.7;
  const step = gridSpan / 4;
  for (let g = -gridSpan; g <= gridSpan + 0.01; g += step) {
    const a1 = project(g, -gridSpan, 0);
    const a2 = project(g, gridSpan, 0);
    ctx.beginPath();
    ctx.moveTo(a1.sx, a1.sy);
    ctx.lineTo(a2.sx, a2.sy);
    ctx.stroke();

    const b1 = project(-gridSpan, g, 0);
    const b2 = project(gridSpan, g, 0);
    ctx.beginPath();
    ctx.moveTo(b1.sx, b1.sy);
    ctx.lineTo(b2.sx, b2.sy);
    ctx.stroke();
  }

  // Draw X, Y, Z Coordinate Axes
  const o = project(0, 0, 0);
  const axX = project(maxRange * 0.28, 0, 0);
  const axY = project(0, maxRange * 0.28, 0);
  const axZ = project(0, 0, maxRange * 0.22);

  const drawAxis = (end: { sx: number; sy: number }, color: string, label: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(o.sx, o.sy);
    ctx.lineTo(end.sx, end.sy);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.fillText(label, end.sx + 4, end.sy);
  };
  drawAxis(axX, '#38BDF8', 'X');
  drawAxis(axY, '#34D399', 'Y');
  drawAxis(axZ, '#FBBF24', 'Z (Độ cao)');

  // Project and depth-sort 3D point cloud
  const projected = [];
  for (const p of points) {
    if (cfg.filterCanopy && p.objectKind === 'canopy') continue;
    const pr = project(p.x, p.y, p.z);
    projected.push({ p, ...pr });
  }
  projected.sort((a, b) => a.depth - b.depth);

  // Batch elevation drop lines in a single lightweight path
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < projected.length; i += 2) {
    const { p, sx, sy } = projected[i];
    if (!p.isGhost && p.z > 2.2) {
      const ground = project(p.x, p.y, 0);
      ctx.moveTo(ground.sx, ground.sy);
      ctx.lineTo(sx, sy);
    }
  }
  ctx.stroke();

  // Fast 3D Point Cloud dots via fillRect
  for (const item of projected) {
    const { p, sx, sy } = item;
    const alpha = Math.max(0.28, Math.min(1, p.age * 0.95));

    if (p.isGhost) {
      ctx.fillStyle = `rgba(244, 63, 94, ${alpha})`;
    } else if (p.objectKind === 'pyramid') {
      ctx.fillStyle = `rgba(251, 191, 36, ${alpha})`;
    } else if (p.objectKind === 'canopy') {
      ctx.fillStyle = `rgba(52, 211, 153, ${alpha})`;
    } else if (p.objectKind === 'tree') {
      ctx.fillStyle = `rgba(245, 158, 11, ${alpha})`;
    } else {
      const zNorm = Math.min(1, p.z / 25);
      const r = Math.round(56 + zNorm * 195);
      const g = Math.round(189 - zNorm * 25);
      const b = Math.round(248 - zNorm * 180);
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    const sz = p.objectKind === 'pyramid' ? 4.8 : 3.8;
    ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
  }

  // Sensor Origin
  ctx.fillStyle = '#0EA5E9';
  ctx.beginPath();
  ctx.arc(o.sx, o.sy, 5, 0, Math.PI * 2);
  ctx.fill();
}
