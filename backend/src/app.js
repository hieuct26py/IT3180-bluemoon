const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const healthRoutes = require('./routes/health.routes');
const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const auditLogRoutes = require('./routes/auditLog.routes');
const apartmentRoutes = require('./routes/apartment.routes');
const householdRoutes = require('./routes/household.routes');
const authorityExportRoutes = require('./routes/authorityExport.routes');
const temporaryResidenceRoutes = require('./routes/temporaryResidence.routes');
const residentRoutes = require('./routes/resident.routes');
const feeTypeRoutes = require('./routes/feeType.routes');
const voluntaryCampaignRoutes = require('./routes/voluntaryCampaign.routes');
const billingPeriodRoutes = require('./routes/billingPeriod.routes');
const invoiceRoutes = require('./routes/invoice.routes');
const statsRoutes = require('./routes/stats.routes');
const paymentRoutes = require('./routes/payment.routes');
const utilityRoutes = require('./routes/utility.routes');
const reportRoutes = require('./routes/report.routes');
const vehicleRoutes = require('./routes/vehicle.routes');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');
const {
  createCorsOptions,
  createHelmetOptions,
  createGlobalRateLimiter,
} = require('./middlewares/security');
const { DomainEventBus } = require('./events/DomainEventBus');
const { AuditLogObserver } = require('./events/observers/AuditLogObserver');
const { InvoiceStatusObserver } = require('./events/observers/InvoiceStatusObserver');

// Register domain observers once at startup
const eventBus = DomainEventBus.getInstance();
eventBus.subscribe(new AuditLogObserver());
eventBus.subscribe(new InvoiceStatusObserver());

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet(createHelmetOptions()));
  app.use(cors(createCorsOptions()));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api', createGlobalRateLimiter());
  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/audit-logs', auditLogRoutes);
  app.use('/api/apartments', apartmentRoutes);
  app.use('/api/households', householdRoutes);
  app.use('/api/residents/authority-export', authorityExportRoutes);
  app.use('/api/temporary-residences', temporaryResidenceRoutes);
  app.use('/api/residents', residentRoutes);
  app.use('/api/fee-types', feeTypeRoutes);
  app.use('/api/voluntary-campaigns', voluntaryCampaignRoutes);
  app.use('/api/billing-periods', billingPeriodRoutes);
  app.use('/api/invoices', invoiceRoutes);
  app.use('/api/stats', statsRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/utilities', utilityRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/vehicles', vehicleRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
