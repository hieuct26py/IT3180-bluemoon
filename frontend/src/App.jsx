import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { ROLES } from './config/navigation';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ModulePlaceholderPage } from './pages/ModulePlaceholderPage';

const ALL_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.STAFF];

function renderProtectedPage(element, allowedRoles = ALL_ROLES) {
  return (
    <ProtectedRoute allowedRoles={allowedRoles}>
      <Layout>{element}</Layout>
    </ProtectedRoute>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={renderProtectedPage(<DashboardPage />)} />

          {/* Residents & Households (v1.0) */}
          <Route
            path="/apartments"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Quản lý Căn hộ"
                description="Danh mục căn hộ 30 tầng, diện tích và trạng thái sử dụng."
              />
            )}
          />
          <Route
            path="/households"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Quản lý Hộ khẩu"
                description="Hồ sơ hộ gia đình gắn với căn hộ và chủ hộ."
              />
            )}
          />
          <Route
            path="/households/:id"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Chi tiết Hộ khẩu"
                description="Thông tin thành viên, tách hộ, đổi chủ hộ và lịch sử nộp phí."
              />
            )}
          />
          <Route
            path="/residents"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Quản lý Nhân khẩu"
                description="Danh sách nhân khẩu đang cư trú và thông tin định danh."
              />
            )}
          />
          <Route
            path="/residents/history"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Lịch sử Biến động Nhân khẩu"
                description="Theo dõi chuyển đến, chuyển đi, tách hộ và đổi chủ hộ."
              />
            )}
          />
          <Route
            path="/temporary-residences"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Quản lý Tạm trú / Tạm vắng"
                description="Đăng ký, gia hạn và kết thúc tạm trú, tạm vắng."
              />,
              [ROLES.ADMIN, ROLES.STAFF]
            )}
          />

          {/* Lookup & Reports (v1.0) */}
          <Route
            path="/debt-lookup"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Tra cứu Công nợ"
                description="Lọc danh sách hộ còn nợ theo kỳ thu, tầng và trạng thái hóa đơn."
              />
            )}
          />
          <Route
            path="/reports/export"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Xuất Báo cáo Excel / CSV"
                description="Kết xuất sổ thu phí tháng và sổ quỹ đóng góp tự nguyện."
              />,
              [ROLES.ADMIN, ROLES.ACCOUNTANT]
            )}
          />
          <Route
            path="/reports/authority"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Xuất Dữ liệu Cơ quan chức năng"
                description="Trích xuất danh sách hộ khẩu, nhân khẩu và tạm trú/tạm vắng."
              />,
              [ROLES.ADMIN, ROLES.STAFF]
            )}
          />

          {/* Extended Services (v2.0) */}
          <Route
            path="/vehicles"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Quản lý Phương tiện gửi xe"
                description="Đăng ký, cập nhật và ngừng gửi xe máy, ô tô theo hộ."
                version="v2.0"
              />
            )}
          />
          <Route
            path="/parking-fees"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Tổng hợp Phí gửi xe"
                description="Tính và theo dõi phí gửi xe hàng tháng gộp vào kỳ thu."
                version="v2.0"
              />,
              [ROLES.ADMIN, ROLES.ACCOUNTANT]
            )}
          />
          <Route
            path="/utilities/import"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Import Thu hộ Điện - Nước - Internet"
                description="Tải file mẫu, kiểm tra lỗi từng dòng và phát hành bảng kê thu hộ."
                version="v2.0"
              />,
              [ROLES.ADMIN, ROLES.ACCOUNTANT]
            )}
          />
          <Route
            path="/utilities/reconciliation"
            element={renderProtectedPage(
              <ModulePlaceholderPage
                title="Đối soát Thu hộ Dịch vụ"
                description="Thống kê và xuất bảng đối soát thu hộ tách bạch doanh thu BQT."
                version="v2.0"
              />,
              [ROLES.ADMIN, ROLES.ACCOUNTANT]
            )}
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
