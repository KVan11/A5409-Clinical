import { basename } from 'node:path';
import { ShellExecError, type ShellExecResult } from './shellExec.js';

// Header chỉ chứa ASCII và có giới hạn kích thước nên cắt log rồi mã hóa base64
const MAX_HEADER_BYTES = 3000;

const section = (title: string, text: string) => `--- ${title} ---\n${text.trim() === '' ? '(trống)' : text.trim()}`;

// Chỉ giữ tên file của tham số là đường dẫn, để log không lộ thư mục trên máy chủ
const shortArg = (arg: string) => (/[\\/]/.test(arg) ? basename(arg.replaceAll('\\', '/')) : arg);

// Log đầy đủ của một lần chạy tiến trình, dùng để debug
export const runLog = (command: string, args: string[], outcome: ShellExecResult | ShellExecError) => {
  const status =
    outcome instanceof ShellExecError
      ? `thất bại (${outcome.reason}${outcome.exitCode === null ? '' : `, mã thoát ${outcome.exitCode}`})`
      : 'thành công';
  return [`Lệnh: ${[command, ...args].map(shortArg).join(' ')}`, `Kết quả: ${status}`, section('stdout', outcome.stdout), section('stderr', outcome.stderr)].join('\n');
};

export const encodeLogHeader = (log: string) =>
  Buffer.from(Buffer.from(log, 'utf8').subarray(0, MAX_HEADER_BYTES)).toString('base64');
