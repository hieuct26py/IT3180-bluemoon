const { AppError } = require('../middlewares/errorHandler');
const { createDefaultReportExporter } = require('../patterns/strategies/export');
const { PrismaReportRepository } = require('../repositories/prisma/PrismaReportRepository');

/**
 * Nghiệp vụ kết xuất báo cáo tài chính (FR-20) áp dụng Strategy Pattern (`IReportExportStrategy`).
 */
class ReportService {
  constructor({
    reportRepository = new PrismaReportRepository(),
    reportExporter = createDefaultReportExporter(),
  } = {}) {
    this.reportRepository = reportRepository;
    this.reportExporter = reportExporter;
  }

  async exportMonthlyReport({ billingPeriodId, format = 'xlsx' }) {
    const data = await this.reportRepository.findMonthlyReportData(billingPeriodId);
    if (!data) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy kỳ thu yêu cầu.');
    }

    const { billingPeriod, invoices = [] } = data;

    // Tập hợp danh sách cột khoản thu duy nhất theo thứ tự xuất hiện
    const feeKeyByName = new Map();
    for (const invoice of invoices) {
      for (const item of invoice.items || []) {
        if (!feeKeyByName.has(item.feeName)) {
          feeKeyByName.set(item.feeName, `fee_${feeKeyByName.size}`);
        }
      }
    }

    const feeColumns = Array.from(feeKeyByName.entries()).map(([feeName, key]) => ({
      key,
      header: feeName,
      width: 18,
      isCurrency: true,
    }));

    const columns = [
      { key: 'stt', header: 'STT', width: 6 },
      { key: 'apartmentCode', header: 'Căn hộ', width: 12 },
      { key: 'householdCode', header: 'Mã hộ', width: 14 },
      { key: 'headFullName', header: 'Chủ hộ', width: 24 },
      ...feeColumns,
      { key: 'totalAmount', header: 'Tổng phải thu', width: 16, isCurrency: true },
      { key: 'paidAmount', header: 'Đã thu', width: 16, isCurrency: true },
      { key: 'remainingAmount', header: 'Còn nợ', width: 16, isCurrency: true },
      { key: 'status', header: 'Trạng thái', width: 14 },
    ];

    const summaryTotals = {
      totalAmount: 0,
      paidAmount: 0,
      remainingAmount: 0,
    };
    for (const col of feeColumns) {
      summaryTotals[col.key] = 0;
    }

    const rows = invoices.map((invoice, index) => {
      const feeAmounts = {};
      for (const col of feeColumns) {
        feeAmounts[col.key] = 0;
      }
      for (const item of invoice.items || []) {
        const key = feeKeyByName.get(item.feeName);
        if (key) {
          const amt = Number(item.amount || 0);
          feeAmounts[key] += amt;
          summaryTotals[key] += amt;
        }
      }

      const totalAmount = Number(invoice.totalAmount || 0);
      const paidAmount = Number(invoice.paidAmount || 0);
      const remainingAmount = Math.max(0, totalAmount - paidAmount);

      summaryTotals.totalAmount += totalAmount;
      summaryTotals.paidAmount += paidAmount;
      summaryTotals.remainingAmount += remainingAmount;

      return {
        stt: index + 1,
        apartmentCode: invoice.household?.apartment?.code ?? '',
        householdCode: invoice.household?.householdCode ?? '',
        headFullName: invoice.household?.headResident?.fullName ?? '',
        ...feeAmounts,
        totalAmount,
        paidAmount,
        remainingAmount,
        status: invoice.status,
      };
    });

    const summaryRow = {
      stt: '',
      apartmentCode: 'TỔNG CỘNG',
      householdCode: '',
      headFullName: `${rows.length} hộ`,
      ...summaryTotals,
      status: '',
    };

    const reportSpec = {
      title: `BÁO CÁO THU PHÍ CHUNG CƯ BLUEMOON — ${billingPeriod.name || billingPeriod.code}`,
      subtitle: `Mã kỳ thu: ${billingPeriod.code} | Ngày xuất: ${new Date().toISOString().slice(0, 10)}`,
      sheets: [
        {
          name: `Ky ${billingPeriod.code}`,
          columns,
          rows,
          summaryRow,
        },
      ],
    };

    const exported = await this.reportExporter.export(format, reportSpec);
    return {
      buffer: exported.buffer,
      contentType: exported.contentType,
      filename: `bluemoon-${billingPeriod.code}.${exported.extension}`,
    };
  }

  /**
   * Xuất Sổ danh sách các hộ góp quỹ tự nguyện bám sát biểu mẫu Hình 1-1:
   * STT | Căn hộ/Chủ hộ | Mã hộ | <từng quỹ đóng góp> | Tổng cộng | Ký nhận
   */
  async exportVoluntaryReport({ feeTypeId, from, to, format = 'xlsx' } = {}) {
    const { feeTypes = [], payments = [] } = await this.reportRepository.findVoluntaryReportData({
      feeTypeId,
      from,
      to,
    });

    const fundKeyById = new Map();
    const fundColumns = feeTypes.map((ft, idx) => {
      const key = `fund_${idx}`;
      fundKeyById.set(ft.id, key);
      return {
        key,
        header: ft.name,
        width: 20,
        isCurrency: true,
      };
    });

    // Gom theo từng hộ đã có ít nhất 1 giao dịch COMPLETED
    const householdMap = new Map();
    for (const payment of payments) {
      const key = fundKeyById.get(payment.feeTypeId);
      if (!key) {
        continue;
      }

      const hId = payment.householdId;
      if (!householdMap.has(hId)) {
        const aptCode = payment.household?.apartment?.code ?? '';
        const headName = payment.household?.headResident?.fullName ?? '';
        const entry = {
          apartmentCode: aptCode,
          householdCode: payment.household?.householdCode ?? '',
          apartmentAndHead: headName ? `${aptCode} - ${headName}` : aptCode,
          totalAmount: 0,
          signature: '',
        };
        for (const col of fundColumns) {
          entry[col.key] = 0;
        }
        householdMap.set(hId, entry);
      }

      const amount = Number(payment.amount || 0);
      const entry = householdMap.get(hId);
      entry[key] += amount;
      entry.totalAmount += amount;
    }

    const sortedEntries = Array.from(householdMap.values()).sort((a, b) =>
      String(a.apartmentCode || a.householdCode).localeCompare(
        String(b.apartmentCode || b.householdCode)
      )
    );

    const summaryTotals = { totalAmount: 0 };
    for (const col of fundColumns) {
      summaryTotals[col.key] = 0;
    }

    const rows = sortedEntries.map((entry, idx) => {
      for (const col of fundColumns) {
        summaryTotals[col.key] += entry[col.key];
      }
      summaryTotals.totalAmount += entry.totalAmount;

      return {
        stt: idx + 1,
        apartmentAndHead: entry.apartmentAndHead,
        householdCode: entry.householdCode,
        ...Object.fromEntries(fundColumns.map((col) => [col.key, entry[col.key]])),
        totalAmount: entry.totalAmount,
        signature: '',
      };
    });

    const columns = [
      { key: 'stt', header: 'STT', width: 6 },
      { key: 'apartmentAndHead', header: 'Căn hộ / Chủ hộ', width: 28 },
      { key: 'householdCode', header: 'Mã hộ', width: 14 },
      ...fundColumns,
      { key: 'totalAmount', header: 'Tổng cộng', width: 16, isCurrency: true },
      { key: 'signature', header: 'Ký nhận', width: 18 },
    ];

    const summaryRow = {
      stt: '',
      apartmentAndHead: 'TỔNG CỘNG',
      householdCode: `${rows.length} hộ`,
      ...summaryTotals,
      signature: '',
    };

    const reportSpec = {
      title: 'DANH SÁCH CÁC HỘ GÓP QUỸ TỰ NGUYỆN — CHUNG CƯ BLUEMOON',
      subtitle: `Ngày xuất: ${new Date().toISOString().slice(0, 10)} | Chỉ thống kê phiếu thu đã hoàn thành (COMPLETED)`,
      sheets: [
        {
          name: 'So Quy Tu Nguyen',
          columns,
          rows,
          summaryRow,
        },
      ],
    };

    const exported = await this.reportExporter.export(format, reportSpec);
    return {
      buffer: exported.buffer,
      contentType: exported.contentType,
      filename: `bluemoon-voluntary-fund.${exported.extension}`,
    };
  }
}

module.exports = { ReportService };
