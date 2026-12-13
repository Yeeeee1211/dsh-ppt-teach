import { createHash } from 'node:crypto';
import { pipeline } from 'node:stream/promises';

// One short-lived process per export. Only receive the approved snapshot.
// There is no direct access from a slide to Node or the DSH session.
process.once('message', async source => {
  try {
    const { convert } = await import('./convert.js');
    const { buffer, summary } = await convert(source, progress => process.send({ progress }));
    // Reserve stdout for raw PPTX bytes. JSON IPC carries only the small result metadata.
    const result = { summary, size: buffer.length, sha256: createHash('sha256').update(buffer).digest('hex') };
    await pipeline([buffer], process.stdout);
    process.send({ result }, () => process.disconnect());
  } catch (error) {
    const message = error.code === 'ERR_MODULE_NOT_FOUND'
      ? '缺少 PPTX 转换组件。请在插件目录执行 npm ci 后重试。'
      : String(error.message).slice(0, 320);
    process.send({ error: message }, () => process.disconnect());
  }
});
