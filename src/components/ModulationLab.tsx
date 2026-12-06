import React, { useEffect, useMemo, useState } from 'react';
import {
  WavelengthNm,
  calculateCoherentInterference,
  calculateFMCW,
  calculateToF,
} from '../simulation/lidarPhysics';
import { MetricReadout, SegmentedControl, SliderControl } from './LabControls';

type PrincipleTab = 'tof' | 'fmcw' | 'coherent';

export const ModulationLab: React.FC = () => {
  const [mode, setMode] = useState<PrincipleTab>('fmcw');

  // Shared & mode-specific physical parameters
  const [distanceM, setDistanceM] = useState<number>(60);
  const [pulseWidthNs, setPulseWidthNs] = useState<number>(8);
  const [prfKhz, setPrfKhz] = useState<number>(100);

  // FMCW parameters
  const [velocityMs, setVelocityMs] = useState<number>(14);
  const [bandwidthGhz, setBandwidthGhz] = useState<number>(2.0);
  const [chirpDurationUs, setChirpDurationUs] = useState<number>(20);
  const [wavelengthNm, setWavelengthNm] = useState<WavelengthNm>(1550);

  // Coherent parameters
  const [coherentMode, setCoherentMode] = useState<'homodyne' | 'heterodyne'>('heterodyne');
  const [phaseOffsetDeg, setPhaseOffsetDeg] = useState<number>(35);
  const [loAmplitude, setLoAmplitude] = useState<number>(1.2);
  const [rxAmplitude, setRxAmplitude] = useState<number>(0.25);

  // Smooth pulse flight animation phase (0..1) for ToF optical path visualization
  const [animPhase, setAnimPhase] = useState<number>(0);

  useEffect(() => {
    if (mode !== 'tof') return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setAnimPhase((p) => (p + dt * 0.42) % 1);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode]);

  const tofRes = useMemo(
    () => calculateToF(distanceM, pulseWidthNs, prfKhz),
    [distanceM, pulseWidthNs, prfKhz]
  );

  const fmcwRes = useMemo(
    () =>
      calculateFMCW({
        distanceM,
        velocityMs,
        bandwidthGhz,
        chirpDurationUs,
        wavelengthNm,
      }),
    [distanceM, velocityMs, bandwidthGhz, chirpDurationUs, wavelengthNm]
  );

  const coherentRes = useMemo(
    () =>
      calculateCoherentInterference({
        mode: coherentMode,
        phaseOffsetDeg,
        rxAmplitude,
        loAmplitude,
        ifFreqCycles: 3,
      }),
    [coherentMode, phaseOffsetDeg, rxAmplitude, loAmplitude]
  );

  return (
    <section className="space-y-4" aria-label="Mô phỏng nguyên lý đo và kỹ thuật điều chế LiDAR">
      {/* Header & Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Chương 2 &amp; Chương 5</span>
            <span aria-hidden="true">·</span>
            <span>Nguyên lý hoạt động &amp; Kỹ thuật điều chế / giải điều chế</span>
          </div>
          <h1 className="text-lg font-semibold text-slate-900 mt-0.5">
            {mode === 'tof'
              ? 'LiDAR Xung — Thời gian bay (Pulsed ToF)'
              : mode === 'fmcw'
                ? 'LiDAR Sóng liên tục điều tần (FMCW & Hiệu ứng Doppler)'
                : 'LiDAR Thu kết hợp (Coherent Detection & Local Oscillator)'}
          </h1>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80" role="tablist" aria-label="Chọn nguyên lý đo">
          {(
            [
              { id: 'tof', label: 'Pulsed ToF' },
              { id: 'fmcw', label: 'FMCW (Chirp)' },
              { id: 'coherent', label: 'Coherent LO' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              onClick={() => setMode(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === tab.id
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr] gap-4 items-stretch">
        {/* Left Controls */}
        <aside className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          {mode === 'tof' && (
            <>
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg font-mono text-xs text-slate-800">
                <div>d = (c · Δt) / 2</div>
                <div className="text-slate-500 mt-1">ΔR = (c · τ) / 2</div>
              </div>
              <SliderControl
                label="Khoảng cách mục tiêu (d)"
                value={distanceM}
                min={0.2}
                max={200}
                step={0.2}
                unit="m"
                formatValue={(v) => v.toFixed(1)}
                helperText="Kéo xuống dưới 0.5 m để quan sát vùng mù bão hòa bộ thu."
                onChange={setDistanceM}
              />
              <SliderControl
                label="Độ rộng xung Laser (τ)"
                value={pulseWidthNs}
                min={1}
                max={20}
                step={0.5}
                unit="ns"
                formatValue={(v) => v.toFixed(1)}
                helperText="Xung càng hẹp thì độ phân giải khoảng cách ΔR càng cao."
                onChange={setPulseWidthNs}
              />
              <SliderControl
                label="Tần số lặp xung (PRF)"
                value={prfKhz}
                min={10}
                max={500}
                step={10}
                unit="kHz"
                helperText="Pulsed LiDAR giữ duty cycle thấp (< 1%) để tránh quá nhiệt."
                onChange={setPrfKhz}
              />
              <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1.5 leading-relaxed">
                <div className="font-semibold text-slate-800">4 bước hệ thống ToF (Mục 2.2):</div>
                <p>1. Laser diode / VCSEL phát xung ngắn (1–10 ns) công suất đỉnh cao.</p>
                <p>2. Tia sáng phản xạ tán xạ ngược từ bề mặt mục tiêu.</p>
                <p>3. Đầu thu APD/SPAD biến đổi photon phản xạ thành xung điện.</p>
                <p>4. Mạch TDC đo độ trễ Δt chính xác đến picosecond.</p>
              </div>
            </>
          )}

          {mode === 'fmcw' && (
            <>
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg font-mono text-xs text-slate-800 space-y-1">
                <div>f(t) = f₀ + α·t &nbsp;·&nbsp; f_b = α·Δt</div>
                <div>f_d = 2v / λ &nbsp;·&nbsp; f_beat = f_b ± f_d</div>
                <div className="text-slate-500">d = (c · f_b) / (2α)</div>
              </div>
              <SliderControl
                label="Khoảng cách mục tiêu (d)"
                value={distanceM}
                min={5}
                max={200}
                step={1}
                unit="m"
                onChange={setDistanceM}
              />
              <SliderControl
                label="Vận tốc hướng tâm mục tiêu (v)"
                value={velocityMs}
                min={-30}
                max={30}
                step={1}
                unit="m/s"
                formatValue={(v) => (v > 0 ? `+${v}` : String(v))}
                helperText="Dương (+): tiến lại gần · Âm (−): đi ra xa cảm biến."
                onChange={setVelocityMs}
              />
              <SliderControl
                label="Băng thông quét tần số Chirp (B)"
                value={bandwidthGhz}
                min={0.5}
                max={5.0}
                step={0.1}
                unit="GHz"
                formatValue={(v) => v.toFixed(1)}
                onChange={setBandwidthGhz}
              />
              <SliderControl
                label="Chu kỳ Chirp (T_c)"
                value={chirpDurationUs}
                min={5}
                max={50}
                step={1}
                unit="µs"
                onChange={setChirpDurationUs}
              />
              <SegmentedControl
                label="Bước sóng Laser (λ)"
                value={String(wavelengthNm) as '905' | '1550'}
                onChange={(v) => setWavelengthNm(Number(v) as WavelengthNm)}
                columns={2}
                options={[
                  { value: '905', label: '905 nm' },
                  { value: '1550', label: '1550 nm' },
                ]}
              />
            </>
          )}

          {mode === 'coherent' && (
            <>
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg font-mono text-xs text-slate-800 space-y-1">
                <div>I_pd ∝ |E_LO + E_RX|²</div>
                <div className="text-slate-500">I_beat = 2·E_LO·E_RX·cos(Δω·t + Δφ)</div>
              </div>
              <SegmentedControl
                label="Chế độ thu giao thoa (Mục 2.4)"
                value={coherentMode}
                onChange={setCoherentMode}
                columns={2}
                options={[
                  { value: 'homodyne', label: 'Homodyne' },
                  { value: 'heterodyne', label: 'Heterodyne' },
                ]}
              />
              <SliderControl
                label="Biên độ sóng chuẩn (Local Oscillator)"
                value={loAmplitude}
                min={0.5}
                max={1.8}
                step={0.05}
                unit="a.u."
                formatValue={(v) => v.toFixed(2)}
                helperText="Tăng biên độ LO khuếch đại trực tiếp tín hiệu giao thoa quang."
                onChange={setLoAmplitude}
              />
              <SliderControl
                label="Biên độ tín hiệu phản xạ yếu (E_RX)"
                value={rxAmplitude}
                min={0.05}
                max={0.8}
                step={0.05}
                unit="a.u."
                formatValue={(v) => v.toFixed(2)}
                onChange={setRxAmplitude}
              />
              <SliderControl
                label="Độ lệch pha quang học (Δφ)"
                value={phaseOffsetDeg}
                min={0}
                max={180}
                step={5}
                unit="°"
                onChange={setPhaseOffsetDeg}
              />
              <p className="text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
                Thu kết hợp (Coherent Detection) trộn ánh sáng phản xạ yếu với một phần tia laser tách ra làm dao động nội bộ (LO) ngay trên bộ tách sóng quang, cho phép đo cả biên độ lẫn pha và miễn nhiễm ánh sáng mặt trời không kết hợp.
              </p>
            </>
          )}
        </aside>

        {/* Right Visualization Stage */}
        <div className="space-y-4">
          {mode === 'tof' && (
            <>
              {/* Animated Optical Flight Path + Oscilloscope */}
              <div className="bg-[#090F1D] border border-slate-800 rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="font-medium">Mô phỏng đường truyền xung Laser &amp; Dao động ký TDC</span>
                  <span className="font-mono tabular-nums text-sky-400">
                    Δt = {tofRes.roundTripNs.toFixed(2)} ns
                  </span>
                </div>

                {/* Optical Bench SVG */}
                <svg viewBox="0 0 720 155" className="w-full h-36 bg-slate-950/70 rounded-lg border border-slate-800">
                  {/* Blind Zone shading */}
                  <rect x="115" y="16" width="38" height="122" fill="rgba(244,63,94,0.14)" stroke="rgba(244,63,94,0.4)" strokeDasharray="3 3" />
                  <text x="134" y="30" textAnchor="middle" fill="#FDA4AF" fontSize="9" fontFamily="Plus Jakarta Sans">
                    Vùng mù
                  </text>
                  <text x="134" y="42" textAnchor="middle" fill="#FDA4AF" fontSize="8" fontFamily="IBM Plex Mono">
                    &lt;0.5m
                  </text>

                  {/* Transmitter & Receiver Blocks */}
                  <rect x="20" y="24" width="90" height="44" rx="6" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
                  <text x="65" y="44" textAnchor="middle" fill="#E0F2FE" fontSize="11" fontWeight="600">Laser TX</text>
                  <text x="65" y="58" textAnchor="middle" fill="#7DD3FC" fontSize="9" fontFamily="IBM Plex Mono">τ = {pulseWidthNs}ns</text>

                  <rect x="20" y="88" width="90" height="44" rx="6" fill="#0F172A" stroke="#34D399" strokeWidth="1.5" />
                  <text x="65" y="108" textAnchor="middle" fill="#D1FAE5" fontSize="11" fontWeight="600">APD / TDC</text>
                  <text x="65" y="122" textAnchor="middle" fill="#6EE7B7" fontSize="9" fontFamily="IBM Plex Mono">Thu phản xạ</text>

                  {/* Target Position scaled */}
                  {(() => {
                    const targetX = Math.max(128, Math.min(650, 128 + (distanceM / 200) * 515));
                    const goingOut = animPhase < 0.5;
                    const pNorm = goingOut ? animPhase * 2 : (animPhase - 0.5) * 2;
                    const pulseX = goingOut
                      ? 110 + pNorm * (targetX - 110)
                      : targetX - pNorm * (targetX - 110);
                    const pulseY = goingOut ? 46 : 110;
                    return (
                      <>
                        {/* Beam guide paths */}
                        <line x1="110" y1="46" x2={targetX} y2="46" stroke="rgba(56,189,248,0.28)" strokeWidth="1.5" strokeDasharray="5 4" />
                        <line x1={targetX} y1="110" x2="110" y2="110" stroke="rgba(52,211,153,0.28)" strokeWidth="1.5" strokeDasharray="5 4" />

                        {/* Distance dimension arrow */}
                        <line x1="112" y1="142" x2={targetX} y2="142" stroke="#64748B" strokeWidth="1" />
                        <text x={(112 + targetX) / 2} y="138" textAnchor="middle" fill="#CBD5E1" fontSize="10" fontFamily="IBM Plex Mono">
                          d = {distanceM.toFixed(1)} m
                        </text>

                        {/* Animated Traveling Laser Pulse */}
                        <rect
                          x={pulseX - 12}
                          y={pulseY - 5}
                          width="24"
                          height="10"
                          rx="5"
                          fill={goingOut ? '#38BDF8' : '#34D399'}
                        />

                        {/* Target Wall */}
                        <rect x={targetX} y="22" width="16" height="112" rx="3" fill={tofRes.inBlindZone ? '#BE123C' : '#334155'} stroke={tofRes.inBlindZone ? '#FDA4AF' : '#94A3B8'} strokeWidth="1.5" />
                        <text x={targetX + 8} y="16" textAnchor="middle" fill="#E2E8F0" fontSize="10">Mục tiêu</text>
                      </>
                    );
                  })()}
                </svg>

                {/* Synchronized Oscilloscope Trace */}
                <ToFOscilloscopeSvg
                  roundTripNs={tofRes.roundTripNs}
                  pulseWidthNs={pulseWidthNs}
                  inBlindZone={tofRes.inBlindZone}
                />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <MetricReadout
                  label="Thời gian bay (Δt)"
                  value={tofRes.roundTripNs.toFixed(2)}
                  unit="ns"
                  subtext="Đo bằng mạch TDC"
                />
                <MetricReadout
                  label="Độ phân giải khoảng cách (ΔR)"
                  value={tofRes.rangeResolutionM.toFixed(2)}
                  unit="m"
                  subtext={`τ = ${pulseWidthNs.toFixed(1)} ns`}
                />
                <MetricReadout
                  label="Chu kỳ làm việc (Duty Cycle)"
                  value={tofRes.dutyCyclePercent.toFixed(3)}
                  unit="%"
                  subtext={tofRes.dutyCyclePercent < 1 ? '● An toàn nhiệt (< 1%)' : '▲ Duty cycle cao'}
                  tone={tofRes.dutyCyclePercent < 1 ? 'nominal' : 'warning'}
                />
                <MetricReadout
                  label="Trạng thái vùng mù"
                  value={tofRes.inBlindZone ? 'Bão hòa' : 'Hợp lệ'}
                  subtext={tofRes.inBlindZone ? '✖ Vật < 0.5 m gây lóa bộ thu' : '● Ngoài vùng mù gần'}
                  tone={tofRes.inBlindZone ? 'critical' : 'nominal'}
                />
              </div>
            </>
          )}

          {mode === 'fmcw' && (
            <>
              <div className="bg-[#090F1D] border border-slate-800 rounded-xl p-4 space-y-4">
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {/* Frequency-Time Triangular Chirp Ramp */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200 font-medium">1. Biểu đồ tần số Chirp theo thời gian f(t)</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        α = {fmcwRes.chirpRateThzPerS.toFixed(1)} THz/s
                      </span>
                    </div>
                    <FmcwRampSvg
                      upBeatMhz={fmcwRes.upBeatMhz}
                      downBeatMhz={fmcwRes.downBeatMhz}
                      dopplerShiftMhz={fmcwRes.dopplerShiftMhz}
                      chirpDurationUs={chirpDurationUs}
                      bandwidthGhz={bandwidthGhz}
                    />
                  </div>

                  {/* FFT Beat Frequency Spectrum */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200 font-medium">2. Phổ FFT tách tần số Beat (f_up &amp; f_down)</span>
                      <span className="font-mono text-[11px] text-amber-300">
                        f_d = {fmcwRes.dopplerShiftMhz >= 0 ? '+' : ''}
                        {fmcwRes.dopplerShiftMhz.toFixed(2)} MHz
                      </span>
                    </div>
                    <FmcwSpectrumSvg
                      spectrum={fmcwRes.spectrum}
                      upBeatMhz={fmcwRes.upBeatMhz}
                      downBeatMhz={fmcwRes.downBeatMhz}
                      rangeBeatMhz={fmcwRes.rangeBeatMhz}
                    />
                  </div>
                </div>

                {/* Beat Time-Domain Signal */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 font-medium">
                      3. Tín hiệu phách (Beat Signal) sau bộ trộn quang học
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      Up-chirp: {fmcwRes.upBeatMhz.toFixed(2)} MHz · Down-chirp: {fmcwRes.downBeatMhz.toFixed(2)} MHz
                    </span>
                  </div>
                  <FmcwBeatWaveSvg beatWaveform={fmcwRes.beatWaveform} />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <MetricReadout
                  label="Tần số Beat khoảng cách (f_b)"
                  value={fmcwRes.rangeBeatMhz.toFixed(2)}
                  unit="MHz"
                  subtext={`d khôi phục = ${fmcwRes.recoveredDistanceM.toFixed(2)} m`}
                  tone="nominal"
                />
                <MetricReadout
                  label="Độ dịch Doppler (f_d)"
                  value={`${fmcwRes.dopplerShiftMhz >= 0 ? '+' : ''}${fmcwRes.dopplerShiftMhz.toFixed(2)}`}
                  unit="MHz"
                  subtext={`v khôi phục = ${fmcwRes.recoveredVelocityMs >= 0 ? '+' : ''}${fmcwRes.recoveredVelocityMs.toFixed(2)} m/s`}
                  tone="nominal"
                />
                <MetricReadout
                  label="Độ phân giải (c / 2B)"
                  value={(fmcwRes.rangeResolutionM * 100).toFixed(1)}
                  unit="cm"
                  subtext={`Băng thông B = ${bandwidthGhz.toFixed(1)} GHz`}
                />
                <MetricReadout
                  label="Tần số Up / Down Beat"
                  value={`${fmcwRes.upBeatMhz.toFixed(1)} / ${fmcwRes.downBeatMhz.toFixed(1)}`}
                  unit="MHz"
                  subtext={velocityMs === 0 ? 'Vật đứng yên (f_up = f_down)' : 'Tách được cả d & v'}
                />
              </div>
            </>
          )}

          {mode === 'coherent' && (
            <>
              <div className="bg-[#090F1D] border border-slate-800 rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-200">
                  <span className="font-medium">
                    Sơ đồ giao thoa quang học Coherent ({coherentMode === 'heterodyne' ? 'Heterodyne' : 'Homodyne'})
                  </span>
                  <span className="font-mono text-emerald-400">
                    Độ lợi trộn quang ≈ +{coherentRes.snrGainDb.toFixed(1)} dB
                  </span>
                </div>

                {/* Coherent Optical Interferometer Schematic */}
                <svg viewBox="0 0 720 135" className="w-full h-32 bg-slate-950/70 rounded-lg border border-slate-800">
                  <rect x="16" y="46" width="96" height="42" rx="6" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
                  <text x="64" y="64" textAnchor="middle" fill="#E0F2FE" fontSize="11" fontWeight="600">Laser đơn sắc</text>
                  <text x="64" y="79" textAnchor="middle" fill="#7DD3FC" fontSize="9">Độ thuần phổ cao</text>

                  {/* Beam Splitter */}
                  <rect x="150" y="46" width="84" height="42" rx="6" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.5" />
                  <text x="192" y="64" textAnchor="middle" fill="#FEF3C7" fontSize="10" fontWeight="600">Bộ tách tia</text>
                  <text x="192" y="79" textAnchor="middle" fill="#FCD34D" fontSize="9">TX + LO</text>

                  {/* Path to Target */}
                  <line x1="112" y1="67" x2="150" y2="67" stroke="#38BDF8" strokeWidth="1.8" />
                  <line x1="234" y1="56" x2="410" y2="56" stroke="#38BDF8" strokeWidth="1.6" />
                  <text x="322" y="48" textAnchor="middle" fill="#7DD3FC" fontSize="9">Tia phát ra môi trường</text>

                  {/* Target */}
                  <rect x="410" y="34" width="16" height="58" rx="3" fill="#334155" stroke="#94A3B8" strokeWidth="1.4" />
                  <text x="418" y="25" textAnchor="middle" fill="#CBD5E1" fontSize="10">Mục tiêu</text>

                  {/* Return RX path */}
                  <path d="M 410 78 L 300 78 L 300 105 L 468 105" fill="none" stroke="#34D399" strokeWidth="1.5" strokeDasharray="4 3" />
                  <text x="355" y="96" textAnchor="middle" fill="#6EE7B7" fontSize="9">Phản xạ yếu E_RX</text>

                  {/* Local Oscillator path */}
                  <path d="M 192 88 L 192 116 L 468 116" fill="none" stroke="#F59E0B" strokeWidth="1.8" />
                  <text x="275" y="128" textAnchor="middle" fill="#FCD34D" fontSize="9">Sóng chuẩn Local Oscillator (E_LO)</text>

                  {/* Photodetector Coupler */}
                  <rect x="468" y="80" width="106" height="44" rx="6" fill="#0F172A" stroke="#A78BFA" strokeWidth="1.5" />
                  <text x="521" y="99" textAnchor="middle" fill="#EDE9FE" fontSize="10" fontWeight="600">Photodetector</text>
                  <text x="521" y="114" textAnchor="middle" fill="#C4B5FD" fontSize="9">Giao thoa LO × RX</text>

                  {/* Amp + FFT */}
                  <line x1="574" y1="102" x2="604" y2="102" stroke="#C4B5FD" strokeWidth="1.6" />
                  <rect x="604" y="80" width="100" height="44" rx="6" fill="#0F172A" stroke="#34D399" strokeWidth="1.5" />
                  <text x="654" y="99" textAnchor="middle" fill="#D1FAE5" fontSize="10" fontWeight="600">Lọc &amp; FFT</text>
                  <text x="654" y="114" textAnchor="middle" fill="#6EE7B7" fontSize="9">Khoảng cách + v</text>
                </svg>

                {/* Wave Mixing Plot */}
                <CoherentWaveSvg samples={coherentRes.samples} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <MetricReadout
                  label="Biên độ dòng quang giao thoa đỉnh"
                  value={coherentRes.photocurrentPeak.toFixed(2)}
                  unit="a.u."
                  subtext={`Tỉ lệ E_LO / E_RX = ${(loAmplitude / Math.max(0.05, rxAmplitude)).toFixed(1)}×`}
                />
                <MetricReadout
                  label="Độ lợi khuếch đại trộn quang"
                  value={`+${coherentRes.snrGainDb.toFixed(1)}`}
                  unit="dB"
                  subtext="● Phát hiện tín hiệu phản xạ rất yếu"
                  tone="nominal"
                />
                <MetricReadout
                  label="Chế độ tách sóng"
                  value={coherentMode === 'heterodyne' ? 'Heterodyne' : 'Homodyne'}
                  subtext={
                    coherentMode === 'heterodyne'
                      ? 'Trộn lệch tần f_IF tránh nhiễu 1/f'
                      : 'Trộn đồng tần trực tiếp (nhạy pha Δφ)'
                  }
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Chapter 5.3 Comparison Table: Pulsed Modulation vs FMCW Modulation */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Bảng so sánh Pulsed Modulation và FMCW Modulation (Mục 5.3)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tổng hợp ưu/nhược điểm và miền ứng dụng từ Báo cáo BTL Chương 5
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-4 font-semibold w-36">Tiêu chí</th>
                <th className={`py-2.5 px-4 font-semibold ${mode === 'tof' ? 'text-sky-700 bg-sky-50/70' : ''}`}>
                  Pulsed Modulation (ToF)
                </th>
                <th className={`py-2.5 px-4 font-semibold ${mode !== 'tof' ? 'text-sky-700 bg-sky-50/70' : ''}`}>
                  FMCW / Coherent Modulation
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">Nguyên lý</td>
                <td className={`py-2.5 px-4 ${mode === 'tof' ? 'bg-sky-50/30' : ''}`}>
                  Phát xung ngắn (ns), đo trực tiếp thời gian bay ToF (d = c·Δt/2)
                </td>
                <td className={`py-2.5 px-4 ${mode !== 'tof' ? 'bg-sky-50/30' : ''}`}>
                  Phát sóng liên tục điều tần tuyến tính (Chirp), trộn giao thoa đo tần số beat
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">Ưu điểm chính</td>
                <td className={`py-2.5 px-4 ${mode === 'tof' ? 'bg-sky-50/30' : ''}`}>
                  Thiết kế phần cứng đơn giản; công suất đỉnh cao đo xa tốt; ít yêu cầu DSP phức tạp
                </td>
                <td className={`py-2.5 px-4 ${mode !== 'tof' ? 'bg-sky-50/30' : ''}`}>
                  Đo đồng thời khoảng cách và vận tốc (Doppler); không vùng mù gần; chống nhiễu mặt trời &amp; LiDAR khác vượt trội
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">Nhược điểm</td>
                <td className={`py-2.5 px-4 ${mode === 'tof' ? 'bg-sky-50/30' : ''}`}>
                  Có vùng mù gần; yêu cầu laser công suất đỉnh cao (duty cycle &lt; 1%); nhạy cảm nhiễu nền
                </td>
                <td className={`py-2.5 px-4 ${mode !== 'tof' ? 'bg-sky-50/30' : ''}`}>
                  Phần cứng phức tạp (ADC/FPGA tốc độ cao, FFT); nhạy cảm phi tuyến chirp (nonlinearity)
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">Ứng dụng tiêu biểu</td>
                <td className={`py-2.5 px-4 ${mode === 'tof' ? 'bg-sky-50/30' : ''}`}>
                  Mapping địa hình, khảo cổ học đa phản hồi, đo gió, cảm biến robot giá rẻ
                </td>
                <td className={`py-2.5 px-4 ${mode !== 'tof' ? 'bg-sky-50/30' : ''}`}>
                  Xe tự hành thế hệ mới (4D LiDAR: X, Y, Z + Vận tốc), ảnh 3D độ phân giải cao
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

// ---------------------------------------------------------------------------
// Precision SVG Oscilloscope & Spectrum Sub-components
// ---------------------------------------------------------------------------

const ToFOscilloscopeSvg: React.FC<{
  roundTripNs: number;
  pulseWidthNs: number;
  inBlindZone: boolean;
}> = ({ roundTripNs, pulseWidthNs, inBlindZone }) => {
  const maxTimeNs = Math.max(150, Math.ceil((roundTripNs * 1.35) / 50) * 50);
  const txPosNs = maxTimeNs * 0.08;
  const rxPosNs = txPosNs + roundTripNs;
  const sigmaNs = Math.max(maxTimeNs * 0.008, pulseWidthNs * 0.45);

  const buildPath = (centerNs: number, amp: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 180; i++) {
      const t = (i / 180) * maxTimeNs;
      const yVal = amp * Math.exp(-0.5 * Math.pow((t - centerNs) / sigmaNs, 2));
      const x = 44 + (t / maxTimeNs) * 650;
      const y = 132 - yVal * 98;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const txX = 44 + (txPosNs / maxTimeNs) * 650;
  const rxX = 44 + (Math.min(maxTimeNs, rxPosNs) / maxTimeNs) * 650;

  return (
    <svg viewBox="0 0 720 164" className="w-full h-40 bg-slate-950/70 rounded-lg border border-slate-800">
      {/* Grid */}
      {[34, 67, 100, 132].map((y) => (
        <line key={y} x1="44" y1={y} x2="694" y2={y} stroke="#1E293B" strokeWidth="1" />
      ))}
      <line x1="44" y1="20" x2="44" y2="136" stroke="#334155" strokeWidth="1" />

      {/* TX and RX waveforms */}
      <path d={buildPath(txPosNs, 1.0)} fill="none" stroke="#38BDF8" strokeWidth="2" />
      <path
        d={buildPath(rxPosNs, inBlindZone ? 1.0 : 0.65)}
        fill="none"
        stroke={inBlindZone ? '#FB7185' : '#34D399'}
        strokeWidth="2"
      />

      {/* Delta t Span Indicator */}
      <line x1={txX} y1="26" x2={rxX} y2="26" stroke="#FBBF24" strokeWidth="1.2" strokeDasharray="3 3" />
      <text x={(txX + rxX) / 2} y="21" textAnchor="middle" fill="#FCD34D" fontSize="10" fontFamily="IBM Plex Mono">
        Δt = {roundTripNs.toFixed(1)} ns
      </text>

      {/* Axis labels */}
      <text x="12" y="38" fill="#64748B" fontSize="9" fontFamily="IBM Plex Mono">1.0</text>
      <text x="12" y="135" fill="#64748B" fontSize="9" fontFamily="IBM Plex Mono">0.0</text>
      <text x="44" y="152" fill="#94A3B8" fontSize="9" fontFamily="IBM Plex Mono">0 ns</text>
      <text x="369" y="152" textAnchor="middle" fill="#94A3B8" fontSize="9" fontFamily="IBM Plex Mono">
        {(maxTimeNs / 2).toFixed(0)} ns
      </text>
      <text x="694" y="152" textAnchor="end" fill="#94A3B8" fontSize="9" fontFamily="IBM Plex Mono">
        {maxTimeNs.toFixed(0)} ns
      </text>

      {/* Legend */}
      <text x="530" y="22" fill="#38BDF8" fontSize="9.5" fontFamily="Plus Jakarta Sans">● Xung phát (TX)</text>
      <text x="620" y="22" fill={inBlindZone ? '#FB7185' : '#34D399'} fontSize="9.5" fontFamily="Plus Jakarta Sans">
        ● Xung thu (RX)
      </text>
    </svg>
  );
};

const FmcwRampSvg: React.FC<{
  upBeatMhz: number;
  downBeatMhz: number;
  dopplerShiftMhz: number;
  chirpDurationUs: number;
  bandwidthGhz: number;
}> = ({ upBeatMhz, downBeatMhz, dopplerShiftMhz, chirpDurationUs, bandwidthGhz }) => {
  // Visual exaggeration of delay & Doppler shift so student clearly sees triangular chirp separation
  const delayPx = 22;
  const dopplerShiftPx = Math.max(-18, Math.min(18, dopplerShiftMhz * 0.45));

  return (
    <svg viewBox="0 0 360 175" className="w-full h-44 bg-slate-950/75 rounded-lg border border-slate-800">
      {[34, 72, 110, 146].map((y) => (
        <line key={y} x1="38" y1={y} x2="344" y2={y} stroke="#1E293B" strokeWidth="1" />
      ))}
      <line x1="38" y1="20" x2="38" y2="148" stroke="#334155" strokeWidth="1" />

      {/* TX Triangular Chirp */}
      <polyline
        points="42,140 165,36 288,140 342,95"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2.2"
      />
      {/* RX Delayed + Doppler Shifted Chirp */}
      <polyline
        points={`${42 + delayPx},${140 - dopplerShiftPx} ${165 + delayPx},${36 - dopplerShiftPx} ${288 + delayPx},${140 - dopplerShiftPx}`}
        fill="none"
        stroke="#34D399"
        strokeWidth="2"
        strokeDasharray="5 3"
      />

      {/* Beat gap markers */}
      <line x1="110" y1="82" x2="110" y2={100 - dopplerShiftPx} stroke="#FBBF24" strokeWidth="1.5" />
      <text x="78" y="72" fill="#FCD34D" fontSize="9" fontFamily="IBM Plex Mono">
        f_up={upBeatMhz.toFixed(1)}
      </text>
      <line x1="235" y1="95" x2="235" y2={76 - dopplerShiftPx} stroke="#FB7185" strokeWidth="1.5" />
      <text x="242" y="65" fill="#FDA4AF" fontSize="9" fontFamily="IBM Plex Mono">
        f_dn={downBeatMhz.toFixed(1)}
      </text>

      {/* Axis labels */}
      <text x="6" y="40" fill="#94A3B8" fontSize="8.5" fontFamily="IBM Plex Mono">f₀+B</text>
      <text x="6" y="142" fill="#94A3B8" fontSize="8.5" fontFamily="IBM Plex Mono">f₀</text>
      <text x="165" y="164" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="IBM Plex Mono">
        T_c = {chirpDurationUs} µs (B = {bandwidthGhz.toFixed(1)} GHz)
      </text>

      <text x="46" y="20" fill="#38BDF8" fontSize="9">— TX Chirp</text>
      <text x="115" y="20" fill="#34D399" fontSize="9">-- RX (Trễ + Doppler)</text>
    </svg>
  );
};

const FmcwSpectrumSvg: React.FC<{
  spectrum: { freqMhz: number; upMagnitude: number; downMagnitude: number }[];
  upBeatMhz: number;
  downBeatMhz: number;
  rangeBeatMhz: number;
}> = ({ spectrum, upBeatMhz, downBeatMhz, rangeBeatMhz }) => {
  const maxFreq = spectrum.length ? spectrum[spectrum.length - 1].freqMhz : 100;
  const toX = (f: number) => 38 + (f / Math.max(1, maxFreq)) * 304;
  const toY = (m: number) => 144 - Math.min(1, Math.max(0, m)) * 108;

  const upPath = spectrum
    .map((b, i) => `${i === 0 ? 'M' : 'L'} ${toX(b.freqMhz).toFixed(1)} ${toY(b.upMagnitude).toFixed(1)}`)
    .join(' ');
  const downPath = spectrum
    .map((b, i) => `${i === 0 ? 'M' : 'L'} ${toX(b.freqMhz).toFixed(1)} ${toY(b.downMagnitude).toFixed(1)}`)
    .join(' ');

  const fbX = toX(rangeBeatMhz);

  return (
    <svg viewBox="0 0 360 175" className="w-full h-44 bg-slate-950/75 rounded-lg border border-slate-800">
      {[36, 72, 108, 144].map((y) => (
        <line key={y} x1="38" y1={y} x2="342" y2={y} stroke="#1E293B" strokeWidth="1" />
      ))}
      <line x1="38" y1="22" x2="38" y2="146" stroke="#334155" strokeWidth="1" />

      {/* Center Range Beat Marker f_b */}
      <line x1={fbX} y1="28" x2={fbX} y2="144" stroke="rgba(148,163,184,0.45)" strokeDasharray="3 3" />
      <text x={Math.min(312, Math.max(52, fbX))} y="24" textAnchor="middle" fill="#CBD5E1" fontSize="8.5" fontFamily="IBM Plex Mono">
        f_b={rangeBeatMhz.toFixed(1)}
      </text>

      <path d={upPath} fill="none" stroke="#FBBF24" strokeWidth="2" />
      <path d={downPath} fill="none" stroke="#FB7185" strokeWidth="2" />

      <text x="38" y="164" fill="#94A3B8" fontSize="8.5" fontFamily="IBM Plex Mono">0 MHz</text>
      <text x="190" y="164" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="IBM Plex Mono">
        {(maxFreq / 2).toFixed(0)} MHz
      </text>
      <text x="342" y="164" textAnchor="end" fill="#94A3B8" fontSize="8.5" fontFamily="IBM Plex Mono">
        {maxFreq.toFixed(0)} MHz
      </text>

      <text x="210" y="20" fill="#FBBF24" fontSize="8.5">● f_up ({upBeatMhz.toFixed(1)})</text>
      <text x="282" y="20" fill="#FB7185" fontSize="8.5">● f_dn ({downBeatMhz.toFixed(1)})</text>
    </svg>
  );
};

const FmcwBeatWaveSvg: React.FC<{
  beatWaveform: { tNorm: number; upSignal: number; downSignal: number }[];
}> = ({ beatWaveform }) => {
  const pathUp = beatWaveform
    .map((p, i) => {
      const x = 42 + p.tNorm * 896;
      const y = 54 - p.upSignal * 29;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  const pathDown = beatWaveform
    .map((p, i) => {
      const x = 42 + p.tNorm * 896;
      const y = 54 - p.downSignal * 29;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 960 104" className="w-full h-24 bg-slate-950/75 rounded-lg border border-slate-800">
      <line x1="42" y1="54" x2="938" y2="54" stroke="#1E293B" strokeWidth="1" />
      <path d={pathUp} fill="none" stroke="#FBBF24" strokeWidth="1.8" />
      <path d={pathDown} fill="none" stroke="#FB7185" strokeWidth="1.5" opacity="0.88" />
      <text x="14" y="57" fill="#64748B" fontSize="9.5" fontFamily="IBM Plex Mono">0V</text>
      <text x="50" y="17" fill="#FBBF24" fontSize="10.5">— Sóng Beat Up-Chirp</text>
      <text x="195" y="17" fill="#FB7185" fontSize="10.5">— Sóng Beat Down-Chirp</text>
    </svg>
  );
};

const CoherentWaveSvg: React.FC<{
  samples: { t: number; lo: number; rx: number; interference: number }[];
}> = ({ samples }) => {
  const makePath = (getter: (s: { lo: number; rx: number; interference: number }) => number, centerY: number, scaleY: number) =>
    samples
      .map((s, i) => {
        const x = 44 + s.t * 650;
        const y = centerY - getter(s) * scaleY;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <svg viewBox="0 0 720 185" className="w-full h-44 bg-slate-950/75 rounded-lg border border-slate-800">
      <line x1="44" y1="45" x2="694" y2="45" stroke="#1E293B" strokeWidth="1" />
      <line x1="44" y1="130" x2="694" y2="130" stroke="#1E293B" strokeWidth="1" />

      {/* Top track: LO & weak RX */}
      <path d={makePath((s) => s.lo, 45, 18)} fill="none" stroke="#F59E0B" strokeWidth="1.4" opacity="0.85" />
      <path d={makePath((s) => s.rx, 45, 18)} fill="none" stroke="#34D399" strokeWidth="1.8" />
      <text x="50" y="17" fill="#FCD34D" fontSize="9.5">— Sóng chuẩn E_LO</text>
      <text x="165" y="17" fill="#6EE7B7" fontSize="9.5">— Phản xạ yếu E_RX</text>

      {/* Bottom track: Amplified Coherent Beat Current */}
      <path d={makePath((s) => s.interference, 130, 14)} fill="none" stroke="#A78BFA" strokeWidth="2.2" />
      <text x="50" y="96" fill="#C4B5FD" fontSize="9.5">— Dòng giao thoa sau Photodetector (I_beat ∝ 2·E_LO·E_RX)</text>
    </svg>
  );
};
