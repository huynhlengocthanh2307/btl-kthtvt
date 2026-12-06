import React, { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { DspSample, simulateDspPipeline } from '../simulation/lidarPhysics';
import { MetricReadout, SliderControl } from './LabControls';

export const DspRecoveryLab: React.FC = () => {
  const [trueDistanceM, setTrueDistanceM] = useState<number>(78);
  const [pulseWidthNs, setPulseWidthNs] = useState<number>(12);
  const [targetReflectivity, setTargetReflectivity] = useState<number>(0.55);
  const [inputSnrDb, setInputSnrDb] = useState<number>(-1);
  const [averagingPulses, setAveragingPulses] = useState<number>(8);
  const [solarOffset, setSolarOffset] = useState<number>(0.22);
  const [fixedThreshold, setFixedThreshold] = useState<number>(0.32);
  const [cfdFraction, setCfdFraction] = useState<number>(0.5);
  const [noiseSeed, setNoiseSeed] = useState<number>(202511);

  const res = useMemo(
    () =>
      simulateDspPipeline({
        trueDistanceM,
        pulseWidthNs,
        targetReflectivity,
        inputSnrDb,
        averagingPulses,
        solarOffset,
        fixedThreshold,
        cfdFraction,
        seed: noiseSeed,
      }),
    [
      trueDistanceM,
      pulseWidthNs,
      targetReflectivity,
      inputSnrDb,
      averagingPulses,
      solarOffset,
      fixedThreshold,
      cfdFraction,
      noiseSeed,
    ]
  );

  return (
    <section className="space-y-4" aria-label="Mô phỏng xử lý tín hiệu DSP và khôi phục xung LiDAR">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Chương 6</span>
            <span aria-hidden="true">·</span>
            <span>Lọc tín hiệu, Phát hiện xung (Threshold / CFD) &amp; Matched Filter</span>
          </div>
          <h1 className="text-lg font-semibold text-slate-900 mt-0.5">
            Phòng thí nghiệm Xử lý tín hiệu DSP &amp; Khôi phục thông tin
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setNoiseSeed((s) => s + 137)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Tạo mẫu nhiễu mới
        </button>
      </div>

      {/* Main Split Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr] gap-4 items-stretch">
        {/* Left Control Column */}
        <aside className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-900 pb-1.5 border-b border-slate-100">
              1. Tín hiệu phản xạ &amp; Môi trường nhiễu
            </div>
            <SliderControl
              label="Khoảng cách mục tiêu thực (R_true)"
              value={trueDistanceM}
              min={18}
              max={130}
              step={1}
              unit="m"
              onChange={setTrueDistanceM}
            />
            <SliderControl
              label="SNR đầu vào (1 xung đơn)"
              value={inputSnrDb}
              min={-6}
              max={18}
              step={1}
              unit="dB"
              helperText="Kéo xuống dưới 0 dB để thấy xung bị chìm hoàn toàn trong nhiễu nhưng Matched Filter vẫn tìm ra."
              onChange={setInputSnrDb}
            />
            <SliderControl
              label="Độ phản xạ bề mặt mục tiêu"
              value={targetReflectivity}
              min={0.2}
              max={1.0}
              step={0.05}
              unit=""
              formatValue={(v) => `${Math.round(v * 100)}%`}
              helperText="Thay đổi độ phản xạ làm lệch thời điểm cắt ngưỡng cố định (Range Walk), nhưng CFD & Matched Filter ổn định."
              onChange={setTargetReflectivity}
            />
            <SliderControl
              label="Độ rộng xung mẫu (τ)"
              value={pulseWidthNs}
              min={6}
              max={20}
              step={1}
              unit="ns"
              onChange={setPulseWidthNs}
            />
            <SliderControl
              label="Mức nền DC ánh sáng mặt trời"
              value={solarOffset}
              min={0}
              max={0.5}
              step={0.02}
              unit="V"
              formatValue={(v) => v.toFixed(2)}
              onChange={setSolarOffset}
            />
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-900 pb-1.5 border-b border-slate-100">
              2. Khối lọc &amp; Thuật toán phát hiện (Mục 6.1–6.2)
            </div>
            <SliderControl
              label="Trung bình đa xung (Multi-pulse Averaging)"
              value={averagingPulses}
              min={1}
              max={64}
              step={1}
              unit="xung"
              helperText={`Cải thiện SNR lý thuyết: +${(10 * Math.log10(averagingPulses)).toFixed(1)} dB`}
              onChange={setAveragingPulses}
            />
            <SliderControl
              label="Ngưỡng phát hiện cố định (Fixed Threshold)"
              value={fixedThreshold}
              min={0.12}
              max={0.85}
              step={0.02}
              unit="V"
              formatValue={(v) => v.toFixed(2)}
              onChange={setFixedThreshold}
            />
            <SliderControl
              label="Tỉ lệ CFD (Constant Fraction Discriminator)"
              value={cfdFraction}
              min={0.3}
              max={0.7}
              step={0.05}
              unit=""
              formatValue={(v) => `${Math.round(v * 100)}% đỉnh`}
              onChange={setCfdFraction}
            />
          </div>
        </aside>

        {/* Right 3-Stage DSP Oscilloscope Stack */}
        <div className="space-y-4">
          <div className="bg-[#090F1D] border border-slate-800 rounded-xl p-4 space-y-4">
            {/* Stage 1: Raw vs Multi-pulse Averaging */}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-200">
                  Tầng 1: Tín hiệu thô (1 xung) và Lọc trung bình {averagingPulses} xung
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  SNR: {res.inputSnrDb.toFixed(1)} dB → {res.averagedSnrDb.toFixed(1)} dB
                </span>
              </div>
              <DspTraceSvg
                samples={res.samples}
                trueDistanceM={res.trueDistanceM}
                series={[
                  { key: 'rawSignal', color: 'rgba(148,163,184,0.42)', width: 1.1, label: 'Thô (1 xung)' },
                  { key: 'averagedSignal', color: '#38BDF8', width: 1.8, label: `Trung bình ${averagingPulses} xung` },
                ]}
                yMin={-0.6}
                yMax={1.6}
              />
            </div>

            {/* Stage 2: Bandpass + Fixed Threshold vs CFD */}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-200">
                  Tầng 2: Lọc thông dải (Khử nền DC) &amp; So sánh Ngưỡng cố định vs CFD
                </span>
                <span className="font-mono text-[11px] text-amber-300">
                  Threshold = {fixedThreshold.toFixed(2)} V · CFD = {Math.round(cfdFraction * 100)}%
                </span>
              </div>
              <DspTraceSvg
                samples={res.samples}
                trueDistanceM={res.trueDistanceM}
                series={[
                  { key: 'cleanSignal', color: 'rgba(52,211,153,0.45)', width: 1.2, dashed: true, label: 'Xung lý tưởng' },
                  { key: 'bandpassSignal', color: '#FBBF24', width: 1.9, label: 'Sau lọc Bandpass' },
                ]}
                thresholdY={fixedThreshold}
                markerA={
                  res.rawThresholdDistanceM !== null
                    ? { distM: res.rawThresholdDistanceM, color: '#FB7185', label: 'Th' }
                    : undefined
                }
                markerB={
                  res.cfdDistanceM !== null
                    ? { distM: res.cfdDistanceM, color: '#34D399', label: 'CFD' }
                    : undefined
                }
                yMin={-0.45}
                yMax={1.25}
              />
            </div>

            {/* Stage 3: Matched Filter / Cross-Correlation */}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-200">
                  Tầng 3: Đầu ra Matched Filter (Tương quan chéo với xung mẫu h[n])
                </span>
                <span className="font-mono text-[11px] text-emerald-400">
                  Đỉnh tương quan tại R̂ = {res.matchedDistanceM.toFixed(2)} m (Gain +{res.processingGainDb.toFixed(1)} dB)
                </span>
              </div>
              <DspTraceSvg
                samples={res.samples}
                trueDistanceM={res.trueDistanceM}
                series={[
                  { key: 'matchedOutput', color: '#34D399', width: 2.2, label: 'Cross-Correlation y[n]' },
                ]}
                markerB={{ distM: res.matchedDistanceM, color: '#34D399', label: 'Peak' }}
                yMin={-0.35}
                yMax={1.15}
              />
            </div>
          </div>

          {/* Comparative Accuracy Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetricReadout
              label="Khoảng cách thực (Ground Truth)"
              value={res.trueDistanceM.toFixed(2)}
              unit="m"
              subtext={`SNR đầu vào: ${res.inputSnrDb.toFixed(1)} dB`}
            />
            <MetricReadout
              label="Ngưỡng cố định (Threshold)"
              value={res.rawThresholdDistanceM !== null ? res.rawThresholdDistanceM.toFixed(2) : 'Mất xung'}
              unit={res.rawThresholdDistanceM !== null ? 'm' : ''}
              subtext={
                res.rawErrorCm !== null
                  ? `Sai số: ${res.rawErrorCm.toFixed(1)} cm`
                  : '✖ Không vượt ngưỡng'
              }
              tone={
                res.rawErrorCm === null || res.rawErrorCm > 180
                  ? 'critical'
                  : res.rawErrorCm > 60
                    ? 'warning'
                    : 'nominal'
              }
            />
            <MetricReadout
              label="Bộ tách tỉ lệ hằng số (CFD)"
              value={res.cfdDistanceM !== null ? res.cfdDistanceM.toFixed(2) : 'Mất xung'}
              unit={res.cfdDistanceM !== null ? 'm' : ''}
              subtext={
                res.cfdErrorCm !== null
                  ? `Sai số: ${res.cfdErrorCm.toFixed(1)} cm`
                  : '✖ Nhiễu quá lớn'
              }
              tone={
                res.cfdErrorCm === null || res.cfdErrorCm > 150
                  ? 'critical'
                  : res.cfdErrorCm > 50
                    ? 'warning'
                    : 'nominal'
              }
            />
            <MetricReadout
              label="Matched Filter (Tối ưu SNR)"
              value={res.matchedDistanceM.toFixed(2)}
              unit="m"
              subtext={`● Sai số ${res.matchedErrorCm.toFixed(1)} cm · SNR ${res.matchedSnrDb.toFixed(1)} dB`}
              tone={res.matchedErrorCm < 80 ? 'nominal' : 'warning'}
            />
          </div>
        </div>
      </div>
    </section>
  );
};

interface TraceSeries {
  key: keyof Pick<
    DspSample,
    'cleanSignal' | 'rawSignal' | 'averagedSignal' | 'bandpassSignal' | 'matchedOutput'
  >;
  color: string;
  width: number;
  dashed?: boolean;
  label: string;
}

const DspTraceSvg: React.FC<{
  samples: DspSample[];
  trueDistanceM: number;
  series: TraceSeries[];
  yMin: number;
  yMax: number;
  thresholdY?: number;
  markerA?: { distM: number; color: string; label: string };
  markerB?: { distM: number; color: string; label: string };
}> = ({ samples, trueDistanceM, series, yMin, yMax, thresholdY, markerA, markerB }) => {
  const maxDist = 150;
  const toX = (d: number) => 36 + (d / maxDist) * 896;
  const toY = (v: number) => {
    const clamped = Math.max(yMin, Math.min(yMax, v));
    return 112 - ((clamped - yMin) / (yMax - yMin)) * 90;
  };

  const zeroY = toY(0);
  const trueX = toX(trueDistanceM);

  return (
    <svg viewBox="0 0 960 132" className="w-full h-32 bg-slate-950/75 rounded-lg border border-slate-800">
      {/* Zero baseline */}
      <line x1="36" y1={zeroY} x2="932" y2={zeroY} stroke="#1E293B" strokeWidth="1" />

      {/* Ground truth vertical guide */}
      <line x1={trueX} y1="14" x2={trueX} y2="114" stroke="rgba(148,163,184,0.45)" strokeDasharray="3 3" />

      {/* Threshold horizontal line if provided */}
      {thresholdY !== undefined && (
        <line
          x1="36"
          y1={toY(thresholdY)}
          x2="932"
          y2={toY(thresholdY)}
          stroke="#FB7185"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
      )}

      {/* Waveform traces */}
      {series.map((s) => {
        const path = samples
          .map(
            (pt, i) =>
              `${i === 0 ? 'M' : 'L'} ${toX(pt.distM).toFixed(1)} ${toY(pt[s.key]).toFixed(1)}`
          )
          .join(' ');
        return (
          <path
            key={s.key}
            d={path}
            fill="none"
            stroke={s.color}
            strokeWidth={s.width}
            strokeDasharray={s.dashed ? '4 3' : undefined}
          />
        );
      })}

      {/* Detected Peak Markers */}
      {markerA && (
        <g>
          <line x1={toX(markerA.distM)} y1="18" x2={toX(markerA.distM)} y2="112" stroke={markerA.color} strokeWidth="1.4" />
          <text x={toX(markerA.distM) + 5} y="26" fill={markerA.color} fontSize="10" fontFamily="IBM Plex Mono">
            {markerA.label}:{markerA.distM.toFixed(1)}m
          </text>
        </g>
      )}
      {markerB && (
        <g>
          <line x1={toX(markerB.distM)} y1="18" x2={toX(markerB.distM)} y2="112" stroke={markerB.color} strokeWidth="1.6" />
          <text x={toX(markerB.distM) + 5} y="40" fill={markerB.color} fontSize="10" fontFamily="IBM Plex Mono">
            {markerB.label}:{markerB.distM.toFixed(1)}m
          </text>
        </g>
      )}

      {/* X axis ticks */}
      {[0, 30, 60, 90, 120, 150].map((d) => (
        <text key={d} x={toX(d)} y="126" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="IBM Plex Mono">
          {d}m
        </text>
      ))}

      {/* Inline series legend */}
      {series.map((s, idx) => (
        <text
          key={s.key}
          x={44 + idx * 175}
          y="14"
          fill={s.color === 'rgba(148,163,184,0.42)' ? '#94A3B8' : s.color}
          fontSize="10"
        >
          — {s.label}
        </text>
      ))}
    </svg>
  );
};
