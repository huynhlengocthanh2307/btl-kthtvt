import React, { useMemo, useState } from 'react';
import {
  DetectorType,
  TargetModelType,
  WavelengthNm,
  WeatherType,
  calculateChannelLink,
  calculatePhysicalLimits,
} from '../simulation/lidarPhysics';
import { MetricReadout, SegmentedControl, SliderControl } from './LabControls';

export const ChannelLimitsLab: React.FC = () => {
  // Section 4.1 & 4.2: LiDAR Equation & Noise
  const [txPowerW, setTxPowerW] = useState<number>(60);
  const [wavelengthNm, setWavelengthNm] = useState<WavelengthNm>(1550);
  const [receiverAreaCm2, setReceiverAreaCm2] = useState<number>(15);
  const [targetModel, setTargetModel] = useState<TargetModelType>('extended');
  const [targetReflectivity, setTargetReflectivity] = useState<number>(0.45);
  const [targetCrossSectionM2, setTargetCrossSectionM2] = useState<number>(2.5);
  const [weather, setWeather] = useState<WeatherType>('clear');
  const [solarWm2, setSolarWm2] = useState<number>(450);
  const [opticalFilterNm, setOpticalFilterNm] = useState<number>(4);
  const [detector, setDetector] = useState<DetectorType>('APD');
  const [interferenceActive, setInterferenceActive] = useState<boolean>(false);
  const [probeDistanceM, setProbeDistanceM] = useState<number>(60);

  // Section 4.3.2: 4 Physical Limits
  const [prfKhz, setPrfKhz] = useState<number>(800);
  const [pulseWidthNs, setPulseWidthNs] = useState<number>(10);
  const [twoTargetSpacingM, setTwoTargetSpacingM] = useState<number>(1.8);
  const [beamDivergenceMrad, setBeamDivergenceMrad] = useState<number>(2.0);
  const [targetWidthM, setTargetWidthM] = useState<number>(0.3);
  const [limitTestDistanceM, setLimitTestDistanceM] = useState<number>(120);

  const channelRes = useMemo(
    () =>
      calculateChannelLink({
        txPowerW,
        wavelengthNm,
        receiverAreaCm2,
        targetReflectivity,
        targetCrossSectionM2,
        targetModel,
        systemEfficiency: 0.65,
        weather,
        solarIrradianceWm2: solarWm2,
        opticalFilterNm,
        detector,
        interferenceActive,
        distanceM: probeDistanceM,
      }),
    [
      txPowerW,
      wavelengthNm,
      receiverAreaCm2,
      targetReflectivity,
      targetCrossSectionM2,
      targetModel,
      weather,
      solarWm2,
      opticalFilterNm,
      detector,
      interferenceActive,
      probeDistanceM,
    ]
  );

  // Also compute alternate wavelength curve for direct side-by-side comparison on chart!
  const compareWavelength: WavelengthNm = wavelengthNm === 1550 ? 905 : 1550;
  const compareRes = useMemo(
    () =>
      calculateChannelLink({
        txPowerW: compareWavelength === 905 ? Math.min(txPowerW, 25) : txPowerW,
        wavelengthNm: compareWavelength,
        receiverAreaCm2,
        targetReflectivity,
        targetCrossSectionM2,
        targetModel,
        systemEfficiency: 0.65,
        weather,
        solarIrradianceWm2: solarWm2,
        opticalFilterNm,
        detector,
        interferenceActive,
        distanceM: probeDistanceM,
      }),
    [
      txPowerW,
      compareWavelength,
      receiverAreaCm2,
      targetReflectivity,
      targetCrossSectionM2,
      targetModel,
      weather,
      solarWm2,
      opticalFilterNm,
      detector,
      interferenceActive,
      probeDistanceM,
    ]
  );

  const limitsRes = useMemo(
    () =>
      calculatePhysicalLimits({
        prfKhz,
        pulseWidthNs,
        beamDivergenceMrad,
        targetDistanceM: limitTestDistanceM,
        twoTargetSpacingM,
        targetWidthM,
      }),
    [prfKhz, pulseWidthNs, beamDivergenceMrad, limitTestDistanceM, twoTargetSpacingM, targetWidthM]
  );

  const totalNoise = Math.max(1e-13, channelRes.totalNoiseW);
  const noiseShares = [
    { label: 'Nhiễu nền mặt trời', val: (channelRes.solarNoiseW / totalNoise) * 100, color: 'bg-amber-500' },
    { label: 'Nhiễu hạt (Shot)', val: (channelRes.shotNoiseW / totalNoise) * 100, color: 'bg-sky-500' },
    { label: 'Nhiễu nhiệt (Thermal)', val: (channelRes.thermalNoiseW / totalNoise) * 100, color: 'bg-slate-500' },
    { label: 'Nhiễu giao thoa', val: (channelRes.interferenceNoiseW / totalNoise) * 100, color: 'bg-rose-500' },
  ];

  return (
    <section className="space-y-5" aria-label="Mô phỏng phương trình kênh truyền, nhiễu và 4 giới hạn đo LiDAR">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Chương 4</span>
            <span aria-hidden="true">·</span>
            <span>Suy hao kênh truyền, Phân loại nhiễu &amp; 4 Giới hạn vật lý cơ bản</span>
          </div>
          <h1 className="text-lg font-semibold text-slate-900 mt-0.5">
            Phương trình LiDAR &amp; Các Giới Hạn Đo Vật Lý
          </h1>
        </div>
        <div className="font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 whitespace-nowrap">
          {targetModel === 'point'
            ? 'P_r = P_t · (σ · A_r) / (4πR⁴) · η_sys · η_atm'
            : 'P_r = P_t · (ρ · A_r) / (πR²) · η_sys · η_atm'}
        </div>
      </div>

      {/* Part A: LiDAR Channel Equation & Noise Lab */}
      <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr] gap-4 items-stretch">
        <aside className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
          <div className="text-xs font-semibold text-slate-900 pb-2 border-b border-slate-100">
            Thông số kênh truyền &amp; nhiễu (Mục 4.1–4.2)
          </div>

          <SegmentedControl
            label="Mô hình suy hao theo khoảng cách"
            value={targetModel}
            onChange={setTargetModel}
            columns={2}
            options={[
              { value: 'extended', label: 'Mục tiêu lớn (1/R²)' },
              { value: 'point', label: 'Mục tiêu nhỏ (1/R⁴)' },
            ]}
          />

          <SegmentedControl
            label="Bước sóng cửa sổ khí quyển"
            value={String(wavelengthNm) as '905' | '1550'}
            onChange={(v) => setWavelengthNm(Number(v) as WavelengthNm)}
            columns={2}
            options={[
              { value: '905', label: '905 nm (Si)' },
              { value: '1550', label: '1550 nm (InGaAs)' },
            ]}
          />

          <SegmentedControl
            label="Thời tiết & Tán xạ khí quyển"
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
            label="Công suất phát đỉnh (P_t)"
            value={txPowerW}
            min={5}
            max={200}
            step={5}
            unit="W"
            helperText={
              wavelengthNm === 905 && txPowerW > 30
                ? 'Lưu ý: 905 nm thường bị giới hạn công suất để an toàn mắt.'
                : '1550 nm cho phép công suất cao hơn 40–100× vẫn an toàn mắt.'
            }
            onChange={setTxPowerW}
          />

          {targetModel === 'extended' ? (
            <SliderControl
              label="Hệ số phản xạ mục tiêu (ρ)"
              value={targetReflectivity}
              min={0.05}
              max={0.95}
              step={0.05}
              unit=""
              formatValue={(v) => `${Math.round(v * 100)}%`}
              onChange={setTargetReflectivity}
            />
          ) : (
            <SliderControl
              label="Tiết diện phản xạ hiệu dụng (σ)"
              value={targetCrossSectionM2}
              min={0.2}
              max={10}
              step={0.2}
              unit="m²"
              formatValue={(v) => v.toFixed(1)}
              onChange={setTargetCrossSectionM2}
            />
          )}

          <SliderControl
            label="Khẩu độ thu quang học (A_r)"
            value={receiverAreaCm2}
            min={2}
            max={50}
            step={1}
            unit="cm²"
            onChange={setReceiverAreaCm2}
          />

          <SliderControl
            label="Khoảng cách khảo sát (R)"
            value={probeDistanceM}
            min={5}
            max={280}
            step={5}
            unit="m"
            onChange={setProbeDistanceM}
          />

          <div className="pt-2 border-t border-slate-100 space-y-3">
            <SegmentedControl
              label="Đầu thu quang (Detector)"
              value={detector}
              onChange={setDetector}
              columns={3}
              options={[
                { value: 'PIN', label: 'PIN' },
                { value: 'APD', label: 'APD' },
                { value: 'SPAD', label: 'SPAD' },
              ]}
            />
            <SliderControl
              label="Bức xạ nền mặt trời"
              value={solarWm2}
              min={0}
              max={1000}
              step={50}
              unit="W/m²"
              onChange={setSolarWm2}
            />
            <SliderControl
              label="Băng thông bộ lọc quang học"
              value={opticalFilterNm}
              min={1}
              max={50}
              step={1}
              unit="nm"
              helperText="Lọc hẹp (1–10 nm) chặn ánh sáng mặt trời và đèn đường."
              onChange={setOpticalFilterNm}
            />
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={interferenceActive}
                onChange={(e) => setInterferenceActive(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-600"
              />
              <span>Bật nhiễu giao thoa từ hệ thống LiDAR lân cận</span>
            </label>
          </div>
        </aside>

        {/* Right Channel SNR Chart & Noise Breakdown */}
        <div className="space-y-4">
          <div className="bg-[#090F1D] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-200">
                Đường cong tỉ số tín hiệu trên nhiễu SNR (dB) theo khoảng cách R
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                Ngưỡng phát hiện tin cậy: 10 dB · β = {channelRes.extinctionCoeffPerKm.toFixed(2)} km⁻¹
              </span>
            </div>

            <ChannelSnrSvg
              primaryCurve={channelRes.curve}
              compareCurve={compareRes.curve}
              primaryWavelength={wavelengthNm}
              compareWavelength={compareWavelength}
              probeDistanceM={probeDistanceM}
              probeSnrDb={channelRes.snrAtRDb}
            />

            <p className="text-xs text-slate-300 bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2">
              <strong className="text-sky-300 font-medium">Cơ chế suy hao hiện tại:</strong>{' '}
              {channelRes.scatteringMechanism}
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetricReadout
              label={`SNR tại R = ${probeDistanceM} m`}
              value={channelRes.snrAtRDb.toFixed(1)}
              unit="dB"
              subtext={
                channelRes.snrAtRDb >= 10 ? '● Phát hiện tin cậy (≥ 10 dB)' : '✖ Dưới ngưỡng phát hiện'
              }
              tone={channelRes.snrAtRDb >= 10 ? 'nominal' : 'critical'}
            />
            <MetricReadout
              label="Tầm đo cực đại (SNR ≥ 10 dB)"
              value={String(channelRes.maxDetectableRangeM)}
              unit="m"
              subtext={`So với ${compareWavelength} nm: ${compareRes.maxDetectableRangeM} m`}
            />
            <MetricReadout
              label="Công suất thu (P_r)"
              value={channelRes.rxPowerAtRDbm.toFixed(1)}
              unit="dBm"
              subtext={`η_atm = ${(channelRes.atmTransmittanceAtR * 100).toFixed(1)}%`}
            />
            <MetricReadout
              label="Hệ số truyền khí quyển"
              value={(channelRes.atmTransmittanceAtR * 100).toFixed(1)}
              unit="%"
              subtext={`2 chiều (e⁻²ᵝᴿ)`}
              tone={channelRes.atmTransmittanceAtR > 0.5 ? 'nominal' : 'warning'}
            />
          </div>

          {/* Noise Budget Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900">Phân bố nguồn nhiễu tổng tại bộ thu (Mục 4.2)</span>
              <span className="font-mono text-slate-500">
                Tổng nhiễu: {(channelRes.totalNoiseW * 1e9).toFixed(2)} nW
              </span>
            </div>
            <div className="w-full h-3 rounded-full overflow-hidden bg-slate-100 flex">
              {noiseShares.map((ns) => (
                <div
                  key={ns.label}
                  style={{ width: `${Math.max(0, ns.val)}%` }}
                  className={`${ns.color} transition-all duration-150`}
                  title={`${ns.label}: ${ns.val.toFixed(1)}%`}
                />
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-600">
              {noiseShares.map((ns) => (
                <div key={ns.label} className="flex items-center justify-between gap-1 font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1.5 font-sans truncate">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${ns.color}`} />
                    {ns.label}
                  </span>
                  <span className="font-semibold text-slate-800">{ns.val.toFixed(0)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Part B: 4 Fundamental Physical Limits (Section 4.3.2) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Thí nghiệm tương tác 4 giới hạn vật lý cơ bản trong LiDAR (Mục 4.3.2)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kéo từng thanh trượt để trực tiếp kiểm chứng khi hệ thống vượt ngưỡng vật lý
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Limit 1: Unambiguous Range */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/40">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">a. Khoảng cách không mơ hồ</h3>
              <span className="font-mono text-xs text-slate-600">R_max = c / (2 · f_rep)</span>
            </div>
            <SliderControl
              label="Tần số lặp xung (f_rep)"
              value={prfKhz}
              min={200}
              max={2500}
              step={50}
              unit="kHz"
              onChange={setPrfKhz}
            />
            <SliderControl
              label="Khoảng cách mục tiêu thử nghiệm (R)"
              value={limitTestDistanceM}
              min={0.2}
              max={300}
              step={0.2}
              unit="m"
              formatValue={(v) => v.toFixed(1)}
              onChange={setLimitTestDistanceM}
            />
            <div className="p-3 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="text-slate-500">R_max không mơ hồ</div>
                <div className="font-mono tabular-nums text-base font-semibold text-slate-900">
                  {limitsRes.unambiguousRangeM.toFixed(1)} m
                </div>
              </div>
              <div className="text-right">
                {limitsRes.isRangeAmbiguous ? (
                  <>
                    <div className="font-semibold text-rose-700">✖ Mơ hồ khoảng cách!</div>
                    <div className="font-mono text-slate-600">
                      Báo nhầm: {limitsRes.apparentAmbiguousDistanceM.toFixed(1)} m
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-semibold text-emerald-700">● Không mơ hồ</div>
                    <div className="font-mono text-slate-600">Đo đúng {limitTestDistanceM.toFixed(1)} m</div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Limit 2: Range Resolution (Two-target echo merger) */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/40">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">b. Độ phân giải khoảng cách</h3>
              <span className="font-mono text-xs text-slate-600">ΔR = (c · τ) / 2</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <SliderControl
                label="Độ rộng xung (τ)"
                value={pulseWidthNs}
                min={2}
                max={24}
                step={1}
                unit="ns"
                onChange={setPulseWidthNs}
              />
              <SliderControl
                label="Khoảng cách 2 vật (Δd)"
                value={twoTargetSpacingM}
                min={0.3}
                max={4.5}
                step={0.1}
                unit="m"
                formatValue={(v) => v.toFixed(1)}
                onChange={setTwoTargetSpacingM}
              />
            </div>

            <TwoTargetResolutionSvg
              waveform={limitsRes.twoTargetWaveform}
              canResolve={limitsRes.canResolveTwoTargets}
              rangeResolutionM={limitsRes.rangeResolutionM}
            />
          </div>

          {/* Limit 3: Angular Resolution & Beam Divergence */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/40">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">c. Độ phân giải góc &amp; phân kỳ tia</h3>
              <span className="font-mono text-xs text-slate-600">D_beam ≈ R · θ</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <SliderControl
                label="Góc phân kỳ tia (θ)"
                value={beamDivergenceMrad}
                min={0.5}
                max={6.0}
                step={0.1}
                unit="mrad"
                formatValue={(v) => v.toFixed(1)}
                onChange={setBeamDivergenceMrad}
              />
              <SliderControl
                label="Bề rộng vật thể"
                value={targetWidthM}
                min={0.1}
                max={1.0}
                step={0.05}
                unit="m"
                formatValue={(v) => v.toFixed(2)}
                onChange={setTargetWidthM}
              />
            </div>

            <div className="p-3 rounded-lg bg-[#090F1D] border border-slate-800 flex items-center justify-between gap-4">
              <svg viewBox="0 0 220 68" className="w-44 h-16 shrink-0">
                <polygon
                  points={`10,34 195,${Math.max(4, 34 - Math.min(28, limitsRes.beamDiameterAtRM * 40))} 195,${Math.min(64, 34 + Math.min(28, limitsRes.beamDiameterAtRM * 40))}`}
                  fill="rgba(56,189,248,0.22)"
                  stroke="#38BDF8"
                  strokeWidth="1.2"
                />
                <line
                  x1="195"
                  y1={Math.max(4, 34 - Math.min(28, targetWidthM * 40))}
                  x2="195"
                  y2={Math.min(64, 34 + Math.min(28, targetWidthM * 40))}
                  stroke={limitsRes.beamSpillsOverTarget ? '#FB7185' : '#34D399'}
                  strokeWidth="4"
                />
                <circle cx="10" cy="34" r="3.5" fill="#38BDF8" />
              </svg>
              <div className="text-xs text-right space-y-1">
                <div className="font-mono tabular-nums text-slate-200 font-semibold">
                  D_beam = {(limitsRes.beamDiameterAtRM * 100).toFixed(1)} cm
                </div>
                <div className="text-slate-400">Tại R = {limitTestDistanceM.toFixed(1)} m</div>
                <div className={limitsRes.beamSpillsOverTarget ? 'text-rose-400 font-medium' : 'text-emerald-400 font-medium'}>
                  {limitsRes.beamSpillsOverTarget
                    ? '▲ Năng lượng tràn viền (Mờ cạnh)'
                    : '● Chùm tia gọn trong vật thể'}
                </div>
              </div>
            </div>
          </div>

          {/* Limit 4: Blind Zone (< 0.5 m) */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/40 flex flex-col justify-between">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">d. Vùng mù gần (Blind Zone)</h3>
              <span className="font-mono text-xs text-slate-600">R &lt; 0.5 m</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Khi vừa phát xung công suất cao, tán xạ ánh sáng ngay trên thấu kính và vỏ bảo vệ làm đầu thu APD/SPAD bị lóa (bão hòa) trong thời gian phục hồi ngắn — khiến LiDAR xung không thể đo vật quá gần dưới 0.5 m.
            </p>
            <div className="p-3 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="text-slate-500">Trạng thái tại R = {limitTestDistanceM.toFixed(1)} m</div>
                <div
                  className={`font-semibold mt-0.5 ${
                    limitsRes.inBlindZone ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {limitsRes.inBlindZone
                    ? '✖ TRONG VÙNG MÙ — Bộ thu bão hòa!'
                    : '● Ngoài vùng mù — Bộ thu sẵn sàng'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLimitTestDistanceM(limitsRes.inBlindZone ? 60 : 0.3)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 whitespace-nowrap shrink-0"
              >
                {limitsRes.inBlindZone ? 'Đưa vật ra 60 m' : 'Thử vật tại 0.3 m'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

const ChannelSnrSvg: React.FC<{
  primaryCurve: { distanceM: number; snrDb: number }[];
  compareCurve: { distanceM: number; snrDb: number }[];
  primaryWavelength: WavelengthNm;
  compareWavelength: WavelengthNm;
  probeDistanceM: number;
  probeSnrDb: number;
}> = ({ primaryCurve, compareCurve, primaryWavelength, compareWavelength, probeDistanceM, probeSnrDb }) => {
  const minSnr = -10;
  const maxSnr = 60;
  const toX = (r: number) => 56 + (r / 300) * 880;
  const toY = (snr: number) => {
    const clamped = Math.max(minSnr, Math.min(maxSnr, snr));
    return 184 - ((clamped - minSnr) / (maxSnr - minSnr)) * 154;
  };

  const buildPath = (curve: { distanceM: number; snrDb: number }[]) =>
    curve
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(pt.distanceM).toFixed(1)} ${toY(pt.snrDb).toFixed(1)}`)
      .join(' ');

  const threshY = toY(10);
  const probeX = toX(probeDistanceM);
  const probeY = toY(probeSnrDb);

  return (
    <svg viewBox="0 0 960 212" className="w-full h-52 bg-slate-950/75 rounded-lg border border-slate-800">
      {[-10, 10, 30, 50].map((v) => (
        <g key={v}>
          <line x1="56" y1={toY(v)} x2="936" y2={toY(v)} stroke="#1E293B" strokeWidth="1" />
          <text x="48" y={toY(v) + 3} textAnchor="end" fill="#64748B" fontSize="10" fontFamily="IBM Plex Mono">
            {v}dB
          </text>
        </g>
      ))}
      <line x1="56" y1="22" x2="56" y2="186" stroke="#334155" strokeWidth="1" />

      {/* 10 dB Detection Threshold */}
      <line x1="56" y1={threshY} x2="936" y2={threshY} stroke="#F59E0B" strokeWidth="1.3" strokeDasharray="5 4" />
      <text x="932" y={threshY - 6} textAnchor="end" fill="#FBBF24" fontSize="10" fontFamily="IBM Plex Mono">
        Ngưỡng SNR = 10 dB
      </text>

      {/* Compare Wavelength Curve */}
      <path d={buildPath(compareCurve)} fill="none" stroke="#64748B" strokeWidth="1.8" strokeDasharray="5 4" />
      {/* Primary Active Curve */}
      <path d={buildPath(primaryCurve)} fill="none" stroke="#38BDF8" strokeWidth="2.6" />

      {/* Current Probe Marker */}
      <line x1={probeX} y1="26" x2={probeX} y2="184" stroke="rgba(56,189,248,0.45)" strokeDasharray="3 3" />
      <circle cx={probeX} cy={probeY} r="5" fill={probeSnrDb >= 10 ? '#34D399' : '#FB7185'} stroke="#0F172A" strokeWidth="1.5" />

      {/* X axis ticks */}
      {[0, 50, 100, 150, 200, 250, 300].map((r) => (
        <text key={r} x={toX(r)} y="201" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="IBM Plex Mono">
          {r}m
        </text>
      ))}

      {/* Legend */}
      <text x="68" y="18" fill="#38BDF8" fontSize="11">— Đang chọn ({primaryWavelength} nm)</text>
      <text x="235" y="18" fill="#94A3B8" fontSize="11">-- Tham chiếu ({compareWavelength} nm)</text>
    </svg>
  );
};

const TwoTargetResolutionSvg: React.FC<{
  waveform: { distM: number; echoA: number; echoB: number; combined: number }[];
  canResolve: boolean;
  rangeResolutionM: number;
}> = ({ waveform, canResolve, rangeResolutionM }) => {
  const maxDist = waveform.length ? waveform[waveform.length - 1].distM : 8;
  const toX = (d: number) => 16 + (d / Math.max(1, maxDist)) * 308;
  const toY = (v: number) => 78 - Math.min(1.9, v) * 34;

  const combinedPath = waveform
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.distM).toFixed(1)} ${toY(p.combined).toFixed(1)}`)
    .join(' ');
  const echoAPath = waveform
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.distM).toFixed(1)} ${toY(p.echoA).toFixed(1)}`)
    .join(' ');
  const echoBPath = waveform
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.distM).toFixed(1)} ${toY(p.echoB).toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-1.5">
      <svg viewBox="0 0 340 92" className="w-full h-24 bg-[#090F1D] rounded-lg border border-slate-800">
        <line x1="16" y1="78" x2="324" y2="78" stroke="#1E293B" strokeWidth="1" />
        <path d={echoAPath} fill="none" stroke="rgba(56,189,248,0.45)" strokeWidth="1.2" strokeDasharray="3 3" />
        <path d={echoBPath} fill="none" stroke="rgba(52,211,153,0.45)" strokeWidth="1.2" strokeDasharray="3 3" />
        <path d={combinedPath} fill="none" stroke={canResolve ? '#34D399' : '#FB7185'} strokeWidth="2.2" />
      </svg>
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono text-slate-600">ΔR = {rangeResolutionM.toFixed(2)} m</span>
        <span className={canResolve ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
          {canResolve ? '● Tách biệt rõ 2 xung phản xạ' : '✖ Gộp xung — Không phân biệt được 2 vật'}
        </span>
      </div>
    </div>
  );
};
