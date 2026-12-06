import React, { useEffect } from 'react';
import { X, Download, FileText } from 'lucide-react';

interface UserGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SCENARIO_ROWS = [
  {
    name: 'Xe tự hành',
    section: 'Mục 7.1',
    desc: 'Mô phỏng làn đường có xe cùng chiều, xe ngược chiều, xe tải, người đi bộ và dải phân cách. Khi bật chế độ FMCW sẽ hiển thị trực tiếp vectơ vận tốc tức thời (m/s).',
  },
  {
    name: 'Trắc địa 3D',
    section: 'Mục 7.2',
    desc: 'Quét các tòa nhà cao tầng, cầu vượt và địa hình nhiều bậc cao độ để minh họa dựng mô hình độ cao số (DEM / DTM).',
  },
  {
    name: 'Khảo cổ học',
    section: 'Mục 7.3',
    desc: 'Mô phỏng tia laser xuyên tán rừng rậm với cơ chế đa phản hồi: phản hồi đầu (1st Return) ghi nhận tán cây, phản hồi cuối (Last Return) lộ rõ kim tự tháp cổ Maya ẩn bên dưới.',
  },
  {
    name: 'Lâm nghiệp',
    section: 'Mục 7.4',
    desc: 'Đo chiều cao từng tầng tán và thân cây giúp ước lượng mật độ rừng và trữ lượng sinh khối (Biomass).',
  },
  {
    name: 'Điện tử AR',
    section: 'Mục 7.5',
    desc: 'Mô phỏng cảm biến LiDAR tầm ngắn (dưới 12 m) dạng thể rắn quét không gian phòng và nội thất tương tự iPhone Pro / iPad Pro.',
  },
];

export const UserGuideModal: React.FC<UserGuideModalProps> = ({ isOpen, onClose }) => {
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
      aria-labelledby="guide-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[86vh] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 id="guide-modal-title" className="text-sm font-semibold text-slate-900">
              Hướng dẫn sử dụng — Ứng dụng Mô phỏng Quét LiDAR 3D
            </h2>
            <p className="text-xs text-slate-500">
              Môn Kỹ thuật Hệ thống Viễn thông · Lớp L01 – Nhóm 12 · Trường ĐH Bách Khoa TP.HCM
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/Huong_Dan_Su_Dung_LiDAR_Lab_BK.pdf"
              download="Huong_Dan_Su_Dung_LiDAR_Lab_BK.pdf"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Tải PDF
            </a>
            <a
              href="/Huong_Dan_Su_Dung_LiDAR_Lab_BK.doc"
              download="Huong_Dan_Su_Dung_LiDAR_Lab_BK.doc"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Tải Word (.doc)
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hướng dẫn sử dụng"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 text-sm text-slate-700 leading-relaxed">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-sky-700 border-b border-slate-200 pb-1.5">
              1. Chọn kịch bản ứng dụng thực tế (Thanh điều hướng trên cùng)
            </h3>
            <p>
              Ứng dụng tập trung hoàn toàn vào mô phỏng quét không gian LiDAR 2D và 3D thời gian thực, gồm 5 kịch bản
              tương ứng với Chương 7 trong báo cáo Bài tập lớn:
            </p>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 text-slate-900 border-b border-slate-200">
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">Kịch bản</th>
                    <th className="py-2 px-3 font-semibold whitespace-nowrap">Mục BTL</th>
                    <th className="py-2 px-3 font-semibold">Nội dung mô phỏng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {SCENARIO_ROWS.map((row) => (
                    <tr key={row.name}>
                      <td className="py-2 px-3 font-semibold text-slate-900 whitespace-nowrap">{row.name}</td>
                      <td className="py-2 px-3 text-slate-600 whitespace-nowrap">{row.section}</td>
                      <td className="py-2 px-3 text-slate-700">{row.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold text-sky-700 border-b border-slate-200 pb-1.5">
              2. Tùy chỉnh phần cứng và môi trường (Cột điều khiển bên trái)
            </h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-slate-900">Cơ chế quét (Mục 3.3):</strong> Chọn <em>Quay 360°</em> (cơ học),{' '}
                <em>MEMS</em> (gương vi cơ ±60°), hoặc <em>Thể rắn</em> (Flash/OPA ±55°) để quan sát sự thay đổi trường
                nhìn (FoV) và dạng chùm tia.
              </li>
              <li>
                <strong className="text-slate-900">Nguyên lý đo (Chương 2):</strong> Chuyển giữa <em>ToF (Xung)</em> đo
                khoảng cách theo thời gian bay và <em>FMCW + Doppler</em> đo đồng thời vận tốc hướng tâm, đồng thời
                kháng hoàn toàn điểm ma do giao thoa.
              </li>
              <li>
                <strong className="text-slate-900">Bước sóng nguồn Laser (Mục 3.2):</strong> So sánh <em>905 nm (Si)</em>{' '}
                và <em>1550 nm (InGaAs)</em> — khi chọn thời tiết <em>Sương</em> hoặc <em>Mưa</em>, bước sóng 1550 nm
                xuyên tán xạ Mie và giữ tầm quét tốt hơn rõ rệt.
              </li>
              <li>
                <strong className="text-slate-900">Cảm biến thu quang (Mục 3.4):</strong> Chuyển giữa <em>PIN</em>,{' '}
                <em>APD</em> và <em>SPAD</em> để tăng độ nhạy thu tín hiệu phản xạ yếu ở tầm xa.
              </li>
              <li>
                <strong className="text-slate-900">Điều kiện khí quyển &amp; Nhiễu (Chương 4):</strong> Chọn thời tiết
                (<em>Quang / Bụi / Sương / Mưa</em>), kéo thanh <em>Nhiễu nền ánh sáng mặt trời</em> (0–1000 W/m²), và
                tích <em>Nhiễu giao thoa LiDAR khác</em> để minh họa hiện tượng <strong>Điểm ma</strong> ở chế độ ToF.
              </li>
              <li>
                <strong className="text-slate-900">Lọc tán cây (Chỉ giữ Last Return):</strong> Xuất hiện trong kịch bản{' '}
                <em>Khảo cổ học</em> và <em>Lâm nghiệp</em>. Tích chọn để ẩn lớp lá xanh và chỉ giữ lại bề mặt công trình
                hoặc thân cây bên dưới.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold text-sky-700 border-b border-slate-200 pb-1.5">
              3. Tương tác trực tiếp trên vùng quét 2D / 3D và Đọc chỉ số
            </h3>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-slate-900">Mặt bằng 2D:</strong> Di chuột để xem tọa độ (X, Y) và khoảng cách R
                của vật thể gần nhất. Nhấp vào vùng trống để đặt thêm vật cản thử nghiệm mới.
              </li>
              <li>
                <strong className="text-slate-900">Đám mây điểm 3D:</strong> Nhấn nút <em>Đám mây điểm 3D</em> trên
                thanh công cụ màn hình quét, sau đó kéo thanh trượt <em>Góc xoay 3D</em> (-180° đến +180°) để xoay và
                quan sát độ cao Z.
              </li>
              <li>
                <strong className="text-slate-900">4 ô thông số thời gian thực:</strong> Hiển thị liên tục mật độ đám
                mây điểm, vật cản gần nhất, vận tốc Doppler cực đại / đỉnh tán cây đo được và số lượng điểm ma.
              </li>
            </ul>
          </section>

          <section className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
            <h4 className="text-sm font-semibold text-slate-900">
              Gợi ý trình tự demo nhanh (2 phút) khi báo cáo trước giảng viên
            </h4>
            <ol className="list-decimal pl-5 space-y-1.5 text-slate-700">
              <li>
                Ở kịch bản <strong>Xe tự hành</strong>: chọn <em>ToF (Xung)</em> và tích{' '}
                <em>Nhiễu giao thoa LiDAR khác</em> để chỉ ra các chấm đỏ <strong>Điểm ma</strong>; sau đó chuyển sang{' '}
                <em>FMCW + Doppler</em> để chứng minh điểm ma biến mất và vận tốc từng xe hiển thị ngay lập tức.
              </li>
              <li>
                Đổi thời tiết sang <strong>Sương</strong>, chuyển qua lại giữa <em>905 nm</em> và <em>1550 nm</em> để
                minh họa ưu thế xuyên sương mù của bước sóng 1550 nm.
              </li>
              <li>
                Chuyển sang kịch bản <strong>Khảo cổ học</strong>, bật <em>Đám mây điểm 3D</em>, rồi tích{' '}
                <strong>Lọc tán cây (Chỉ giữ Last Return)</strong> để làm lộ rõ kim tự tháp cổ Maya ẩn bên dưới tán rừng.
              </li>
              <li>
                Chuyển sang <strong>Điện tử AR</strong> để minh họa chế độ quét thể rắn tầm ngắn trong không gian phòng.
              </li>
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
};
