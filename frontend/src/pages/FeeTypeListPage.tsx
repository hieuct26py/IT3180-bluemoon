import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { DataTable } from '../components/ui/DataTable';
import { StatusBadge } from '../components/ui/StatusBadge';
import { FormField } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';
import {
  Heading,
  link,
  money,
  primary,
  secondary,
  useAction,
  useFinanceList,
  useFinanceRole,
} from '../components/finance/FinanceUI';
import { financeService as api, type Fee } from '../services/financeService';

const categories: Record<string, string> = {
  MANDATORY: 'Bắt buộc',
  VOLUNTARY: 'Tự nguyện',
  PARKING: 'Gửi xe',
  UTILITY: 'Thu hộ',
};
const methods: Record<string, string> = {
  BY_AREA: 'Theo diện tích',
  FIXED: 'Cố định',
  VOLUNTARY: 'Tự nguyện',
  PER_VEHICLE: 'Theo xe',
  UTILITY_IMPORT: 'Theo bảng kê',
};
const blank = {
  id: '',
  code: '',
  name: '',
  category: 'MANDATORY',
  calculationMethod: 'FIXED',
  unitPrice: 0,
  unit: 'hộ',
  isActive: true,
};

function formatRate(fee: Fee) {
  if (fee.category === 'VOLUNTARY') return 'Tùy tâm';
  const unit = fee.unit?.trim().replace(/^(?:VND|đ)(?:\s*\/\s*|$)/i, '').replace(/^m2\b/, 'm²');
  return money(fee.unitPrice) + (unit ? ' / ' + unit : '');
}

export function FeeTypeListPage() {
  const { admin, canCollect } = useFinanceRole();
  const { table, filter, filters, resetFilters, refresh } = useFinanceList(api.fees);
  const [selected, setSelected] = useState<Fee | null>(null);
  const { busy, error, setError, run, toast } = useAction();
  const open = (fee: Fee) => {
    setError('');
    setSelected(fee);
  };
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !canCollect || busy) return;
    const form = new FormData(event.currentTarget);
    const code = String(form.get('code') ?? selected.code)
      .trim()
      .toUpperCase();
    const name = String(form.get('name')).trim();
    const unitPrice = Number(form.get('unitPrice'));
    const calculationMethod = String(form.get('calculationMethod') ?? selected.calculationMethod);
    if (!name || !code) return setError('Hãy nhập mã và tên khoản thu.');
    if (!Number.isSafeInteger(unitPrice) || unitPrice < 0)
      return setError('Đơn giá phải là số nguyên không âm.');
    if (['SERVICE_FEE', 'MANAGEMENT_FEE'].includes(code) && calculationMethod !== 'BY_AREA')
      return setError('Phí dịch vụ và phí quản lý phải tính theo diện tích.');
    if (code === 'SERVICE_FEE' && (unitPrice < 2500 || unitPrice > 16500))
      return setError('Phí dịch vụ từ 2.500 đến 16.500 đ/m².');
    if (code === 'MANAGEMENT_FEE' && unitPrice < 7000)
      return setError('Phí quản lý tối thiểu 7.000 đ/m².');
    const body = {
      name,
      unitPrice,
      calculationMethod,
      unit: String(form.get('unit') || '').trim() || null,
      isActive: form.has('active'),
    };
    await run(async () => {
      if (selected.id) await api.updateFee(selected.id, body);
      else await api.createFee({ ...body, category: 'MANDATORY', code });
      setSelected(null);
      refresh();
    }, 'Đã lưu khoản thu.');
  }
  const columns = [
    {
      key: 'code',
      label: 'Mã',
      render: (row: Fee) => <span className="font-mono text-xs">{row.code}</span>,
    },
    { key: 'name', label: 'Khoản thu' },
    { key: 'category', label: 'Nhóm', render: (row: Fee) => categories[row.category] },
    {
      key: 'unitPrice',
      label: 'Đơn giá',
      align: 'right',
      render: formatRate,
    },
    {
      key: 'isActive',
      label: 'Trạng thái',
      render: (row: Fee) => (
        <StatusBadge tone={row.isActive ? 'success' : 'neutral'}>
          {row.isActive ? 'Đang áp dụng' : 'Đã ngừng'}
        </StatusBadge>
      ),
    },
    ...(canCollect
      ? [
          {
            key: 'edit',
            label: 'Thao tác',
            render: (row: Fee) => (
              <button
                className={link}
                onClick={() => open(row)}
                aria-label={'Chỉnh sửa ' + row.name}
              >
                Chỉnh sửa
              </button>
            ),
          },
        ]
      : []),
  ];
  return (
    <section className="space-y-5">
      <Heading
        title="Danh mục khoản thu"
        subtitle="Đổi đơn giá chỉ ảnh hưởng đến hóa đơn phát hành sau đó."
      >
        {admin && (
          <Link className={secondary} to="/fee-types/history">
            Lịch sử đơn giá
          </Link>
        )}
        {canCollect && (
          <button className={primary} onClick={() => open(blank)}>
            Thêm khoản thu
          </button>
        )}
      </Heading>
      <div className="flex flex-wrap gap-3">
        <FormField
          as="select"
          label="Nhóm khoản thu"
          value={String(filters.category ?? '')}
          onChange={(e) => filter('category', e.target.value)}
        >
          <option value="">Tất cả nhóm</option>
          {Object.entries(categories).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </FormField>
        <FormField
          as="select"
          label="Áp dụng"
          value={String(filters.isActive ?? '')}
          onChange={(e) => filter('isActive', e.target.value)}
        >
          <option value="">Mọi trạng thái</option>
          <option value="true">Đang áp dụng</option>
          <option value="false">Đã ngừng</option>
        </FormField>
        <button
          type="button"
          onClick={resetFilters}
          disabled={!filters.category && !filters.isActive && !filters.search}
          className="self-end rounded-lg px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:text-slate-400"
        >
          Xóa bộ lọc
        </button>
      </div>
      <div className="max-sm:[&_thead]:sr-only max-sm:[&_tbody_tr]:grid max-sm:[&_tbody_tr]:grid-cols-2
        max-sm:[&_tbody_tr]:py-3 max-sm:[&_td]:py-1 max-sm:[&_td:nth-child(-n+2)]:col-span-2
        max-sm:[&_td]:break-words max-sm:[&_td]:min-w-0">
        <DataTable
          {...table}
          caption="Các khoản thu"
          columns={columns}
          searchLabel="Tìm theo tên hoặc mã khoản thu"
        />
      </div>
      {selected && (
        <Modal
          isOpen
          title={selected.id ? 'Chỉnh sửa khoản thu' : 'Thêm khoản thu bắt buộc'}
          busy={busy}
          onClose={() => setSelected(null)}
        >
          <form onSubmit={save} className="space-y-4">
            <FormField
              label="Mã khoản thu"
              name="code"
              required
              minLength={2}
              maxLength={50}
              pattern="[A-Za-z0-9_\-]{2,50}"
              defaultValue={selected.code}
              disabled={!!selected.id}
            />
            <FormField
              label="Tên khoản thu"
              name="name"
              required
              maxLength={150}
              defaultValue={selected.name}
            />
            <FormField
              label="Cách tính"
              as="select"
              name="calculationMethod"
              defaultValue={selected.calculationMethod}
              disabled={selected.category !== 'MANDATORY' || ['SERVICE_FEE', 'MANAGEMENT_FEE'].includes(selected.code)}
            >
              {Object.entries(methods)
                .filter(
                  ([k]) => k === selected.calculationMethod || ['BY_AREA', 'FIXED'].includes(k)
                )
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField
                type="number"
                name="unitPrice"
                label="Đơn giá (đ)"
                min={0}
                step={1}
                required
                defaultValue={selected.unitPrice}
                readOnly={selected.category === 'VOLUNTARY'}
              />
              <FormField
                label="Đơn vị"
                name="unit"
                maxLength={40}
                defaultValue={selected.unit ?? ''}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="active" defaultChecked={selected.isActive} />
              Đang áp dụng
            </label>
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            <button className={primary} disabled={busy}>
              {busy ? 'Đang lưu…' : 'Lưu khoản thu'}
            </button>
          </form>
        </Modal>
      )}
      {toast}
    </section>
  );
}
