import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export class PptError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'PptError';
    this.code = code;
  }
}

export function requireThat(condition, code, message) {
  if (!condition) throw new PptError(code, message);
}

export function validId(value, label = '编号') {
  requireThat(typeof value === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(value), 'BAD_ID', label + '无效。');
  return value;
}

export function textField(value, limit, label, required = false) {
  requireThat(typeof value === 'string', 'BAD_TEXT', label + (required ? '需要填写。' : '必须是文字。'));
  requireThat(value.length <= limit, 'BAD_TEXT', label + '最多 ' + limit + ' 字。');
  requireThat(!required || value.trim(), 'BAD_TEXT', label + '需要填写。');
  return value.trim();
}

export function newId(prefix) {
  return prefix + '-' + randomUUID().replaceAll('-', '');
}

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function createStore(outputDir) {
  const configured = path.resolve(outputDir);
  let root;
  function base() {
    fs.mkdirSync(configured, { recursive: true });
    const actual = fs.realpathSync(configured);
    if (root !== undefined && root !== actual) {
      throw new PptError('OUTPUT_MOVED', '课件保存目录已移动。请重新打开 PPT 模式。');
    }
    root = actual;
    return actual;
  }

  function locate(parts, createParents = false) {
    for (const name of parts) {
      requireThat(typeof name === 'string' && name.length > 0 && name.length <= 180
        && !/[<>:"/\\|?*\u0000-\u001f]/.test(name) && !/[. ]$/.test(name)
        && !/^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i.test(name), 'BAD_PATH', '课件文件名无效。');
    }
    let target = base();
    for (let i = 0; i < parts.length; i++) {
      const name = parts[i];
      target = path.join(target, name);
      let entry = fs.lstatSync(target, { throwIfNoEntry: false });
      if (entry === undefined && createParents && i < parts.length - 1) {
        fs.mkdirSync(target, { recursive: true });
        entry = fs.lstatSync(target);
      }
      requireThat(!entry?.isSymbolicLink(), 'BAD_PATH', '课件目录不能使用符号链接或目录联接。');
      if (i < parts.length - 1 && entry === undefined) return path.join(target, ...parts.slice(i + 1));
      requireThat(i === parts.length - 1 || entry.isDirectory(), 'BAD_PATH', '课件目录格式不正确。');
    }
    return target;
  }

  function read(parts, maxBytes) {
    const target = locate(parts);
    const stat = fs.statSync(target, { throwIfNoEntry: false });
    if (stat === undefined) return undefined;
    requireThat(stat.isFile() && stat.size <= maxBytes, 'BAD_FILE', '课件文件过大或格式不正确。');
    const value = fs.readFileSync(target);
    requireThat(value.length <= maxBytes, 'BAD_FILE', '课件文件超过大小上限。');
    return value;
  }

  function write(parts, value) {
    const target = locate(parts, true);
    const temp = path.join(path.dirname(target), '.' + randomUUID() + '.tmp');
    try {
      fs.writeFileSync(temp, value, { flag: 'wx', mode: 0o600 });
      fs.renameSync(temp, target);
    } finally {
      fs.rmSync(temp, { force: true });
    }
    return target;
  }

  return {
    path: (...parts) => locate(parts),
    read,
    readChunk(parts, size, offset, limit) {
      const file = locate(parts);
      const stat = fs.statSync(file, { throwIfNoEntry: false });
      requireThat(stat?.isFile() && stat.size === size && Number.isSafeInteger(offset) && offset >= 0 && offset < size,
        'BAD_FILE', '导出文件已移动或修改，请重新导出。');
      const bytes = Buffer.alloc(Math.min(size - offset, limit));
      const fd = fs.openSync(file, 'r');
      try {
        requireThat(fs.readSync(fd, bytes, 0, bytes.length, offset) === bytes.length, 'BAD_FILE', '导出文件读取不完整。');
        return bytes;
      } finally {
        fs.closeSync(fd);
      }
    },
    write,
    readText(parts, maxBytes) { return read(parts, maxBytes)?.toString('utf8'); },
    readJson(parts, maxBytes) {
      const raw = read(parts, maxBytes);
      return raw === undefined ? undefined : JSON.parse(raw.toString('utf8'));
    },
    writeJson(parts, value) { return write(parts, JSON.stringify(value, null, 2) + '\n'); },
  };
}
