import JSZip from 'jszip';
import { DOMParser } from '@xmldom/xmldom';

const delay = ms => '<p:stCondLst><p:cond delay="' + ms + '"/></p:stCondLst>';
const target = id => '<p:tgtEl><p:spTgt spid="' + id + '"/></p:tgtEl>';
const nav = name => '<p:' + name.toLowerCase() + 'CondLst><p:cond evt="on' + name
  + '" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:' + name.toLowerCase() + 'CondLst>';

// PowerPoint main sequence. Each click opens a new timing group. Wrapped
// lines of one logical item enter together and share a single click.
function timing(groups, ids) {
  let serial = 2;
  const builds = [];
  let sequence = '';
  for (const group of groups) {
    sequence += '<p:par><p:cTn id="' + (++serial) + '" fill="hold">' + delay(group.click ? 'indefinite' : 0)
      + '<p:childTnLst><p:par><p:cTn id="' + (++serial) + '" fill="hold">' + delay(0) + '<p:childTnLst>';
    for (const [i, { name, ms }] of group.items.entries()) {
      const id = ids.get(name);
      if (!id) throw Error('无法定位动画文字。');
      const type = group.click && !i ? 'clickEffect' : 'withEffect';
      sequence += '<p:par><p:cTn id="' + (++serial) + '" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" grpId="'
        + builds.length + '" nodeType="' + type + '">' + delay(ms) + '<p:childTnLst>'
        + '<p:set><p:cBhvr><p:cTn id="' + (++serial) + '" dur="1" fill="hold">' + delay(0) + '</p:cTn>' + target(id)
        + '<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr>'
        + '<p:to><p:strVal val="visible"/></p:to></p:set>'
        + '<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="' + (++serial) + '" dur="230"/>'
        + target(id) + '</p:cBhvr></p:animEffect></p:childTnLst></p:cTn></p:par>';
      builds.push('<p:bldP spid="' + id + '" grpId="' + builds.length + '" animBg="1"/>');
    }
    sequence += '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>';
  }
  return '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot">'
    + '<p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq">'
    + '<p:childTnLst>' + sequence + '</p:childTnLst></p:cTn>' + nav('Prev') + nav('Next')
    + '</p:seq></p:childTnLst></p:cTn></p:par></p:tnLst><p:bldLst>' + builds.join('') + '</p:bldLst></p:timing>';
}

function parse(text) {
  return new DOMParser({ onError(level, message) { throw Error('PPTX 内部格式异常 ' + message.slice(0, 90)); } })
    .parseFromString(text, 'application/xml');
}

export async function finishPackage(buffer, manifest) {
  const zip = await JSZip.loadAsync(buffer);
  for (const [index, row] of manifest.entries()) {
    const file = 'slide' + (index + 1) + '.xml';
    const path = 'ppt/slides/' + file;
    const source = await zip.file(path).async('string');
    const doc = parse(source);
    const rels = parse(await zip.file('ppt/slides/_rels/' + file + '.rels').async('string'));
    const links = new Map();
    for (const rel of Array.from(rels.getElementsByTagName('Relationship'))) {
      if (rel.getAttribute('TargetMode') === 'External') throw Error('不支持外部跳转。');
      links.set(rel.getAttribute('Id'), rel.getAttribute('Target'));
    }
    const ids = new Map(), used = new Set();
    for (const shape of Array.from(doc.getElementsByTagName('p:cNvPr'))) {
      const id = shape.getAttribute('id');
      if (!/^\d+$/.test(id) || used.has(id)) throw Error('PPTX 形状编号冲突。');
      used.add(id);
      const name = shape.getAttribute('name');
      ids.set(name, id);
      const action = shape.getElementsByTagName('a:hlinkClick')[0];
      const to = row.links.get(name);
      if (action || to) {
        const dest = action && links.get(action.getAttribute('r:id'));
        if (!to || !manifest[to - 1] || dest !== 'slide' + to + '.xml') throw Error('PPTX 按钮目标校验失败。');
      }
    }
    if ((doc.documentElement.getAttribute('show') === '0') !== row.hidden
      || doc.getElementsByTagName('a:hlinkClick').length !== row.links.size) throw Error('PPTX 分支校验失败。');
    if (row.groups.length) {
      const updated = source.replace('</p:sld>', timing(row.groups, ids) + '</p:sld>');
      if (!parse(updated).getElementsByTagName('p:timing').length) throw Error('PPTX 动画写入失败。');
      zip.file(path, updated);
    }
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 3 } });
}
