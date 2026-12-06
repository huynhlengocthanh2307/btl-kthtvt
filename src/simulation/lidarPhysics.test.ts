import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPEED_OF_LIGHT,
  calculateToF,
  calculateFMCW,
  calculateCoherentInterference,
  calculateChannelLink,
  calculatePhysicalLimits,
  simulateDspPipeline,
} from './lidarPhysics';
import { castLidarRay, createScenarioObjects } from './spatialScenes';

test('ToF round-trip time and range resolution follow d = c*dt/2', () => {
  const res = calculateToF(150, 10, 100);
  // 2 * 150 / 299792458 ≈ 1000.69 ns
  assert.ok(Math.abs(res.roundTripNs - 1000.69) < 0.2);
  // Delta R = c * 10ns / 2 ≈ 1.499 m
  assert.ok(Math.abs(res.rangeResolutionM - 1.499) < 0.01);
  assert.equal(res.inBlindZone, false);
  assert.equal(calculateToF(0.3, 5).inBlindZone, true);
});

test('FMCW accurately recovers both range and Doppler velocity simultaneously', () => {
  const res = calculateFMCW({
    distanceM: 60,
    velocityMs: 12,
    bandwidthGhz: 2.0,
    chirpDurationUs: 20,
    wavelengthNm: 1550,
  });

  // alpha = 2e9 / 20e-6 = 1e14 Hz/s = 100 THz/s
  assert.ok(Math.abs(res.chirpRateThzPerS - 100) < 0.01);
  // f_d = 2 * 12 / 1550e-9 ≈ 15.484 MHz
  assert.ok(Math.abs(res.dopplerShiftMhz - 15.484) < 0.05);
  assert.ok(Math.abs(res.recoveredDistanceM - 60) < 0.05);
  assert.ok(Math.abs(res.recoveredVelocityMs - 12) < 0.05);
  assert.ok(res.spectrum.length > 50);
});

test('Coherent heterodyne mixing produces non-zero beat photocurrent and positive SNR gain', () => {
  const res = calculateCoherentInterference({
    mode: 'heterodyne',
    phaseOffsetDeg: 30,
    rxAmplitude: 0.2,
    loAmplitude: 1.2,
    ifFreqCycles: 3,
  });
  assert.ok(res.photocurrentPeak > 0.4);
  assert.ok(res.snrGainDb > 10);
});

test('LiDAR Channel Equation: 1550nm outperforms 905nm in fog and SPAD beats PIN', () => {
  const base = {
    txPowerW: 40,
    receiverAreaCm2: 12,
    targetReflectivity: 0.5,
    targetCrossSectionM2: 2.0,
    targetModel: 'extended' as const,
    systemEfficiency: 0.65,
    weather: 'fog' as const,
    solarIrradianceWm2: 800,
    opticalFilterNm: 10,
    interferenceActive: false,
    distanceM: 80,
  };

  const nm905Pin = calculateChannelLink({ ...base, wavelengthNm: 905, detector: 'PIN' });
  const nm1550Spad = calculateChannelLink({ ...base, wavelengthNm: 1550, detector: 'SPAD' });

  assert.ok(nm1550Spad.atmTransmittanceAtR > nm905Pin.atmTransmittanceAtR);
  assert.ok(nm1550Spad.snrAtRDb > nm905Pin.snrAtRDb);
  assert.ok(nm1550Spad.maxDetectableRangeM > nm905Pin.maxDetectableRangeM);

  // Verify point-target 1/R^4 falls off faster than extended 1/R^2
  const ext = calculateChannelLink({ ...base, weather: 'clear', wavelengthNm: 1550, detector: 'APD', targetModel: 'extended' });
  const pt = calculateChannelLink({ ...base, weather: 'clear', wavelengthNm: 1550, detector: 'APD', targetModel: 'point' });
  assert.ok(pt.rxPowerAtRW < ext.rxPowerAtRW);
});

test('4 Physical Limits compute R_max, Delta R, D_beam, and Blind Zone accurately', () => {
  const res = calculatePhysicalLimits({
    prfKhz: 1000, // 1 MHz -> R_max ≈ 149.9 m
    pulseWidthNs: 10, // Delta R ≈ 1.50 m
    beamDivergenceMrad: 2.0, // at 100 m -> 0.20 m
    targetDistanceM: 180, // > R_max -> ambiguous!
    twoTargetSpacingM: 1.0, // < 1.50 m -> unresolved!
    targetWidthM: 0.15, // < 0.36 m -> spills over!
  });

  assert.ok(Math.abs(res.unambiguousRangeM - SPEED_OF_LIGHT / 2e6) < 0.1);
  assert.equal(res.isRangeAmbiguous, true);
  assert.equal(res.canResolveTwoTargets, false);
  assert.equal(res.beamSpillsOverTarget, true);
  assert.equal(res.inBlindZone, false);
});

test('DSP Matched Filter recovers pulse accurately even at negative input SNR', () => {
  const res = simulateDspPipeline({
    trueDistanceM: 75,
    pulseWidthNs: 12,
    targetReflectivity: 0.65,
    inputSnrDb: -3,
    averagingPulses: 8,
    solarOffset: 0.25,
    fixedThreshold: 0.4,
    cfdFraction: 0.5,
    seed: 12345,
  });

  assert.ok(res.matchedSnrDb > res.inputSnrDb + 8);
  assert.ok(res.matchedErrorCm < 120, `Expected < 120 cm error, got ${res.matchedErrorCm} cm`);
});

test('Archaeology scene multi-return raycast penetrates forest canopy to reveal hidden Mayan pyramid', () => {
  const objects = createScenarioObjects('archaeology');
  const hits = castLidarRay({
    angleRad: 0, // Straight ahead through canopy into pyramid
    maxRangeM: 65,
    objects,
    wavelengthNm: 1550,
    weather: 'clear',
    detector: 'SPAD',
    measurementMode: 'tof',
    solarIrradianceWm2: 400,
    interferenceActive: false,
    randomVal: 0.5,
  });

  assert.equal(hits.length, 2, 'Expected 2 returns (canopy 1st return + pyramid 2nd return)');
  assert.equal(hits[0].objectKind, 'canopy');
  assert.equal(hits[0].returnIndex, 1);
  assert.equal(hits[1].objectKind, 'pyramid');
  assert.equal(hits[1].returnIndex, 2);
});

test('FMCW rejects cross-LiDAR ghost points while ToF is susceptible', () => {
  const objects = createScenarioObjects('autonomous');
  const tofHits = castLidarRay({
    angleRad: 0.9,
    maxRangeM: 70,
    objects,
    wavelengthNm: 905,
    weather: 'clear',
    detector: 'APD',
    measurementMode: 'tof',
    solarIrradianceWm2: 300,
    interferenceActive: true,
    randomVal: 0.02, // triggers ghost injection in ToF
  });
  const fmcwHits = castLidarRay({
    angleRad: 0.9,
    maxRangeM: 70,
    objects,
    wavelengthNm: 1550,
    weather: 'clear',
    detector: 'APD',
    measurementMode: 'fmcw',
    solarIrradianceWm2: 300,
    interferenceActive: true,
    randomVal: 0.02,
  });

  assert.ok(tofHits.some((h) => h.isGhost));
  assert.equal(fmcwHits.some((h) => h.isGhost), false);
});
