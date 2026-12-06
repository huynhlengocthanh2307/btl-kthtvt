/**
 * Real-World LiDAR Spatial Scenes & Multi-Return Raycast Engine (Chapters 1, 3, 4, 7)
 * Supports 5 real-world applications: Autonomous Vehicles, Topography/Mapping,
 * Archaeology (canopy penetration), Agriculture/Forestry, and Consumer Electronics (AR).
 */

import { DetectorType, WavelengthNm, WeatherType, getAtmosphericExtinction, getDetectorSpec } from './lidarPhysics';

export type ScenarioId = 'autonomous' | 'topography' | 'archaeology' | 'forestry' | 'consumer_ar';
export type ScannerMode = 'mechanical' | 'mems' | 'solid_state';
export type MeasurementMode = 'tof' | 'fmcw';

export interface SceneObject {
  id: string;
  label: string;
  kind: 'vehicle' | 'pedestrian' | 'building' | 'canopy' | 'pyramid' | 'tree' | 'furniture' | 'wall' | 'custom';
  x: number; // meters relative to sensor (0,0)
  y: number;
  width: number;
  height: number;
  elevationZ: number; // object top height (m)
  baseZ?: number; // base height (m)
  vx: number; // velocity m/s
  vy: number;
  reflectivity: number; // 0.1..0.95
  penetrable?: boolean; // true for forest canopy -> produces 1st return AND allows ray to pass through to 2nd return!
}

export interface PointCloudHit {
  x: number;
  y: number;
  z: number;
  distanceM: number;
  angleRad: number;
  intensity: number; // 0..1
  radialVelocityMs: number;
  returnIndex: 1 | 2; // 1 = first return (canopy/surface), 2 = ground/sub-canopy return
  isGhost: boolean;
  objectKind: SceneObject['kind'] | 'ghost';
  objectLabel: string;
  age: number; // 0..1 for persistence fade
}

export interface ScenarioMetadata {
  id: ScenarioId;
  name: string;
  shortName: string;
  chapterRef: string;
  maxRangeM: number;
  summary: string;
  keyInsight: string;
  defaultScanner: ScannerMode;
}

export const SCENARIOS: ScenarioMetadata[] = [
  {
    id: 'autonomous',
    name: 'Xe tự hành (Autonomous Vehicles)',
    shortName: 'Xe tự hành',
    chapterRef: 'Mục 7.1',
    maxRangeM: 52,
    summary: 'Phát hiện xe cộ, người đi bộ và dải phân cách theo thời gian thực. Bật chế độ FMCW để đo đồng thời vận tốc tức thời qua hiệu ứng Doppler.',
    keyInsight: 'Độ chính xác cao hơn radar/camera thông thường; chế độ FMCW miễn nhiễm điểm ma từ xe khác.',
    defaultScanner: 'mechanical',
  },
  {
    id: 'topography',
    name: 'Địa lý & Trắc địa (DEM / DTM)',
    shortName: 'Trắc địa 3D',
    chapterRef: 'Mục 7.2',
    maxRangeM: 80,
    summary: 'Quét kiến trúc đô thị và địa hình nhiều bậc cao độ để dựng Mô hình độ cao số (DEM) và bản đồ thành phố 3D.',
    keyInsight: 'Tái tạo chính xác chiều cao công trình và đường đồng mức địa hình.',
    defaultScanner: 'mechanical',
  },
  {
    id: 'archaeology',
    name: 'Khảo cổ học xuyên tán rừng',
    shortName: 'Khảo cổ học',
    chapterRef: 'Mục 7.3',
    maxRangeM: 65,
    summary: 'Tia laser LiDAR xuyên qua kẽ lá tán rừng rậm (phản hồi đa xung: First Return = tán cây, Last Return = công trình ẩn).',
    keyInsight: 'Bật "Lọc tán cây (Last Return)" để lộ rõ kim tự tháp cổ Maya ẩn dưới tán rừng rậm.',
    defaultScanner: 'mems',
  },
  {
    id: 'forestry',
    name: 'Nông nghiệp & Lâm nghiệp',
    shortName: 'Lâm nghiệp',
    chapterRef: 'Mục 7.4',
    maxRangeM: 65,
    summary: 'Đo chiều cao từng tầng tán cây, mật độ rừng và ước lượng trữ lượng sinh khối (Biomass) bằng bay quét LiDAR.',
    keyInsight: 'Chênh lệch độ cao giữa xung phản hồi đầu (đỉnh tán) và xung cuối (mặt đất) cho chiều cao cây chính xác.',
    defaultScanner: 'mems',
  },
  {
    id: 'consumer_ar',
    name: 'Thiết bị tiêu dùng & AR (Tầm gần)',
    shortName: 'Điện tử AR',
    chapterRef: 'Mục 7.5',
    maxRangeM: 12,
    summary: 'Cảm biến LiDAR tầm ngắn (như iPhone Pro / iPad Pro) quét không gian phòng, đo kích thước nội thất và hỗ trợ AR.',
    keyInsight: 'Phạm vi < 10 m với cảm biến thể rắn (Flash/Solid-state) cho tốc độ quét nhanh và kích thước siêu nhỏ.',
    defaultScanner: 'solid_state',
  },
];

export function createScenarioObjects(scenario: ScenarioId): SceneObject[] {
  switch (scenario) {
    case 'autonomous':
      return [
        { id: 'car-ahead', label: 'Ô tô phía trước', kind: 'vehicle', x: 26, y: -4, width: 4.8, height: 2.1, elevationZ: 1.6, vx: 6.5, vy: 0, reflectivity: 0.78 },
        { id: 'car-oncoming', label: 'Xe ngược chiều', kind: 'vehicle', x: 38, y: 6.5, width: 5.2, height: 2.2, elevationZ: 1.8, vx: -11.0, vy: 0, reflectivity: 0.72 },
        { id: 'truck-side', label: 'Xe tải làn phải', kind: 'vehicle', x: 16, y: -12, width: 7.5, height: 2.6, elevationZ: 3.1, vx: 4.0, vy: 0, reflectivity: 0.65 },
        { id: 'ped-1', label: 'Người đi bộ', kind: 'pedestrian', x: 18, y: 4.2, width: 0.9, height: 0.9, elevationZ: 1.75, vx: 0, vy: -1.4, reflectivity: 0.32 },
        { id: 'barrier-top', label: 'Dải phân cách trái', kind: 'wall', x: 10, y: 15, width: 52, height: 1.2, elevationZ: 1.1, vx: 0, vy: 0, reflectivity: 0.55 },
        { id: 'barrier-bot', label: 'Dải phân cách phải', kind: 'wall', x: 10, y: -19, width: 52, height: 1.2, elevationZ: 1.1, vx: 0, vy: 0, reflectivity: 0.55 },
        { id: 'car-rear', label: 'Xe phía sau', kind: 'vehicle', x: -22, y: -3.5, width: 4.6, height: 2.0, elevationZ: 1.5, vx: 5.2, vy: 0, reflectivity: 0.75 },
      ];

    case 'topography':
      return [
        { id: 'tower-a', label: 'Cao ốc A (32 m)', kind: 'building', x: 24, y: -18, width: 14, height: 12, elevationZ: 32, vx: 0, vy: 0, reflectivity: 0.7 },
        { id: 'tower-b', label: 'Tòa nhà B (18 m)', kind: 'building', x: 30, y: 14, width: 16, height: 11, elevationZ: 18, vx: 0, vy: 0, reflectivity: 0.68 },
        { id: 'ridge-1', label: 'Đồi bậc 1 (8 m)', kind: 'building', x: -26, y: -14, width: 18, height: 18, elevationZ: 8, vx: 0, vy: 0, reflectivity: 0.45 },
        { id: 'ridge-2', label: 'Đỉnh địa hình (15 m)', kind: 'building', x: -24, y: 16, width: 14, height: 14, elevationZ: 15, vx: 0, vy: 0, reflectivity: 0.5 },
        { id: 'bridge', label: 'Cầu vượt (11 m)', kind: 'wall', x: 46, y: 0, width: 5, height: 34, elevationZ: 11, vx: 0, vy: 0, reflectivity: 0.62 },
      ];

    case 'archaeology':
      return [
        // Dense rainforest canopy layers (penetrable -> 1st return)
        { id: 'canopy-1', label: 'Tán rừng Amazon #1', kind: 'canopy', x: 24, y: -10, width: 16, height: 16, elevationZ: 24, baseZ: 17, vx: 0, vy: 0, reflectivity: 0.42, penetrable: true },
        { id: 'canopy-2', label: 'Tán rừng Amazon #2', kind: 'canopy', x: 24, y: 10, width: 16, height: 16, elevationZ: 26, baseZ: 18, vx: 0, vy: 0, reflectivity: 0.4, penetrable: true },
        { id: 'canopy-3', label: 'Tán rừng Amazon #3', kind: 'canopy', x: 36, y: 0, width: 18, height: 22, elevationZ: 22, baseZ: 16, vx: 0, vy: 0, reflectivity: 0.45, penetrable: true },
        { id: 'canopy-4', label: 'Tán rừng rậm #4', kind: 'canopy', x: 12, y: 2, width: 14, height: 24, elevationZ: 23, baseZ: 16, vx: 0, vy: 0, reflectivity: 0.38, penetrable: true },
        // Hidden stepped Mayan Pyramid underneath the canopy! (Last return!)
        { id: 'maya-base', label: 'Đế Kim tự tháp Maya (Tầng 1)', kind: 'pyramid', x: 27, y: 0, width: 22, height: 22, elevationZ: 5.0, vx: 0, vy: 0, reflectivity: 0.62 },
        { id: 'maya-mid', label: 'Kim tự tháp Maya (Tầng 2)', kind: 'pyramid', x: 27, y: 0, width: 14, height: 14, elevationZ: 10.0, vx: 0, vy: 0, reflectivity: 0.68 },
        { id: 'maya-top', label: 'Đền đỉnh Maya (Tầng 3)', kind: 'pyramid', x: 27, y: 0, width: 7, height: 7, elevationZ: 14.5, vx: 0, vy: 0, reflectivity: 0.74 },
      ];

    case 'forestry':
      return [
        { id: 'tree-1', label: 'Cây cổ thụ (22 m)', kind: 'canopy', x: 18, y: -14, width: 8, height: 8, elevationZ: 22, baseZ: 12, vx: 0, vy: 0, reflectivity: 0.46, penetrable: true },
        { id: 'trunk-1', label: 'Thân cây #1', kind: 'tree', x: 18, y: -14, width: 1.6, height: 1.6, elevationZ: 12, vx: 0, vy: 0, reflectivity: 0.36 },
        { id: 'tree-2', label: 'Cây gỗ lớn (18 m)', kind: 'canopy', x: 28, y: 8, width: 9, height: 9, elevationZ: 18, baseZ: 9, vx: 0, vy: 0, reflectivity: 0.44, penetrable: true },
        { id: 'trunk-2', label: 'Thân cây #2', kind: 'tree', x: 28, y: 8, width: 1.4, height: 1.4, elevationZ: 9, vx: 0, vy: 0, reflectivity: 0.38 },
        { id: 'tree-3', label: 'Cây trung bình (14 m)', kind: 'canopy', x: 14, y: 12, width: 7, height: 7, elevationZ: 14, baseZ: 6, vx: 0, vy: 0, reflectivity: 0.48, penetrable: true },
        { id: 'trunk-3', label: 'Thân cây #3', kind: 'tree', x: 14, y: 12, width: 1.2, height: 1.2, elevationZ: 6, vx: 0, vy: 0, reflectivity: 0.35 },
        { id: 'tree-4', label: 'Cây cao (25 m)', kind: 'canopy', x: 38, y: -6, width: 10, height: 10, elevationZ: 25, baseZ: 14, vx: 0, vy: 0, reflectivity: 0.42, penetrable: true },
        { id: 'trunk-4', label: 'Thân cây #4', kind: 'tree', x: 38, y: -6, width: 1.8, height: 1.8, elevationZ: 14, vx: 0, vy: 0, reflectivity: 0.4 },
      ];

    case 'consumer_ar':
      return [
        { id: 'sofa', label: 'Ghế Sofa (2.2 m)', kind: 'furniture', x: 4.2, y: -1.8, width: 2.2, height: 1.0, elevationZ: 0.9, vx: 0, vy: 0, reflectivity: 0.58 },
        { id: 'table', label: 'Bàn làm việc (1.6 m)', kind: 'furniture', x: 3.4, y: 1.6, width: 1.6, height: 0.8, elevationZ: 0.75, vx: 0, vy: 0, reflectivity: 0.65 },
        { id: 'shelf', label: 'Kệ sách (2.1 m)', kind: 'furniture', x: 6.4, y: 0.2, width: 0.6, height: 2.4, elevationZ: 2.1, vx: 0, vy: 0, reflectivity: 0.62 },
        { id: 'wall-front', label: 'Tường phòng chính', kind: 'wall', x: 7.8, y: 0, width: 0.3, height: 8.4, elevationZ: 2.8, vx: 0, vy: 0, reflectivity: 0.82 },
        { id: 'wall-left', label: 'Tường trái', kind: 'wall', x: 4.0, y: 4.2, width: 7.8, height: 0.3, elevationZ: 2.8, vx: 0, vy: 0, reflectivity: 0.8 },
        { id: 'wall-right', label: 'Tường phải', kind: 'wall', x: 4.0, y: -4.2, width: 7.8, height: 0.3, elevationZ: 2.8, vx: 0, vy: 0, reflectivity: 0.8 },
      ];
  }
}

export function getScannerFovDeg(scanner: ScannerMode): { fovDeg: number; rpmEquivalent: string } {
  switch (scanner) {
    case 'mechanical':
      return { fovDeg: 360, rpmEquivalent: 'Quét cơ học 360° (10–20 Hz)' };
    case 'mems':
      return { fovDeg: 120, rpmEquivalent: 'Gương vi cơ MEMS (±60°, tốc độ cao)' };
    case 'solid_state':
      return { fovDeg: 110, rpmEquivalent: 'Thể rắn Flash / OPA (không bộ phận quay)' };
  }
}

function intersectRayAABB(
  dx: number,
  dy: number,
  obj: SceneObject
): { t: number } | null {
  const minX = obj.x - obj.width / 2;
  const maxX = obj.x + obj.width / 2;
  const minY = obj.y - obj.height / 2;
  const maxY = obj.y + obj.height / 2;

  let tMin = -Infinity;
  let tMax = Infinity;

  if (Math.abs(dx) < 1e-8) {
    if (0 < minX || 0 > maxX) return null;
  } else {
    const tx1 = minX / dx;
    const tx2 = maxX / dx;
    tMin = Math.max(tMin, Math.min(tx1, tx2));
    tMax = Math.min(tMax, Math.max(tx1, tx2));
  }

  if (Math.abs(dy) < 1e-8) {
    if (0 < minY || 0 > maxY) return null;
  } else {
    const ty1 = minY / dy;
    const ty2 = maxY / dy;
    tMin = Math.max(tMin, Math.min(ty1, ty2));
    tMax = Math.min(tMax, Math.max(ty1, ty2));
  }

  if (tMax < Math.max(0.5, tMin)) return null;
  const hitT = tMin >= 0.5 ? tMin : tMax;
  return hitT >= 0.5 ? { t: hitT } : null;
}

export interface RaycastConfig {
  angleRad: number;
  maxRangeM: number;
  objects: SceneObject[];
  wavelengthNm: WavelengthNm;
  weather: WeatherType;
  detector: DetectorType;
  measurementMode: MeasurementMode;
  solarIrradianceWm2: number;
  interferenceActive: boolean;
  randomVal: number; // deterministic or Math.random() in [0, 1)
}

export function castLidarRay(config: RaycastConfig): PointCloudHit[] {
  const {
    angleRad,
    maxRangeM,
    objects,
    wavelengthNm,
    weather,
    detector,
    measurementMode,
    solarIrradianceWm2,
    interferenceActive,
    randomVal,
  } = config;

  const dx = Math.cos(angleRad);
  const dy = Math.sin(angleRad);

  // Collect all intersections sorted by distance
  const rawHits: { t: number; obj: SceneObject }[] = [];
  for (const obj of objects) {
    const res = intersectRayAABB(dx, dy, obj);
    if (res && res.t <= maxRangeM) {
      rawHits.push({ t: res.t, obj });
    }
  }
  rawHits.sort((a, b) => a.t - b.t);

  const betaPerM = getAtmosphericExtinction(weather, wavelengthNm) / 1000;
  const detSpec = getDetectorSpec(detector);
  const wavelengthPowerBoost = wavelengthNm === 1550 ? 2.4 : 1.0; // 1550nm eye-safe power advantage
  const fmcwSensitivityBoost = measurementMode === 'fmcw' ? 1.5 : 1.0;

  // Cross-LiDAR interference injects ghost points in pulsed ToF, while Coherent FMCW rejects them!
  const hits: PointCloudHit[] = [];
  if (interferenceActive && measurementMode === 'tof' && randomVal < 0.09) {
    const ghostDist = 4 + ((randomVal * 137.5) % (maxRangeM * 0.72));
    hits.push({
      x: dx * ghostDist,
      y: dy * ghostDist,
      z: 1.5,
      distanceM: ghostDist,
      angleRad,
      intensity: 0.9,
      radialVelocityMs: 0,
      returnIndex: 1,
      isGhost: true,
      objectKind: 'ghost',
      objectLabel: 'Điểm ma (Nhiễu giao thoa)',
      age: 1,
    });
  }

  let returnCount = 0;
  for (const candidate of rawHits) {
    const { t, obj } = candidate;
    const atm = Math.exp(-2 * betaPerM * t);
    const solarPenalty =
      measurementMode === 'fmcw'
        ? 0.04 * (solarIrradianceWm2 / 1000)
        : 0.25 * (solarIrradianceWm2 / 1000);
    const detectorBoost = Math.log10(detSpec.gain + 9) * 0.7;
    const signalStrength =
      (obj.reflectivity * atm * wavelengthPowerBoost * fmcwSensitivityBoost * detectorBoost) /
      (1 + Math.pow(t / (maxRangeM * 0.65), 1.6)) -
      solarPenalty;

    if (signalStrength < 0.05) {
      if (!obj.penetrable) break;
      continue;
    }

    // Distance jitter grows with noise/weather
    const jitterM = (randomVal - 0.5) * (weather === 'fog' ? 0.35 : 0.06);
    const measuredDist = Math.max(0.5, t + jitterM);
    // Radial velocity projection onto ray vector (negative = approaching sensor)
    const radialVelocityMs = -(obj.vx * dx + obj.vy * dy);

    returnCount += 1;
    const returnIndex: 1 | 2 = returnCount === 1 ? 1 : 2;
    const zCoord = obj.penetrable
      ? (obj.baseZ ?? obj.elevationZ * 0.7) + randomVal * (obj.elevationZ - (obj.baseZ ?? obj.elevationZ * 0.7))
      : obj.elevationZ * (0.35 + 0.65 * ((Math.sin(t * 7 + angleRad * 13) + 1) / 2));

    hits.push({
      x: dx * measuredDist,
      y: dy * measuredDist,
      z: zCoord,
      distanceM: measuredDist,
      angleRad,
      intensity: Math.max(0.15, Math.min(1, signalStrength)),
      radialVelocityMs,
      returnIndex,
      isGhost: false,
      objectKind: obj.kind,
      objectLabel: obj.label,
      age: 1,
    });

    if (!obj.penetrable || returnCount >= 2) {
      break;
    }
  }

  return hits;
}

export function stepScenarioObjects(
  objects: SceneObject[],
  dtSec: number,
  maxRangeM: number
): SceneObject[] {
  return objects.map((obj) => {
    if (obj.vx === 0 && obj.vy === 0) return obj;
    let nx = obj.x + obj.vx * dtSec;
    let ny = obj.y + obj.vy * dtSec;
    let nvx = obj.vx;
    let nvy = obj.vy;

    // Loop moving vehicles/pedestrians smoothly within scene bounds
    const xLimit = maxRangeM * 0.72;
    if (nx > xLimit) nx = -xLimit * 0.6;
    if (nx < -xLimit * 0.75) nx = xLimit * 0.9;

    if (obj.kind === 'pedestrian') {
      if (ny < -9 || ny > 9) {
        nvy = -nvy;
        ny = Math.max(-9, Math.min(9, ny));
      }
    }

    return { ...obj, x: nx, y: ny, vx: nvx, vy: nvy };
  });
}
