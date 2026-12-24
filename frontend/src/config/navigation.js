import {
  HeartHandshake,
  Tags,
  CalendarDays,
  Building,
  Car,
  ClipboardList,
  FileSpreadsheet,
  FileUp,
  History,
  Home,
  LayoutDashboard,
  ParkingSquare,
  ReceiptText,
  Scale,
  ScrollText,
  SearchCheck,
  ShieldCheck,
  UserCog,
  Users,
  UserRound,
  Wallet,
} from 'lucide-react';

export const ROLES = {
  ADMIN: 'ADMIN',
  ACCOUNTANT: 'ACCOUNTANT',
  STAFF: 'STAFF',
};

const ALL_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTANT, ROLES.STAFF];

export const NAV_GROUPS = [
  {
    group: 'Tổng quan',
    items: [
      {
        label: 'Dashboard KPI',
        to: '/',
        icon: LayoutDashboard,
        allowedRoles: ALL_ROLES,
      },
      {
        label: 'Hồ sơ cá nhân',
        to: '/profile',
        icon: UserRound,
        allowedRoles: ALL_ROLES,
      },
    ],
  },
  {
    group: 'Hệ thống',
    items: [
      { label: 'Quản lý tài khoản', to: '/users', icon: UserCog, allowedRoles: [ROLES.ADMIN] },
      { label: 'Nhật ký kiểm toán', to: '/audit-logs', icon: ScrollText, allowedRoles: [ROLES.ADMIN] },
    ],
  },
  {
    group: 'Cư dân & Căn hộ',
    items: [
      {
        label: 'Căn hộ',
        to: '/apartments',
        icon: Building,
        allowedRoles: ALL_ROLES,
      },
      {
        label: 'Hộ khẩu',
        to: '/households',
        icon: Home,
        allowedRoles: ALL_ROLES,
      },
      {
        label: 'Nhân khẩu',
        to: '/residents',
        icon: Users,
        allowedRoles: ALL_ROLES,
      },
      {
        label: 'Biến động nhân khẩu',
        to: '/residents/history',
        icon: History,
        allowedRoles: ALL_ROLES,
      },
      {
        label: 'Tạm trú / Tạm vắng',
        to: '/temporary-residences',
        icon: ClipboardList,
        allowedRoles: ALL_ROLES,
      },
    ],
  },
  {
    group: 'Tài chính',
    items: [
      { label: 'Thu phí', to: '/payments/collect', icon: Wallet, allowedRoles: [ROLES.ADMIN, ROLES.ACCOUNTANT] },
      { label: 'Quỹ tự nguyện', to: '/voluntary-campaigns', icon: HeartHandshake, allowedRoles: [ROLES.ADMIN, ROLES.ACCOUNTANT] },
      { label: 'Khoản thu', to: '/fee-types', icon: Tags, allowedRoles: ALL_ROLES },
      { label: 'Kỳ thu và hóa đơn', to: '/billing-periods', icon: CalendarDays, allowedRoles: ALL_ROLES },
      { label: 'Lịch sử thu', to: '/payments/history', icon: ReceiptText, allowedRoles: ALL_ROLES },
    ],
  },
  {
    group: 'Thống kê & Báo cáo',
    items: [
      {
        label: 'Tra cứu công nợ',
        to: '/debt-lookup',
        icon: SearchCheck,
        allowedRoles: ALL_ROLES,
      },
      {
        label: 'Xuất báo cáo',
        to: '/reports/export',
        icon: FileSpreadsheet,
        allowedRoles: [ROLES.ADMIN, ROLES.ACCOUNTANT],
      },
      {
        label: 'Xuất cơ quan chức năng',
        to: '/reports/authority',
        icon: ShieldCheck,
        allowedRoles: [ROLES.ADMIN, ROLES.STAFF],
      },
    ],
  },
  {
    group: 'Dịch vụ mở rộng (v2.0)',
    items: [
      {
        label: 'Phương tiện gửi xe',
        to: '/vehicles',
        icon: Car,
        allowedRoles: ALL_ROLES,
      },
      {
        label: 'Tổng hợp phí gửi xe',
        to: '/parking-fees',
        icon: ParkingSquare,
        allowedRoles: [ROLES.ADMIN, ROLES.ACCOUNTANT],
      },
      {
        label: 'Import thu hộ dịch vụ',
        to: '/utilities/import',
        icon: FileUp,
        allowedRoles: [ROLES.ADMIN, ROLES.ACCOUNTANT],
      },
      {
        label: 'Đối soát thu hộ',
        to: '/utilities/reconciliation',
        icon: Scale,
        allowedRoles: [ROLES.ADMIN, ROLES.ACCOUNTANT],
      },
    ],
  },
];
