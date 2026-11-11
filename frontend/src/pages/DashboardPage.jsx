export function DashboardPage() {
  const modules = [
    { title: 'Căn hộ & Hộ khẩu', desc: 'Quản lý hộ gia đình, tách hộ, đổi chủ hộ' },
    { title: 'Nhân khẩu & Tạm trú', desc: 'Biến động nhân khẩu, tạm trú/tạm vắng' },
    { title: 'Khoản thu & Kỳ thu', desc: 'Phí dịch vụ, quản lý, quỹ tự nguyện' },
    { title: 'Thu phí & Biên lai', desc: 'Ghi nhận thanh toán, in biên lai, hủy phiếu' },
    { title: 'Phương tiện gửi xe (v2)', desc: 'Xe máy 70.000đ & Ô tô 1.200.000đ/tháng' },
    { title: 'Thu hộ Điện - Nước - Net (v2)', desc: 'Import bảng kê & đối soát thu hộ' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Tổng quan hệ thống BlueMoon</h1>
        <p className="text-sm text-slate-500 mt-1">
          Khung ứng dụng khởi tạo thành công. Sẵn sàng phát triển các phân hệ v1.0 & v2.0.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {modules.map((m) => (
          <div key={m.title} className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
            <h2 className="font-semibold text-slate-900">{m.title}</h2>
            <p className="text-sm text-slate-600 mt-1">{m.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
