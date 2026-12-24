// Đơn thuốc CLI-18: lấy dữ liệu, áp quy tắc VBA (rules.ts), Python (python/prescription.py) điền mẫu.

import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportFailed, exportNotReady, invalidRequest } from '../../../errors.js';
import { runLog } from '../../../shell/exportLog.js';
import { ShellExecError, shellExecAsync } from '../../../shell/shellExec.js';
import type { PrescriptionRepository, Week } from './repository.js';
import { buildSheets, weekPattern } from './rules.js';

export const PRESCRIPTION_SCRIPT = fileURLToPath(new URL('../../../../python/prescription.py', import.meta.url));
export const PRESCRIPTION_TEMPLATE = fileURLToPath(new URL('../../../../templates/A5409_CLI_18.xlsx', import.meta.url));
const TIMEOUT_MS = 30_000;

export const createPrescription = ({
  repository,
  python,
  templatePath = PRESCRIPTION_TEMPLATE,
  scriptPath = PRESCRIPTION_SCRIPT,
  timeoutMs = TIMEOUT_MS,
  tempRoot = tmpdir(),
}: {
  repository: PrescriptionRepository;
  python: string; // lệnh chạy Python, xem config.ts
  templatePath?: string;
  scriptPath?: string;
  timeoutMs?: number;
  tempRoot?: string;
}) => {
  const requireWeek = async (weekId: number): Promise<Week> => {
    const week = await repository.findWeek(weekId);
    if (!week) throw invalidRequest('Tuần không hợp lệ.');
    return week;
  };

  const weightOf = (ptid: string, week: Week) =>
    week.tuan === null ? Promise.resolve(null) : repository.findWeight(ptid, weekPattern(week.tuan));

  return {
    listWeeks: () => repository.listWeeks(),

    // Ô Nhóm và Cân nặng hiện trên form
    async preview(ptid: string | null, weekId: number | null) {
      if (ptid === null) return { nhom: null, canNang: null };
      const enrollment = await repository.findEnrollment(ptid);
      const canNang = weekId === null ? null : await weightOf(ptid, await requireWeek(weekId));
      return { nhom: enrollment?.nhom ?? null, canNang };
    },

    // Nút "In Đơn thuốc nghiên cứu lâm sàng"
    async generate(ptid: string | null, weekId: number, onLog?: (log: string) => void): Promise<Buffer> {
      if (ptid === null) throw exportNotReady('Người tham gia chưa có PTID.');
      const week = await requireWeek(weekId);
      const enrollment = await repository.findEnrollment(ptid);
      if (!enrollment?.sid) throw exportNotReady(`PTID ${ptid} chưa có SID!`);
      if (!enrollment.nhom) throw exportNotReady(`PTID ${ptid} chưa có Nhóm.`);

      const sheets = buildSheets({
        ptid,
        sid: enrollment.sid,
        nhom: enrollment.nhom,
        weekId: week.id,
        tuan: week.tuan,
        moTa: week.moTa,
        canNang: await weightOf(ptid, week),
      });
      if (!sheets.some((sheet) => sheet.visible)) throw exportNotReady(`Không có mẫu đơn thuốc cho nhóm ${enrollment.nhom}.`);

      // Thư mục tạm riêng cho mỗi request
      const dir = await mkdtemp(join(tempRoot, 'medicine-cli18-'));
      const output = join(dir, 'DonThuoc.xlsx');
      const args = [scriptPath, '--template', templatePath, '--output', output];
      try {
        const result = await shellExecAsync(python, args, { input: JSON.stringify({ sheets }), timeoutMs });
        onLog?.(runLog(python, args, result));
        return await readFile(output);
      } catch (error) {
        const log = error instanceof ShellExecError ? runLog(python, args, error) : undefined;
        throw exportFailed(error, log);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
  };
};

export type Prescription = ReturnType<typeof createPrescription>;
