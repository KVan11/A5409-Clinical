import { appendFile } from 'node:fs/promises';
import express from 'express';
import type { Queryable } from '../db.js';
import { databaseUnavailable, forbidden, invalidRequest } from '../errors.js';
import type { SearchService } from './search/types.js';

export const TIME_ZONE = 'Asia/Ho_Chi_Minh';

// Ngày ký là 0 giờ hôm nay theo giờ Việt Nam
export const TODAY = `date_trunc('day', now() AT TIME ZONE '${TIME_ZONE}') AT TIME ZONE '${TIME_ZONE}'`;

export const jsonBody = express.json({ limit: '10kb' });

// Giữ giá trị cũ để điền lại khi cần (*.log đã được git bỏ qua)
export const writeBackup = (line: string) => appendFile('edit-backup.log', line + '\n', 'utf8');

// Chạy một câu SQL; database lỗi thì báo không kết nối được
export const createRun = (db: Queryable) => async (text: string, values: unknown[]) => {
  try {
    return (await db.query(text, values)).rows;
  } catch (error) {
    throw databaseUnavailable(error);
  }
};

// Số phiếu hoặc số dòng trên địa chỉ phải là số nguyên dương
export const readId = (value: unknown, message: string) => {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,8}$/.test(value)) throw invalidRequest(message);
  return Number(value);
};

// Quyền theo bảng Roles kiểm tra ở router; ở đây chỉ cần người tham gia có PTID
export const createSubjectGuard = (search: SearchService) => {
  // PTID lấy từ database; không có thì trả null
  const editableSubject = async (subjectRef: unknown) =>
    (await search.getSubject(typeof subjectRef === 'string' ? subjectRef : '')).ptid;
  const requireSubject = async (subjectRef: unknown) => {
    const ptid = await editableSubject(subjectRef);
    if (ptid === null) throw forbidden();
    return ptid;
  };
  return { editableSubject, requireSubject };
};
