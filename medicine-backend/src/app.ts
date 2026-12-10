// Tạo Express app (mở cổng ở index.ts). Express 5 tự bắt lỗi async nên route không cần try/catch.

import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { allowedOperations, requireAccess } from './auth/access.js';
import type { VerifyIdentity } from './auth/identity.js';
import { errorCode, notFound, toErrorResponse } from './errors.js';
import type { BasicInformationRepository } from './modules/basic-information/repository.js';
import { createBasicInformationRouter } from './modules/basic-information/routes.js';
import { createDemographicsEditRouter, type DemographicsEditor } from './modules/demographics/edit.js';
import type { DemographicsRepository } from './modules/demographics/repository.js';
import { createDemographicsRouter } from './modules/demographics/routes.js';
import type { MeasurementsRepository } from './modules/measurements/repository.js';
import { createMeasurementsEditRouter, type MeasurementsEditor } from './modules/measurements/edit.js';
import { createMeasurementsRouter } from './modules/measurements/routes.js';
import type { Prescription } from './modules/exports/prescription/excel.js';
import { createPrescriptionRouter } from './modules/exports/prescription/routes.js';
import type { VisitScheduleExport } from './modules/exports/visit-schedule/excel.js';
import { createVisitScheduleRouter } from './modules/exports/visit-schedule/routes.js';
import { createSearchRouter } from './modules/search/routes.js';
import type { SearchService } from './modules/search/types.js';

// index.ts truyền đồ thật, test truyền đồ giả
export interface AppDependencies {
  checkDatabase: () => Promise<void>;
  verifyIdentity: VerifyIdentity;
  frontendOrigin: string;
  search: SearchService;
  basicInformation: BasicInformationRepository;
  demographics: DemographicsRepository;
  measurements: MeasurementsRepository;
  visitSchedule: VisitScheduleExport;
  prescription: Prescription;
  editor?: MeasurementsEditor;
  demographicsEditor?: DemographicsEditor;
  editablePtids?: string[];
}

export const createApp = ({
  checkDatabase,
  verifyIdentity,
  frontendOrigin,
  search,
  basicInformation,
  demographics,
  measurements,
  visitSchedule,
  prescription,
  editor,
  demographicsEditor,
  editablePtids = [],
}: AppDependencies) => {
  const app = express();
  app.disable('x-powered-by');

  // exposedHeaders: để frontend đọc được tên file Excel
  app.use(cors({ origin: [frontendOrigin], methods: ['GET', 'POST', 'PATCH', 'DELETE'], exposedHeaders: ['Content-Disposition'] }));

  // Không cần đăng nhập vì không có dữ liệu bệnh nhân
  app.get('/api/medicine/status', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    await checkDatabase();
    res.json({ status: 'ok', database: 'connected' });
  });

  app.get('/api/medicine/access', requireAccess(verifyIdentity, 'medicine.enter'), (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ access: 'granted', allowed: allowedOperations(res.locals.identity) });
  });

  app.use('/api/medicine', createSearchRouter({ verifyIdentity, search }));
  app.use('/api/medicine', createBasicInformationRouter({ verifyIdentity, search, repository: basicInformation }));
  app.use('/api/medicine', createPrescriptionRouter({ verifyIdentity, search, prescription }));
  app.use('/api/medicine', createDemographicsRouter({ verifyIdentity, search, repository: demographics }));
  app.use('/api/medicine', createMeasurementsRouter({ verifyIdentity, search, repository: measurements }));
  app.use('/api/medicine', createVisitScheduleRouter({ verifyIdentity, search, visitSchedule }));

  if (editor) app.use('/api/medicine', createMeasurementsEditRouter({ verifyIdentity, search, editor, editablePtids }));

  if (demographicsEditor) {
    app.use('/api/medicine', createDemographicsEditRouter({ verifyIdentity, search, editor: demographicsEditor, editablePtids }));
  }

  app.use((_req, _res, next) => {
    next(notFound());
  });

  // Bộ xử lý lỗi (Express nhận ra nhờ đủ 4 tham số)
  app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
    const { status, body } = toErrorResponse(error);

    // Lỗi 5xx chỉ ghi mã lỗi gốc, không ghi chi tiết
    if (status >= 500) {
      const cause = error instanceof Error ? error.cause : undefined;
      const causeCode = errorCode(cause);
      const detail = causeCode ? ` (${causeCode})` : '';
      console.error(`Medicine API ${req.method} ${req.path} -> ${status} ${body.error.code}${detail}`);
    }

    res.status(status).json(body);
  });

  return app;
};
