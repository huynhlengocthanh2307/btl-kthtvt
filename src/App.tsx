import React, { useState } from 'react';
import { SpatialScannerLab } from './components/SpatialScannerLab';
import { ReportPdfModal } from './components/ReportPdfModal';
import { UserGuideModal } from './components/UserGuideModal';
import { SCENARIOS, ScenarioId } from './simulation/spatialScenes';

export default function App() {
  const [scenario, setScenario] = useState<ScenarioId>('autonomous');
  const [activeDoc, setActiveDoc] = useState<'report' | 'guide' | null>(null);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract focused 100% on 3D LiDAR Scanning */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setScenario('autonomous')}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            LiDAR Lab BK
          </button>

          {/* Zone 2: 5 Real-World 3D Scanning Scenarios */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium"
            aria-label="Chọn kịch bản quét LiDAR 3D"
          >
            {SCENARIOS.map((sc) => {
              const active = scenario === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setScenario(sc.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                    active
                      ? 'border-sky-600 text-sky-700 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sc.shortName}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action Button */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveDoc('report')}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              Báo cáo BTL
            </button>
          </div>
        </div>

        {/* Mobile single-row scrollable scenario nav (< md) */}
        <nav
          className="md:hidden border-t border-slate-100 px-3 py-1.5 flex items-center gap-1 overflow-x-auto"
          aria-label="Chọn kịch bản di động"
        >
          {SCENARIOS.map((sc) => {
            const active = scenario === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => setScenario(sc.id)}
                aria-current={active ? 'page' : undefined}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                  active ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {sc.shortName}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main 3D LiDAR Scanner Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4">
        <SpatialScannerLab
          scenario={scenario}
          onScenarioChange={setScenario}
          hideScenarioButtons
        />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white mt-4">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div>
            Mô phỏng Quét LiDAR 3D · Kỹ thuật Hệ thống Viễn thông · ĐH Bách Khoa TP.HCM (L01 – Nhóm 12)
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveDoc('guide')}
              className="text-slate-700 hover:text-sky-700 hover:underline font-medium whitespace-nowrap"
            >
              Xem hướng dẫn
            </button>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <a
              href="/Huong_Dan_Su_Dung_LiDAR_Lab_BK.pdf"
              download="Huong_Dan_Su_Dung_LiDAR_Lab_BK.pdf"
              className="text-sky-700 hover:underline font-medium whitespace-nowrap"
            >
              Tải hướng dẫn (PDF)
            </a>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <a
              href="/Huong_Dan_Su_Dung_LiDAR_Lab_BK.doc"
              download="Huong_Dan_Su_Dung_LiDAR_Lab_BK.doc"
              className="text-slate-600 hover:text-slate-900 hover:underline font-medium whitespace-nowrap"
            >
              Bản Word (.doc)
            </a>
          </div>
        </div>
      </footer>

      <ReportPdfModal
        isOpen={activeDoc === 'report'}
        onClose={() => setActiveDoc(null)}
      />
      <UserGuideModal
        isOpen={activeDoc === 'guide'}
        onClose={() => setActiveDoc(null)}
      />
    </div>
  );
}
