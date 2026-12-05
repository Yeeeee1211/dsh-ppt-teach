import { randomBytes } from 'node:crypto';
import { isRecord, requireThat } from './store.js';

export const CODE_PARTS = ['html', 'css', 'javascript'];
export const MAX_CODE_BYTES = 256 * 1024;
export const createPageNonce = () => randomBytes(18).toString('base64');
const ASSET_TOKEN = /\{\{asset:([^{}]*)\}\}/g;

export function validatePresentation(value, approvedAssets) {
  requireThat(isRecord(value) && typeof value.html === 'string' && value.html.trim(), 'BAD_HTML', 'HTML 页面需要有内容。');
  const parts = CODE_PARTS.map(key => value[key] ?? '');
  requireThat(parts.every(part => typeof part === 'string')
    && parts.reduce((total, part) => total + Buffer.byteLength(part), 0) <= MAX_CODE_BYTES,
  'BAD_HTML', '单页 HTML、CSS 和 JavaScript 合计最多 256 KiB。请按教学内容分成多页。');
  let references = 0;
  for (const part of parts) {
    for (const [, id] of part.matchAll(ASSET_TOKEN)) {
      requireThat(++references <= 36, 'BAD_HTML', '每页最多引用 36 处会话素材。');
      requireThat(approvedAssets.has(id), 'ASSET_NOT_APPROVED', 'HTML 页面只能引用已通过的会话素材。');
    }
  }
  return Object.fromEntries(CODE_PARTS.map((key, index) => [key, parts[index]]));
}

// Serialized into the sandboxed page. Only captured image bytes return to the review UI.
function listenForCapture(root) {
  const omitted = new Set(['script', 'style', 'link', 'meta', 'template', 'animate', 'animatemotion', 'animatetransform', 'set']);

  async function capture() {
    let elements = 0;
    const decoration = [];
    function freezeStyle(style, computed) {
      for (const property of computed) {
        if (!property.startsWith('-')) style.setProperty(property, computed.getPropertyValue(property));
      }
      style.setProperty('animation', 'none', 'important');
      style.setProperty('transition', 'none', 'important');
    }

    function freeze(source) {
      if (source.nodeType === 3) return source.cloneNode();
      if (source.nodeType !== 1 || omitted.has(source.localName.toLowerCase())) return null;
      if (++elements > 1200) throw new Error('Slide is too complex to capture.');

      const target = source.localName === 'canvas' ? new Image() : source.cloneNode(false);
      if (source.localName === 'canvas') target.src = source.toDataURL();
      if (source.localName === 'input') {
        target.setAttribute('value', source.value);
        target.toggleAttribute('checked', source.checked);
      }
      if (source.localName === 'option') target.toggleAttribute('selected', source.selected);
      for (const attribute of [...target.attributes]) {
        if (attribute.name.startsWith('on')) target.removeAttribute(attribute.name);
      }
      if (target.style) {
        target.removeAttribute('style');
        freezeStyle(target.style, getComputedStyle(source));
        for (const pseudo of ['::before', '::after', '::marker']) {
          const computed = getComputedStyle(source, pseudo);
          if (!computed.content || computed.content === 'none' || computed.content === 'normal') continue;
          const style = document.createElement('span').style;
          freezeStyle(style, computed);
          target.setAttribute('data-dppt-snapshot', String(elements));
          decoration.push('[data-dppt-snapshot="' + elements + '"]' + pseudo + '{' + style.cssText + '}');
        }
      }
      if (source.localName === 'textarea') target.textContent = source.value;
      else {
        for (const child of source.childNodes) {
          const copy = freeze(child);
          if (!copy) continue;
          if (copy.style && (source.scrollLeft || source.scrollTop)) {
            const transform = copy.style.transform;
            copy.style.transform = 'translate(' + -source.scrollLeft + 'px,' + -source.scrollTop + 'px)'
              + (transform && transform !== 'none' ? ' ' + transform : '');
          }
          target.append(copy);
        }
      }
      return target;
    }

    const frozen = freeze(root);
    if (decoration.length) {
      const style = document.createElement('style');
      style.textContent = decoration.join('\n');
      frozen.prepend(style);
    }
    const markup = new XMLSerializer().serializeToString(frozen);
    if (markup.length > 6 * 1024 * 1024) throw new Error('Slide capture is too large.');
    const image = new Image();
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720">'
      + '<foreignObject width="1280" height="720">' + markup + '</foreignObject></svg>';
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await image.decode();
    const bitmap = document.createElement('canvas');
    bitmap.width = 1280;
    bitmap.height = 720;
    bitmap.getContext('2d').drawImage(image, 0, 0);
    return bitmap.toDataURL('image/webp', 0.9);
  }

  window.addEventListener('message', async event => {
    const reply = event.ports[0];
    if (event.source !== window.parent || event.data?.type !== 'dsh-ppt-capture' || !reply) return;
    try { reply.postMessage(await capture()); }
    catch { reply.postMessage(null); }
    finally { reply.close(); }
  });
  window.addEventListener('load', () => window.parent.postMessage({ type: 'dsh-ppt-preview-ready' }, '*'), { once: true });
}

function listenForSlideKeys() {
  const keys = ['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'n'];
  window.addEventListener('keydown', event => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const field = event.target;
    if (!keys.includes(key) || event.altKey || event.ctrlKey || event.metaKey
      || field.isContentEditable || field.closest?.('textarea,input,select,[role="slider"],[role="listbox"]')
      || key === ' ' && field.closest?.('button,a,summary,[role="button"]')) return;
    setTimeout(() => {
      if (!event.defaultPrevented) window.parent.postMessage({ type: 'dsh-ppt-slide-key', key }, '*');
    }, 0);
  });
}

// The authored CSS and script are inserted as text to preserve literal HTML inside code.
function mountPage(page, afterMount) {
  const entry = document.currentScript;
  const template = document.createElement('template');
  template.innerHTML = page.html;
  for (const element of template.content.querySelectorAll('script, meta, base, link, iframe, frame, object, embed, portal')) element.remove();
  for (const element of template.content.querySelectorAll('a, area')) {
    if (!element.getAttribute('href')?.startsWith('#')) element.removeAttribute('href');
    element.removeAttribute('xlink:href');
  }
  const style = document.createElement('style');
  style.textContent = page.css;
  document.head.append(style);
  entry.before(template.content);
  afterMount(entry.parentElement);
  if (page.javascript) {
    const script = document.createElement('script');
    script.nonce = entry.nonce;
    script.textContent = page.javascript;
    entry.before(script);
  }
}

export function renderSlideDocument(presentation, readAsset, { preview = false, nonce = createPageNonce() } = {}) {
  const assets = new Map();
  const code = Object.fromEntries(CODE_PARTS.map(key => [key, presentation[key].replace(ASSET_TOKEN, (_, id) => {
    if (!assets.has(id)) assets.set(id, 'data:image/svg+xml;base64,' + Buffer.from(readAsset(id)).toString('base64'));
    return assets.get(id);
  })]));
  const content = JSON.stringify(code).replaceAll('<', '\\u003c');
  const policy = `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'`;
  const base = '*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden}body{background:#fff;color:#121b29;font:24px system-ui,sans-serif}';
  const afterMount = preview ? listenForCapture : listenForSlideKeys;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${policy}"><style>${base}</style></head><body><script nonce="${nonce}">(${mountPage.toString()})(${content},${afterMount.toString()});</script></body></html>`;
}
