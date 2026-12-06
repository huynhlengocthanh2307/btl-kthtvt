/**
 * Pure LiDAR Physics, Channel Link, Limits & DSP Signal Recovery Engine
 * Grounded in the HCMUT Telecommunications System Engineering BTL report on LiDAR.
 */

export const SPEED_OF_LIGHT = 299_792_458; // m/s

export type WavelengthNm = 905 | 1550;
export type DetectorType = 'PIN' | 'APD' | 'SPAD';
export type WeatherType = 'clear' | 'haze' | 'fog' | 'rain';
export type TargetModelType = 'extended' | 'point';

// ---------------------------------------------------------------------------
// Chapter 2 & 5: ToF, FMCW, Coherent Detection
// ---------------------------------------------------------------------------

export interface ToFResult {
  roundTripNs: number;
  rangeResolutionM: number;
  inBlindZone: boolean;
  dutyCyclePercent: number;
}

export function calculateToF(
  distanceMeters: number,
  pulseWidthNs: number,
  prfKhz = 100
): ToFResult {
  const roundTripSec = (2 * Math.max(0, distanceMeters)) / SPEED_OF_LIGHT;
  const roundTripNs = roundTripSec * 1e9;
  const rangeResolutionM = (SPEED_OF_LIGHT * (pulseWidthNs * 1e-9)) / 2;
  const pulsePeriodNs = (1 / (prfKhz * 1e3)) * 1e9;
  const dutyCyclePercent = (pulseWidthNs / pulsePeriodNs) * 100;
  return {
    roundTripNs,
    rangeResolutionM,
    inBlindZone: distanceMeters < 0.5,
    dutyCyclePercent,
  };
}

export interface FMCWParams {
  distanceM: number;
  velocityMs: number; // positive = approaching target, negative = receding
  bandwidthGhz: number; // Chirp bandwidth B in GHz
  chirpDurationUs: number; // Chirp period T_c in microseconds
  wavelengthNm: WavelengthNm;
}

export interface FMCWSpectrumBin {
  freqMhz: number;
  upMagnitude: number;
  downMagnitude: number;
}

export interface FMCWResult {
  chirpRateThzPerS: number; // alpha in THz/s
  roundTripNs: number;
  rangeBeatMhz: number; // f_b = alpha * delta_t
  dopplerShiftMhz: number; // f_d = 2v / lambda
  upBeatMhz: number; // |f_b - f_d|
  downBeatMhz: number; // |f_b + f_d|
  recoveredDistanceM: number;
  recoveredVelocityMs: number;
  rangeResolutionM: number; // c / (2B)
  spectrum: FMCWSpectrumBin[];
  beatWaveform: { tNorm: number; upSignal: number; downSignal: number }[];
}

export function calculateFMCW(params: FMCWParams): FMCWResult {
  const { distanceM, velocityMs, bandwidthGhz, chirpDurationUs, wavelengthNm } = params;
  const B = bandwidthGhz * 1e9; // Hz
  const Tc = chirpDurationUs * 1e-6; // s
  const alpha = B / Tc; // Hz/s
  const lambda = wavelengthNm * 1e-9; // m

  const deltaT = (2 * Math.max(0, distanceM)) / SPEED_OF_LIGHT;
  const fbHz = alpha * deltaT;
  const fdHz = (2 * velocityMs) / lambda;

  const fUpHz = Math.abs(fbHz - fdHz);
  const fDownHz = Math.abs(fbHz + fdHz);

  // Triangular chirp separation:
  // When fb >= |fd|: fb = (fDown + fUp) / 2, fd = (fDown - fUp) / 2
  const fbRecovered = (fDownHz + fUpHz) / 2;
  const fdRecovered = (fDownHz - fUpHz) / 2;

  // Handle high-Doppler edge case where |fd| > fb cleanly by keeping sign consistency
  const actualFb = fbHz >= Math.abs(fdHz) ? fbRecovered : fbHz;
  const actualFd = fbHz >= Math.abs(fdHz) ? fdRecovered : fdHz;

  const recoveredDistanceM = (SPEED_OF_LIGHT * actualFb) / (2 * alpha);
  const recoveredVelocityMs = (actualFd * lambda) / 2;
  const rangeResolutionM = SPEED_OF_LIGHT / (2 * B);

  const rangeBeatMhz = fbHz / 1e6;
  const dopplerShiftMhz = fdHz / 1e6;
  const upBeatMhz = fUpHz / 1e6;
  const downBeatMhz = fDownHz / 1e6;

  // Generate FFT-like sinc spectrum around up/down beat peaks
  const maxFreqMhz = Math.max(80, Math.ceil((Math.max(upBeatMhz, downBeatMhz) * 1.45) / 10) * 10);
  const numBins = 120;
  const widthMhz = Math.max(1.2, maxFreqMhz * 0.022);
  const spectrum: FMCWSpectrumBin[] = [];

  for (let i = 0; i < numBins; i++) {
    const freqMhz = (i / (numBins - 1)) * maxFreqMhz;
    const sincLike = (f: number, peak: number) => {
      const x = (f - peak) / widthMhz;
      if (Math.abs(x) < 1e-4) return 1;
      const val = Math.abs(Math.sin(Math.PI * x) / (Math.PI * x));
      return Math.min(1, val * Math.exp(-Math.abs(x) * 0.14) + 0.03);
    };
    spectrum.push({
      freqMhz,
      upMagnitude: sincLike(freqMhz, upBeatMhz),
      downMagnitude: sincLike(freqMhz, downBeatMhz),
    });
  }

  // Generate normalized time-domain beat waveform (visual scaled cycles)
  const beatWaveform: { tNorm: number; upSignal: number; downSignal: number }[] = [];
  const upCycles = Math.max(1.5, Math.min(14, upBeatMhz * 0.14));
  const downCycles = Math.max(1.5, Math.min(14, downBeatMhz * 0.14));
  const samples = 140;
  for (let i = 0; i < samples; i++) {
    const tNorm = i / (samples - 1);
    beatWaveform.push({
      tNorm,
      upSignal: Math.cos(2 * Math.PI * upCycles * tNorm),
      downSignal: Math.cos(2 * Math.PI * downCycles * tNorm),
    });
  }

  return {
    chirpRateThzPerS: alpha / 1e12,
    roundTripNs: deltaT * 1e9,
    rangeBeatMhz,
    dopplerShiftMhz,
    upBeatMhz,
    downBeatMhz,
    recoveredDistanceM,
    recoveredVelocityMs,
    rangeResolutionM,
    spectrum,
    beatWaveform,
  };
}

export interface CoherentParams {
  mode: 'homodyne' | 'heterodyne';
  phaseOffsetDeg: number;
  rxAmplitude: number; // 0.1..1.0
  loAmplitude: number; // 0.5..1.5
  ifFreqCycles: number; // intermediate freq for heterodyne
}

export interface CoherentSample {
  t: number;
  lo: number;
  rx: number;
  interference: number;
}

export function calculateCoherentInterference(params: CoherentParams): {
  samples: CoherentSample[];
  snrGainDb: number;
  photocurrentPeak: number;
} {
  const { mode, phaseOffsetDeg, rxAmplitude, loAmplitude, ifFreqCycles } = params;
  const phaseRad = (phaseOffsetDeg * Math.PI) / 180;
  const samples: CoherentSample[] = [];
  const count = 120;
  const carrierCycles = 6;

  let maxCurrent = 0;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const lo = loAmplitude * Math.cos(2 * Math.PI * carrierCycles * t);
    const rxFreq = mode === 'heterodyne' ? carrierCycles + ifFreqCycles : carrierCycles;
    const rx = rxAmplitude * Math.cos(2 * Math.PI * rxFreq * t + phaseRad);
    // Coherent mixing cross-term proportional to 2 * E_LO * E_RX * cos(delta_omega * t + delta_phi)
    const beatTerm =
      mode === 'heterodyne'
        ? 2 * loAmplitude * rxAmplitude * Math.cos(2 * Math.PI * ifFreqCycles * t + phaseRad)
        : 2 * loAmplitude * rxAmplitude * Math.cos(phaseRad) * Math.cos(2 * Math.PI * 1.5 * t);
    const interference = beatTerm;
    maxCurrent = Math.max(maxCurrent, Math.abs(interference));
    samples.push({ t, lo, rx, interference });
  }

  // Coherent heterodyne/homodyne optical mixing amplifies weak RX by LO field
  const snrGainDb = 10 * Math.log10(Math.max(1, (loAmplitude / Math.max(0.05, rxAmplitude)) * 8));
  return { samples, snrGainDb, photocurrentPeak: maxCurrent };
}

// ---------------------------------------------------------------------------
// Chapter 4: LiDAR Channel Equation, Scattering, Noise & 4 Physical Limits
// ---------------------------------------------------------------------------

export interface ChannelParams {
  txPowerW: number; // Peak transmit power P_t (W)
  wavelengthNm: WavelengthNm;
  receiverAreaCm2: number; // Receiver aperture A_r (cm^2)
  targetReflectivity: number; // 0.05..0.95 (lambertian reflectivity / cross-section proxy)
  targetCrossSectionM2: number; // sigma (m^2) for point target model
  targetModel: TargetModelType; // 'extended' (1/R^2) or 'point' (1/R^4)
  systemEfficiency: number; // eta_sys (0.1..0.9)
  weather: WeatherType;
  solarIrradianceWm2: number; // 0..1000 W/m^2
  opticalFilterNm: number; // narrowband optical filter bandwidth (1..50 nm)
  detector: DetectorType;
  interferenceActive: boolean;
  distanceM: number;
}

export interface ChannelPoint {
  distanceM: number;
  rxPowerW: number;
  rxPowerDbm: number;
  snrDb: number;
  atmTransmittance: number;
}

export interface ChannelResult {
  extinctionCoeffPerKm: number;
  atmTransmittanceAtR: number;
  rxPowerAtRW: number;
  rxPowerAtRDbm: number;
  solarNoiseW: number;
  shotNoiseW: number;
  thermalNoiseW: number;
  interferenceNoiseW: number;
  totalNoiseW: number;
  snrAtRDb: number;
  maxDetectableRangeM: number;
  scatteringMechanism: string;
  curve: ChannelPoint[];
}

export function getAtmosphericExtinction(weather: WeatherType, wavelengthNm: WavelengthNm): number {
  // Extinction coefficient beta in km^-1 (demonstrating Mie scattering in fog/rain and 1550nm resilience)
  const baseMap: Record<WeatherType, { nm905: number; nm1550: number }> = {
    clear: { nm905: 0.12, nm1550: 0.08 },
    haze: { nm905: 1.8, nm1550: 1.1 },
    fog: { nm905: 14.5, nm1550: 7.2 },
    rain: { nm905: 6.4, nm1550: 4.1 },
  };
  return wavelengthNm === 1550 ? baseMap[weather].nm1550 : baseMap[weather].nm905;
}

export function getDetectorSpec(detector: DetectorType): {
  gain: number;
  noiseFloorW: number;
  excessNoiseFactor: number;
  label: string;
} {
  switch (detector) {
    case 'PIN':
      return { gain: 1, noiseFloorW: 2.5e-8, excessNoiseFactor: 1.0, label: 'PIN Photodiode' };
    case 'APD':
      return { gain: 80, noiseFloorW: 3.2e-9, excessNoiseFactor: 2.2, label: 'APD (Avalanche)' };
    case 'SPAD':
      return { gain: 500, noiseFloorW: 4.5e-10, excessNoiseFactor: 1.3, label: 'SiPM / SPAD' };
  }
}

export function calculateChannelLink(params: ChannelParams): ChannelResult {
  const {
    txPowerW,
    wavelengthNm,
    receiverAreaCm2,
    targetReflectivity,
    targetCrossSectionM2,
    targetModel,
    systemEfficiency,
    weather,
    solarIrradianceWm2,
    opticalFilterNm,
    detector,
    interferenceActive,
    distanceM,
  } = params;

  const Ar = receiverAreaCm2 * 1e-4; // m^2
  const betaPerKm = getAtmosphericExtinction(weather, wavelengthNm);
  const betaPerM = betaPerKm / 1000;
  const detSpec = getDetectorSpec(detector);

  // Solar spectral irradiance at 1550nm is ~3x lower than at 905nm in atmospheric windows
  const spectralFactor = wavelengthNm === 1550 ? 0.32 : 0.85;
  const fovSolidAngle = 0.0025; // receiver optical FoV steradian
  const solarNoiseW =
    solarIrradianceWm2 *
    spectralFactor *
    (opticalFilterNm / 1000) *
    Ar *
    fovSolidAngle *
    systemEfficiency *
    0.04;

  const thermalNoiseW = detSpec.noiseFloorW;
  const interferenceNoiseW = interferenceActive ? 1.8e-7 : 0;

  const computeAtDistance = (R: number): ChannelPoint => {
    const safeR = Math.max(0.5, R);
    const atmTransmittance = Math.exp(-2 * betaPerM * safeR);

    let rxPowerW: number;
    if (targetModel === 'point') {
      // Exact Chapter 4.1 equation: P_r = P_t * (sigma * A_r) / (4 * pi * R^4) * eta_sys * eta_atm
      rxPowerW =
        txPowerW *
        ((targetCrossSectionM2 * Ar) / (4 * Math.PI * Math.pow(safeR, 4))) *
        systemEfficiency *
        atmTransmittance;
    } else {
      // Extended Lambertian target (1/R^2): P_r = P_t * (rho * A_r) / (pi * R^2) * eta_sys * eta_atm
      rxPowerW =
        txPowerW *
        ((targetReflectivity * Ar) / (Math.PI * safeR * safeR)) *
        systemEfficiency *
        atmTransmittance;
    }

    // Shot noise scales with sqrt(signal + solar background)
    const shotNoiseW =
      Math.sqrt(Math.max(1e-18, (rxPowerW + solarNoiseW) * 1.6e-10)) * detSpec.excessNoiseFactor;
    const totalNoiseW = Math.max(1e-13, thermalNoiseW + solarNoiseW + shotNoiseW + interferenceNoiseW);
    const snrLinear = rxPowerW / totalNoiseW;
    const snrDb = 10 * Math.log10(Math.max(1e-9, snrLinear));
    const rxPowerDbm = 10 * Math.log10(Math.max(1e-15, rxPowerW * 1000));

    return {
      distanceM: safeR,
      rxPowerW,
      rxPowerDbm,
      snrDb,
      atmTransmittance,
    };
  };

  const curve: ChannelPoint[] = [];
  const minDetectSnrDb = 10; // 10 dB reliable detection threshold
  let maxDetectableRangeM = 0;

  for (let r = 5; r <= 300; r += 5) {
    const pt = computeAtDistance(r);
    curve.push(pt);
    if (pt.snrDb >= minDetectSnrDb) {
      maxDetectableRangeM = r;
    }
  }

  const atR = computeAtDistance(distanceM);
  const shotNoiseAtR =
    Math.sqrt(Math.max(1e-18, (atR.rxPowerW + solarNoiseW) * 1.6e-10)) * detSpec.excessNoiseFactor;
  const totalNoiseAtR = Math.max(
    1e-13,
    thermalNoiseW + solarNoiseW + shotNoiseAtR + interferenceNoiseW
  );

  const scatteringMechanism =
    weather === 'clear'
      ? 'Tán xạ Rayleigh (hạt khí << bước sóng) — Suy hao thấp trong cửa sổ khí quyển'
      : weather === 'haze'
        ? 'Tán xạ Mie nhẹ (bụi mịn, aerosol kích thước gần bước sóng)'
        : weather === 'fog'
          ? 'Tán xạ Mie mạnh (giọt sương mù kích thước tương đương λ — 1550 nm xuyên tốt hơn 905 nm)'
          : 'Tán xạ Mie & hấp thụ hơi nước (hạt mưa gây suy hao mạnh theo khoảng cách)';

  return {
    extinctionCoeffPerKm: betaPerKm,
    atmTransmittanceAtR: atR.atmTransmittance,
    rxPowerAtRW: atR.rxPowerW,
    rxPowerAtRDbm: atR.rxPowerDbm,
    solarNoiseW,
    shotNoiseW: shotNoiseAtR,
    thermalNoiseW,
    interferenceNoiseW,
    totalNoiseW: totalNoiseAtR,
    snrAtRDb: atR.snrDb,
    maxDetectableRangeM,
    scatteringMechanism,
    curve,
  };
}

export interface PhysicalLimitsParams {
  prfKhz: number; // Pulse repetition frequency f_rep (kHz)
  pulseWidthNs: number; // Pulse width tau (ns)
  beamDivergenceMrad: number; // theta (mrad)
  targetDistanceM: number; // R (m)
  twoTargetSpacingM: number; // Delta d between target A and target B (m)
  targetWidthM: number; // Physical width of target for angular check (m)
}

export interface PhysicalLimitsResult {
  unambiguousRangeM: number; // R_max = c / (2 * f_rep)
  isRangeAmbiguous: boolean;
  apparentAmbiguousDistanceM: number;
  rangeResolutionM: number; // Delta R = c * tau / 2
  canResolveTwoTargets: boolean;
  twoTargetWaveform: { distM: number; echoA: number; echoB: number; combined: number }[];
  beamDiameterAtRM: number; // D_beam = R * theta
  beamSpillsOverTarget: boolean;
  inBlindZone: boolean; // R < 0.5 m
}

export function calculatePhysicalLimits(params: PhysicalLimitsParams): PhysicalLimitsResult {
  const {
    prfKhz,
    pulseWidthNs,
    beamDivergenceMrad,
    targetDistanceM,
    twoTargetSpacingM,
    targetWidthM,
  } = params;

  const fRepHz = Math.max(1, prfKhz) * 1e3;
  const unambiguousRangeM = SPEED_OF_LIGHT / (2 * fRepHz);
  const isRangeAmbiguous = targetDistanceM > unambiguousRangeM;
  const apparentAmbiguousDistanceM = isRangeAmbiguous
    ? targetDistanceM % unambiguousRangeM
    : targetDistanceM;

  const rangeResolutionM = (SPEED_OF_LIGHT * (pulseWidthNs * 1e-9)) / 2;
  const canResolveTwoTargets = twoTargetSpacingM >= rangeResolutionM;

  // Build two-target return pulse waveform centered around 0..8m window
  const sigmaM = Math.max(0.12, rangeResolutionM * 0.42);
  const centerA = 2.5;
  const centerB = centerA + twoTargetSpacingM;
  const maxDistWindow = Math.max(8, centerB + 3);
  const twoTargetWaveform: { distM: number; echoA: number; echoB: number; combined: number }[] = [];
  const pts = 120;
  for (let i = 0; i < pts; i++) {
    const distM = (i / (pts - 1)) * maxDistWindow;
    const echoA = Math.exp(-0.5 * Math.pow((distM - centerA) / sigmaM, 2));
    const echoB = 0.88 * Math.exp(-0.5 * Math.pow((distM - centerB) / sigmaM, 2));
    twoTargetWaveform.push({
      distM,
      echoA,
      echoB,
      combined: echoA + echoB,
    });
  }

  const thetaRad = beamDivergenceMrad * 1e-3;
  const beamDiameterAtRM = targetDistanceM * thetaRad;
  const beamSpillsOverTarget = beamDiameterAtRM > targetWidthM;
  const inBlindZone = targetDistanceM < 0.5;

  return {
    unambiguousRangeM,
    isRangeAmbiguous,
    apparentAmbiguousDistanceM,
    rangeResolutionM,
    canResolveTwoTargets,
    twoTargetWaveform,
    beamDiameterAtRM,
    beamSpillsOverTarget,
    inBlindZone,
  };
}

// ---------------------------------------------------------------------------
// Chapter 6: DSP Signal Recovery (Averaging, Threshold/CFD, Matched Filter)
// ---------------------------------------------------------------------------

export interface DspParams {
  trueDistanceM: number; // 15..120 m
  pulseWidthNs: number; // 4..20 ns
  targetReflectivity: number; // 0.15..1.0 (affects echo amplitude -> demonstrates CFD vs Fixed Threshold range walk!)
  inputSnrDb: number; // -6..20 dB
  averagingPulses: number; // 1..64
  solarOffset: number; // 0..0.5
  fixedThreshold: number; // 0.15..0.85
  cfdFraction: number; // 0.3..0.7
  seed?: number;
}

export interface DspSample {
  distM: number;
  timeNs: number;
  cleanSignal: number;
  rawSignal: number;
  averagedSignal: number;
  bandpassSignal: number;
  matchedOutput: number;
}

export interface DspResult {
  samples: DspSample[];
  trueDistanceM: number;
  rawThresholdDistanceM: number | null;
  cfdDistanceM: number | null;
  matchedDistanceM: number;
  rawErrorCm: number | null;
  cfdErrorCm: number | null;
  matchedErrorCm: number;
  inputSnrDb: number;
  averagedSnrDb: number;
  matchedSnrDb: number;
  processingGainDb: number;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianRandom(rand: () => number): number {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

export function simulateDspPipeline(params: DspParams): DspResult {
  const {
    trueDistanceM,
    pulseWidthNs,
    targetReflectivity,
    inputSnrDb,
    averagingPulses,
    solarOffset,
    fixedThreshold,
    cfdFraction,
    seed = 202511,
  } = params;

  const numSamples = 240;
  const maxDistM = 150;
  const distStepM = maxDistM / (numSamples - 1);
  const timeStepNs = (2 * distStepM * 1e9) / SPEED_OF_LIGHT;

  const pulseSigmaM = Math.max(1.1, ((SPEED_OF_LIGHT * pulseWidthNs * 1e-9) / 2) * 0.55);
  const signalAmp = Math.max(0.15, Math.min(1.0, targetReflectivity));

  // Noise std dev derived from input SNR relative to signal amplitude
  const snrLinear = Math.pow(10, inputSnrDb / 10);
  const noiseStdSingle = signalAmp / Math.sqrt(Math.max(0.05, snrLinear));
  const effAvg = Math.max(1, averagingPulses);
  const noiseStdAveraged = noiseStdSingle / Math.sqrt(effAvg);

  const rand = mulberry32(seed);
  const cleanArr: number[] = [];
  const rawArr: number[] = [];
  const avgArr: number[] = [];

  for (let i = 0; i < numSamples; i++) {
    const distM = i * distStepM;
    const clean = signalAmp * Math.exp(-0.5 * Math.pow((distM - trueDistanceM) / pulseSigmaM, 2));
    const n1 = gaussianRandom(rand);
    // Simulate averaged noise with independent reduced-variance draw blended with single trace
    const nAvg = (n1 + gaussianRandom(rand) * Math.sqrt(Math.max(0, effAvg - 1))) / effAvg;

    cleanArr.push(clean);
    rawArr.push(clean + solarOffset + n1 * noiseStdSingle);
    avgArr.push(clean + solarOffset + nAvg * noiseStdSingle);
  }

  // Bandpass / baseline removal (remove DC solar offset + 5-tap light smoothing)
  const meanAvg = avgArr.reduce((s, v) => s + v, 0) / numSamples;
  const bandpassArr: number[] = avgArr.map((_, i) => {
    let acc = 0;
    let wSum = 0;
    const weights = [0.1, 0.22, 0.36, 0.22, 0.1];
    for (let k = -2; k <= 2; k++) {
      const idx = Math.min(numSamples - 1, Math.max(0, i + k));
      acc += (avgArr[idx] - meanAvg) * weights[k + 2];
      wSum += weights[k + 2];
    }
    return acc / wSum;
  });

  // Build normalized Gaussian template centered at halfLen for Matched Filter (cross-correlation)
  const halfLen = Math.max(4, Math.min(24, Math.round((pulseSigmaM * 3) / distStepM)));
  const template: number[] = [];
  let templateEnergy = 0;
  for (let k = -halfLen; k <= halfLen; k++) {
    const d = k * distStepM;
    const val = Math.exp(-0.5 * Math.pow(d / pulseSigmaM, 2));
    template.push(val);
    templateEnergy += val * val;
  }
  const templateNorm = Math.sqrt(templateEnergy);

  // Cross-correlation with zero-mean signal (Matched Filter)
  const matchedRaw: number[] = [];
  let maxMatched = 1e-6;
  let peakMatchedIdx = 0;
  for (let i = 0; i < numSamples; i++) {
    let sum = 0;
    for (let k = -halfLen; k <= halfLen; k++) {
      const idx = i + k;
      if (idx >= 0 && idx < numSamples) {
        sum += (avgArr[idx] - meanAvg) * template[k + halfLen];
      }
    }
    const val = sum / templateNorm;
    matchedRaw.push(val);
    if (val > maxMatched) {
      maxMatched = val;
      peakMatchedIdx = i;
    }
  }

  // Parabolic peak interpolation for sub-sample precision
  const interpolatePeak = (arr: number[], idx: number): number => {
    if (idx <= 0 || idx >= arr.length - 1) return idx;
    const y0 = arr[idx - 1];
    const y1 = arr[idx];
    const y2 = arr[idx + 1];
    const denom = y0 - 2 * y1 + y2;
    if (Math.abs(denom) < 1e-9) return idx;
    const delta = Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / denom));
    return idx + delta;
  };

  const matchedPeakSubIdx = interpolatePeak(matchedRaw, peakMatchedIdx);
  const matchedDistanceM = matchedPeakSubIdx * distStepM;
  const matchedErrorCm = Math.abs(matchedDistanceM - trueDistanceM) * 100;

  // Fixed Threshold Leading-Edge Detector (demonstrates range-walk error + false alarm at low SNR!)
  let rawThresholdDistanceM: number | null = null;
  for (let i = 2; i < numSamples; i++) {
    if (bandpassArr[i] >= fixedThreshold) {
      // Linear crossing interpolation
      const prev = bandpassArr[i - 1];
      const frac =
        bandpassArr[i] !== prev ? (fixedThreshold - prev) / (bandpassArr[i] - prev) : 0;
      const crossIdx = i - 1 + Math.max(0, Math.min(1, frac));
      // Fixed threshold triggers on leading edge (earlier than peak), creating amplitude-dependent range walk!
      rawThresholdDistanceM = crossIdx * distStepM;
      break;
    }
  }
  const rawErrorCm =
    rawThresholdDistanceM !== null ? Math.abs(rawThresholdDistanceM - trueDistanceM) * 100 : null;

  // Constant Fraction Discriminator (CFD): triggers at fixed fraction of local peak -> compensates amplitude range walk
  let bpPeakIdx = 0;
  let bpPeakVal = -Infinity;
  for (let i = 0; i < numSamples; i++) {
    if (bandpassArr[i] > bpPeakVal) {
      bpPeakVal = bandpassArr[i];
      bpPeakIdx = i;
    }
  }
  let cfdDistanceM: number | null = null;
  if (bpPeakVal > Math.max(0.08, noiseStdAveraged * 1.8)) {
    const targetLevel = bpPeakVal * cfdFraction;
    let leadIdx = bpPeakIdx;
    while (leadIdx > 0 && bandpassArr[leadIdx] > targetLevel) {
      leadIdx--;
    }
    // Calibrated CFD adds constant fraction-to-peak offset based on known pulse width
    const offsetM = pulseSigmaM * Math.sqrt(Math.max(0, -2 * Math.log(Math.max(0.05, cfdFraction))));
    const prev = bandpassArr[leadIdx];
    const next = bandpassArr[Math.min(numSamples - 1, leadIdx + 1)];
    const frac = next !== prev ? (targetLevel - prev) / (next - prev) : 0;
    cfdDistanceM = (leadIdx + Math.max(0, Math.min(1, frac))) * distStepM + offsetM;
  }
  const cfdErrorCm =
    cfdDistanceM !== null ? Math.abs(cfdDistanceM - trueDistanceM) * 100 : null;

  // Compute empirical SNR after averaging & after matched filtering
  const averagedSnrDb = inputSnrDb + 10 * Math.log10(effAvg);
  // Matched filter processing gain = energy of pulse template over noise bandwidth
  const matchedGainDb = 10 * Math.log10(Math.max(1.5, templateEnergy));
  const matchedSnrDb = averagedSnrDb + matchedGainDb;

  const samples: DspSample[] = [];
  for (let i = 0; i < numSamples; i++) {
    const distM = i * distStepM;
    samples.push({
      distM,
      timeNs: i * timeStepNs,
      cleanSignal: cleanArr[i],
      rawSignal: rawArr[i],
      averagedSignal: avgArr[i],
      bandpassSignal: bandpassArr[i],
      matchedOutput: matchedRaw[i] / Math.max(0.1, maxMatched),
    });
  }

  return {
    samples,
    trueDistanceM,
    rawThresholdDistanceM,
    cfdDistanceM,
    matchedDistanceM,
    rawErrorCm,
    cfdErrorCm,
    matchedErrorCm,
    inputSnrDb,
    averagedSnrDb,
    matchedSnrDb,
    processingGainDb: matchedSnrDb - inputSnrDb,
  };
}
