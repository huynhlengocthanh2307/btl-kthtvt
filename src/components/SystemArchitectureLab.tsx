import React, { useState } from 'react';
import { FileText, Download } from 'lucide-react';

interface SystemBlock {
  id: string;
  step: string;
  title: string;
  shortTitle: string;
  chapterRef: string;
  role: string;
  components: string[];
  tradeoffs: string;
  keyMetric: string;
}

const SYSTEM_BLOCKS: SystemBlock[] = [
  {
    id: 'laser',
    step: '01',
    title: 'Nguồn phát Laser & Mạch kích xung',
    shortTitle: 'Nguồn Laser',
    chapterRef: 'Mục 3.2',
    role: 'Trái tim hệ thống: phát xung cực ngắn (1–10 ns) cho ToF hoặc sóng liên tục biến tần tuyến tính (Chirp) cho FMCW.',
    components: [
      'Laser Diode EEL (Edge-Emitting Laser) công suất đỉnh cao',
      'VCSEL (Vertical-Cavity Surface-Emitting Laser) nhỏ gọn, dễ tích hợp mảng',
      'Mạch driver dòng xung cực nhanh quyết định độ rộng xung τ và độ phân giải ΔR',
    ],
    tradeoffs: '905 nm (Silicon) giá rẻ nhưng bị giới hạn công suất vì an toàn mắt; 1550 nm (InGaAs) đắt hơn nhưng cho phép công suất cao gấp 40–100× và xuyên sương mù tốt hơn.',
    keyMetric: 'Bước sóng: 905 nm / 1550 nm · Độ rộng xung: 1–10 ns',
  },
  {
    id: 'scanner',
    step: '02',
    title: 'Hệ quang phát & Bộ quét (Scanner & Optics)',
    shortTitle: 'Bộ quét & Quang',
    chapterRef: 'Mục 3.3',
    role: 'Chuẩn trực chùm tia song song có độ phân kỳ nhỏ θ và điều hướng tia quét qua trường nhìn (FoV) để tạo bản đồ 3D.',
    components: [
      'Thấu kính chuẩn trực giảm góc phân kỳ chùm tia (D_beam ≈ R · θ)',
      'LiDAR cơ học (Mechanical): gương quay 360°, tầm nhìn rộng nhưng cồng kềnh, dễ mòn',
      'LiDAR MEMS & Thể rắn (Solid-State / Flash / OPA): tốc độ > 100 kHz, siêu bền',
    ],
    tradeoffs: 'Xu hướng dịch chuyển mạnh từ Mechanical sang Solid-State & MEMS để giảm giá thành xuống dưới 500$ và tăng độ bền cơ học.',
    keyMetric: 'Tốc độ quét Solid-State: ≥ 100 kHz · FoV: 110°–360°',
  },
  {
    id: 'channel',
    step: '03',
    title: 'Kênh truyền khí quyển & Tán xạ mục tiêu',
    shortTitle: 'Kênh truyền',
    chapterRef: 'Mục 4.1',
    role: 'Không khí là kênh truyền dẫn quang học; năng lượng phản xạ tuân theo phương trình LiDAR và chịu hấp thụ phân tử (H₂O, CO₂) cùng tán xạ Rayleigh/Mie.',
    components: [
      'Tán xạ Rayleigh (hạt khí nhỏ hơn λ) và tán xạ Mie (sương mù, mưa, bụi mịn)',
      'Suy hao hình học 1/R² (mục tiêu lớn) hoặc 1/R⁴ (mục tiêu nhỏ)',
      'Tín hiệu tán xạ ngược Rayleigh / Mie / Raman tùy ứng dụng khảo sát',
    ],
    tradeoffs: 'Sương mù dày và mưa lớn là điểm yếu cố hữu của LiDAR; bước sóng 1550 nm cải thiện đáng kể độ xuyên thấu.',
    keyMetric: 'Cửa sổ khí quyển tối ưu: 905 nm & 1550 nm',
  },
  {
    id: 'rx-optics',
    step: '04',
    title: 'Quang học thu & Bộ lọc quang băng hẹp',
    shortTitle: 'Lọc quang thu',
    chapterRef: 'Mục 3.4 & 4.2',
    role: 'Thu gom tối đa photon phản xạ yếu bằng khẩu độ lớn A_r, đồng thời chặn nhiễu ánh sáng mặt trời (lên tới 1000 W/m²) và đèn đường.',
    components: [
      'Thấu kính thu khẩu độ lớn tăng công suất thu P_r',
      'Bộ lọc quang học đơn sắc / thông dải hẹp (Optical Bandpass Filter)',
    ],
    tradeoffs: 'Bộ lọc càng hẹp càng chặn nhiễu nền tốt nhưng đòi hỏi bước sóng laser ổn định nhiệt không bị trôi.',
    keyMetric: 'Chặn nhiễu mặt trời lên tới 1000 W/m²',
  },
  {
    id: 'detector',
    step: '05',
    title: 'Cảm biến quang (PIN / APD / SPAD) & Khuếch đại',
    shortTitle: 'Đầu dò quang',
    chapterRef: 'Mục 3.4',
    role: 'Chuyển đổi photon phản xạ thành dòng điện và khuếch đại thành điện áp băng thông rộng, nhiễu thấp.',
    components: [
      'PIN Photodiode: chi phí thấp, độ nhạy thấp, dùng tầm gần',
      'APD (Avalanche Photodiode): có hệ số khuếch đại nội tại, chuẩn công nghiệp nhiều năm',
      'SiPM / SPAD: độ nhạy cực cao phát hiện từng photon đơn lẻ, tối ưu tầm xa',
    ],
    tradeoffs: 'Mạch khuếch đại chuyển trở (TIA) phải cân bằng giữa băng thông cao (giữ sườn xung sắc nét) và nhiễu nhiệt thấp.',
    keyMetric: 'Độ nhạy đỉnh: phát hiện đơn photon (SPAD)',
  },
  {
    id: 'digitizer',
    step: '06',
    title: 'Bộ số hóa TDC / ADC tốc độ cao',
    shortTitle: 'TDC / ADC',
    chapterRef: 'Mục 3.5 & 5.2',
    role: 'Đo thời gian bay Δt với độ phân giải picosecond (TDC trong ToF) hoặc lấy mẫu dạng sóng beat tốc độ cao (ADC trong FMCW).',
    components: [
      'TDC (Time-to-Digital Converter): tiết kiệm chi phí hơn ADC siêu tốc cho ToF',
      'ADC tốc độ cao + Bộ trộn quang: bắt buộc trong hệ thống FMCW Coherent',
    ],
    tradeoffs: 'TDC đạt độ phân giải thời gian cỡ picosecond (~vài mm), trong khi ADC cho phép áp dụng thuật toán lọc số & Matched Filter toàn dạng sóng.',
    keyMetric: 'Độ phân giải thời gian TDC: cấp độ picosecond',
  },
  {
    id: 'dsp',
    step: '07',
    title: 'Khối xử lý FPGA / ASIC & Tái tạo 3D',
    shortTitle: 'FPGA & DSP',
    chapterRef: 'Mục 3.5 & Ch.6',
    role: 'Bộ não thời gian thực: lọc nhiễu (Averaging, Bandpass), phát hiện xung (CFD, Matched Filter), chạy FFT tách Doppler và chuyển đổi tọa độ (X, Y, Z).',
    components: [
      'FPGA / ASIC xử lý song song độ trễ cực thấp',
      'Đồng bộ cảm biến GNSS / IMU cho phương tiện di động',
      'Giao tiếp Ethernet / Automotive Ethernet truyền Point Cloud hàng triệu điểm/giây',
    ],
    tradeoffs: 'Đám mây điểm cực lớn đòi hỏi băng thông truyền dẫn cao và kết hợp AI/Deep Learning để nhận dạng vật thể hiệu quả.',
    keyMetric: 'Truyền dữ liệu: Automotive Ethernet · Point Cloud 3D/4D',
  },
];

interface SystemArchitectureLabProps {
  onOpenReport: () => void;
}

export const SystemArchitectureLab: React.FC<SystemArchitectureLabProps> = ({ onOpenReport }) => {
  const [selectedBlockId, setSelectedBlockId] = useState<string>('laser');
  const activeBlock = SYSTEM_BLOCKS.find((b) => b.id === selectedBlockId) ?? SYSTEM_BLOCKS[0];

  return (
    <section className="space-y-5" aria-label="Cấu trúc hệ thống LiDAR và thông tin bài tập lớn">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Chương 2.1, Chương 3 &amp; Chương 8</span>
            <span aria-hidden="true">·</span>
            <span>Kiến trúc phần cứng, So sánh linh kiện &amp; Hướng phát triển</span>
          </div>
          <h1 className="text-lg font-semibold text-slate-900 mt-0.5">
            Sơ đồ khối hệ thống LiDAR tương tác
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/Huong_Dan_Su_Dung_LiDAR_Lab_BK.md"
            download="Huong_Dan_Su_Dung_LiDAR_Lab_BK.md"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Tải HDSD (.md)
          </a>
          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            Mở toàn văn PDF BTL
          </button>
        </div>
      </div>

      {/* Interactive Signal Chain Diagram */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Nhấp vào từng khối trong chuỗi truyền — thu tín hiệu quang để xem chi tiết kỹ thuật
          </h2>
          <span className="text-xs text-slate-500 hidden sm:inline">7 khối chức năng chính</span>
        </div>

        <div
          className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2"
          role="tablist"
          aria-label="Chuỗi khối chức năng hệ thống LiDAR"
        >
          {SYSTEM_BLOCKS.map((blk) => {
            const selected = blk.id === selectedBlockId;
            return (
              <button
                key={blk.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSelectedBlockId(blk.id)}
                className={`text-left p-3 rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                  selected
                    ? 'bg-sky-50 border-sky-600 text-slate-900'
                    : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className={selected ? 'text-sky-700 font-semibold' : 'text-slate-400'}>
                    {blk.step}
                  </span>
                  <span className="text-slate-400">{blk.chapterRef}</span>
                </div>
                <div className="mt-1.5 text-xs font-semibold leading-snug">{blk.shortTitle}</div>
              </button>
            );
          })}
        </div>

        {/* Selected Block Detail Panel */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-3">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-mono text-xs font-semibold text-sky-700">
                Khối {activeBlock.step}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <h3 className="text-base font-semibold text-slate-900">{activeBlock.title}</h3>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-xs text-slate-500">{activeBlock.chapterRef}</span>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{activeBlock.role}</p>
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-900">Thành phần tiêu biểu:</div>
              <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                {activeBlock.components.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-3 lg:border-l lg:border-slate-200 lg:pl-5">
            <div>
              <div className="text-xs font-semibold text-slate-900">Thông số đặc trưng</div>
              <div className="mt-1 font-mono text-xs text-sky-800 bg-white border border-slate-200 rounded-lg px-3 py-2">
                {activeBlock.keyMetric}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-900">Đánh giá &amp; Đánh đổi kỹ thuật</div>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{activeBlock.tradeoffs}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Hardware Matrices + Report Metadata */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {/* Hardware Trade-offs Matrix */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            So sánh nhanh công nghệ phần cứng LiDAR (Chương 3 &amp; Chương 8)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2 px-3 font-semibold">Hạng mục</th>
                  <th className="py-2 px-3 font-semibold">Phương án A</th>
                  <th className="py-2 px-3 font-semibold">Phương án B / Thế hệ mới</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <td className="py-2.5 px-3 font-medium text-slate-900">Bước sóng Laser</td>
                  <td className="py-2.5 px-3">905 nm (Silicon) — Giá rẻ, giới hạn công suất an toàn mắt</td>
                  <td className="py-2.5 px-3">1550 nm (InGaAs) — Công suất cao 40–100×, xuyên sương mù tốt</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-medium text-slate-900">Cơ chế quét</td>
                  <td className="py-2.5 px-3">Cơ học quay 360° — Cồng kềnh, đắt, dễ mài mòn motor</td>
                  <td className="py-2.5 px-3">MEMS / Solid-State (OPA, Flash) — Nhỏ gọn, bền, tốc độ &gt;100 kHz</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-medium text-slate-900">Cảm biến quang</td>
                  <td className="py-2.5 px-3">PIN / APD — Phổ biến, khuếch đại nội tại ở APD</td>
                  <td className="py-2.5 px-3">SiPM / SPAD — Độ nhạy đơn photon, tối ưu tầm xa &amp; thiếu sáng</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-medium text-slate-900">Hướng phát triển</td>
                  <td className="py-2.5 px-3">Giảm giá thành xuống &lt; 500$ (mục tiêu 100$) cho xe phổ thông</td>
                  <td className="py-2.5 px-3">FMCW 4D + Tích hợp AI/Deep Learning nhận diện trực tiếp Point Cloud</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Academic Project Attribution from Cover Page */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-2.5">
            <div className="text-xs text-slate-500">
              ĐHQG TP.HCM · Trường Đại học Bách Khoa
            </div>
            <h2 className="text-sm font-semibold text-slate-900">
              Báo cáo Bài tập lớn: Công nghệ LiDAR
            </h2>
            <div className="text-xs text-slate-600 space-y-1">
              <div><strong className="text-slate-800">Môn học:</strong> Kỹ thuật Hệ thống Viễn thông</div>
              <div><strong className="text-slate-800">GVHD:</strong> TS. Nguyễn Thanh Tuấn</div>
              <div><strong className="text-slate-800">Lớp / Nhóm:</strong> L03 – Nhóm 11 (Tháng 11, 2025)</div>
            </div>
            <div className="pt-2 border-t border-slate-100">
              <div className="text-xs font-semibold text-slate-800 mb-1.5">Thành viên thực hiện:</div>
              <ol className="text-xs text-slate-600 space-y-1 list-decimal pl-4 font-mono">
                <li className="font-sans">Trần Châu Hoàn Bình</li>
                <li className="font-sans">Huỳnh Quang Thịnh</li>
                <li className="font-sans">Trần Doãn Cường</li>
                <li className="font-sans">Lê Quốc Phú <span className="font-mono text-slate-400">(2312651)</span></li>
                <li className="font-sans">Huỳnh Thiên Phước</li>
              </ol>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
            Mọi công thức, mô hình suy hao, giới hạn vật lý và kịch bản ứng dụng trong phòng thí nghiệm này được xây dựng trực tiếp theo nội dung 8 chương của báo cáo.
          </p>
        </div>
      </div>
    </section>
  );
};
