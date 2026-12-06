import React, { useEffect } from 'react';
import { X, Download } from 'lucide-react';

interface ReportPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  src?: string;
  title?: string;
  subtitle?: string;
  downloadName?: string;
}

const DEFAULT_PDF_PATH = '/assets/aistudio/L01_-_NH_M_12_4a986a43.pdf';

export const ReportPdfModal: React.FC<ReportPdfModalProps> = ({
  isOpen,
  onClose,
  src = DEFAULT_PDF_PATH,
  title = 'Báo cáo BTL gốc — Môn Kỹ thuật Hệ thống Viễn thông (Chủ đề: LiDAR)',
  subtitle = 'Lớp L03 – Nhóm 11 · Trường ĐH Bách Khoa TP.HCM',
  downloadName = 'Bao_cao_BTL_LiDAR_L03_Nhom11.pdf',
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl w-full max-w-5xl h-[86vh] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 id="pdf-modal-title" className="text-sm font-semibold text-slate-900">
              {title}
            </h2>
            <p className="text-xs text-slate-500">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={src}
              download={downloadName}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Tải PDF
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ tài liệu PDF"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 bg-slate-100">
          <iframe
            title={title}
            src={src}
            className="w-full h-full border-0"
          />
        </div>
      </div>
    </div>
  );
};
