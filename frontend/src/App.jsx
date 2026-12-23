import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { ROLES } from './config/navigation';
import { ProfileChangePasswordPage } from './pages/ProfileChangePasswordPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { ApartmentListPage } from './pages/ApartmentListPage';
import { HouseholdListPage } from './pages/HouseholdListPage';
import { VoluntaryCampaignPage } from './pages/VoluntaryCampaignPage';
import { FeeTypeListPage } from './pages/FeeTypeListPage';
import { BillingPeriodListPage } from './pages/BillingPeriodListPage';
import { BillingPeriodDetailPage } from './pages/BillingPeriodDetailPage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { ReceiptPrintPage } from './pages/ReceiptPrintPage';
import { FeeRateHistoryPage } from './pages/FeeRateHistoryPage';
import { ResidentListPage } from './pages/ResidentListPage';
import { ResidentHistoryPage } from './pages/ResidentHistoryPage';
import { TemporaryResidencePage } from './pages/TemporaryResidencePage';
import { HouseholdDetailPage } from './pages/HouseholdDetailPage';
import { AuthorityExportPage } from './pages/AuthorityExportPage';
import { DebtLookupPage } from './pages/DebtLookupPage';
import { ReportExportPage } from './pages/ReportExportPage';
import { PaymentCollectionPage } from './pages/PaymentCollectionPage';
import { VehicleManagementPage } from './pages/VehicleManagementPage';
import { ParkingFeeSummaryPage } from './pages/ParkingFeeSummaryPage';
import { UtilityImportPage } from './pages/UtilityImportPage';
import { UtilityReconciliationPage } from './pages/UtilityReconciliationPage';
import { PaymentHistoryPage } from './pages/PaymentHistoryPage';
import { VoidPaymentPage } from './pages/VoidPaymentPage';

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

          <Route path="/profile" element={renderProtectedPage(<ProfileChangePasswordPage />)} />

          {/* Residents & Households (v1.0) */}
          <Route path="/apartments" element={renderProtectedPage(<ApartmentListPage />)} />
          <Route path="/households" element={renderProtectedPage(<HouseholdListPage />)} />
          <Route path="/households/:id" element={renderProtectedPage(<HouseholdDetailPage />)} />
          <Route path="/residents" element={renderProtectedPage(<ResidentListPage />)} />
          <Route
            path="/residents/history"
            element={renderProtectedPage(<ResidentHistoryPage />)}
          />
          <Route
            path="/temporary-residences"
            element={renderProtectedPage(<TemporaryResidencePage />)}
          />

          <Route path="/users" element={renderProtectedPage(<UserManagementPage />, [ROLES.ADMIN])} />
          <Route path="/audit-logs" element={renderProtectedPage(<AuditLogPage />, [ROLES.ADMIN])} />

          <Route path="/payments/collect" element={renderProtectedPage(<PaymentCollectionPage />, [ROLES.ADMIN, ROLES.ACCOUNTANT])} />

          {/* Lookup & Reports (v1.0) */}
          <Route path="/debt-lookup" element={renderProtectedPage(<DebtLookupPage />)} />
          <Route
            path="/reports/export"
            element={renderProtectedPage(<ReportExportPage />, [ROLES.ADMIN, ROLES.ACCOUNTANT])}
          />
          <Route
            path="/reports/authority"
            element={renderProtectedPage(<AuthorityExportPage />, [ROLES.ADMIN, ROLES.STAFF])}
          />

          <Route path="/payments/history" element={renderProtectedPage(<PaymentHistoryPage />)} />
          <Route path="/payments/voided" element={renderProtectedPage(<VoidPaymentPage />, [ROLES.ADMIN, ROLES.ACCOUNTANT])} />
          <Route path="/payments/:id/void" element={renderProtectedPage(<VoidPaymentPage />, [ROLES.ADMIN, ROLES.ACCOUNTANT])} />

          <Route path="/voluntary-campaigns" element={renderProtectedPage(<VoluntaryCampaignPage />, [ROLES.ADMIN, ROLES.ACCOUNTANT])} />
          <Route path="/fee-types" element={renderProtectedPage(<FeeTypeListPage />)} />
          <Route path="/fee-types/history" element={renderProtectedPage(<FeeRateHistoryPage />, [ROLES.ADMIN])} />

          <Route path="/billing-periods" element={renderProtectedPage(<BillingPeriodListPage />)} />
          <Route path="/billing-periods/:id" element={renderProtectedPage(<BillingPeriodDetailPage />)} />
          <Route path="/invoices/:id" element={renderProtectedPage(<InvoiceDetailPage />)} />
          <Route path="/receipts/:id" element={renderProtectedPage(<ReceiptPrintPage />)} />

          {/* Extended Services (v2.0) */}
          <Route path="/vehicles" element={renderProtectedPage(<VehicleManagementPage />)} />
          <Route
            path="/parking-fees"
            element={renderProtectedPage(<ParkingFeeSummaryPage />, [ROLES.ADMIN, ROLES.ACCOUNTANT])}
          />
          <Route
            path="/utilities/import"
            element={renderProtectedPage(<UtilityImportPage />, [ROLES.ADMIN, ROLES.ACCOUNTANT])}
          />
          <Route
            path="/utilities/reconciliation"
            element={renderProtectedPage(
              <UtilityReconciliationPage />,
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
