import {readTemplate} from './template-bridge.mjs?v=review-2';

const drawing = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const textTopics = new Set(['Wording', 'Unfinished text', 'Evidence', 'Long passage', 'Repeated passage']);

export function editableFinding(finding, slide) {
  if (!finding?.rewrite || !finding.passage || !finding.basis?.startsWith('AI')) return finding;
  const matches = slide?.paragraphs.filter(line => line.includes(finding.passage)) || [];
  if (matches.length !== 1 || matches[0].indexOf(finding.passage) !== matches[0].lastIndexOf(finding.passage)) return finding;
  return {...finding, passage: matches[0], suggested: matches[0].replace(finding.passage, () => finding.rewrite)};
}

export function revisionKind(finding) {
  if (finding.suggested) return 'text';
  if (finding.topic === 'Projection') return 'font';
  if (finding.passage && textTopics.has(finding.topic)) return 'text';
  return null;
}

function repairFont(doc) {
  let changed = 0;
  for (const paragraph of doc.getElementsByTagNameNS(drawing, 'p')) {
    const defaults = paragraph.getElementsByTagNameNS(drawing, 'pPr')[0]?.getElementsByTagNameNS(drawing, 'defRPr')[0];
    for (const run of paragraph.children) {
      if (run.localName !== 'r' || !run.getElementsByTagNameNS(drawing, 't')[0]?.textContent.trim()) continue;
      let props = run.getElementsByTagNameNS(drawing, 'rPr')[0];
      const size = Number(props?.getAttribute('sz') || defaults?.getAttribute('sz'));
      if (size <= 0 || size >= 1800) continue;
      if (!props) {
        props = doc.createElementNS(drawing, 'a:rPr');
        run.insertBefore(props, run.firstChild);
      }
      props.setAttribute('sz', '1800');
      changed++;
    }
  }
  return changed;
}

function replacePassage(doc, original, replacement) {
  const value = replacement.trim();
  if (!value || value === original || value.length > 3000 || /[\u0000-\u001f]/.test(value))
    throw Error('Enter a changed, single-paragraph replacement of up to 3,000 characters.');
  const matches = [];
  for (const paragraph of doc.getElementsByTagNameNS(drawing, 'p')) {
    const runs = [...paragraph.children].filter(child => child.localName !== 'pPr' && child.localName !== 'endParaRPr');
    if (!runs.length || runs.some(run => run.localName !== 'r')) continue;
    const texts = runs.map(run => run.getElementsByTagNameNS(drawing, 't')[0]);
    if (texts.every(Boolean) && texts.map(node => node.textContent).join('').trim() === original) matches.push(texts);
  }
  if (matches.length !== 1) throw Error('This passage has duplicate or complex formatting. Edit it in PowerPoint and compare the revised file.');
  const texts = matches[0];
  // Preserve unchanged runs and their formatting on both sides of the edit.
  const old = texts.map(node => node.textContent).join('');
  let start = 0, end = 0;
  while (start < old.length && start < value.length && old[start] === value[start]) start++;
  while (end < old.length-start && end < value.length-start && old[old.length-1-end] === value[value.length-1-end]) end++;
  let offset = 0, inserted = false;
  for (const node of texts) {
    const part = node.textContent;
    const next = offset + part.length;
    const prefix = part.slice(0, Math.max(0, start-offset));
    const suffix = part.slice(Math.max(0, old.length-end-offset));
    const insertHere = !inserted && next >= start;
    node.textContent = prefix + (insertHere ? value.slice(start, value.length-end) : '') + suffix;
    if (insertHere) inserted = true;
    offset = next;
  }
  return 1;
}

export async function revisePowerPoint(file, finding, replacement, JSZip) {
  if (!/\.pptx$/i.test(file.name)) throw Error('Save a .pptx copy to apply edits.');
  const kind = revisionKind(finding);
  if (!kind) throw Error('Edit this item in PowerPoint.');
  let part;
  const template = await readTemplate(new Uint8Array(await file.arrayBuffer()), JSZip, (doc, index, canvas, notes, charts, path) => {
    if (index !== finding.index) return;
    const changed = kind === 'font' ? repairFont(doc) : replacePassage(doc, finding.passage, replacement);
    if (changed) part = {path, xml: new XMLSerializer().serializeToString(doc)};
  });
  if (!part) throw Error('No editable matching text was found. Check the slide in PowerPoint.');
  template.zip.file(part.path, part.xml);
  const blob = await template.zip.generateAsync({type:'blob', compression:'DEFLATE'});
  return new File([blob], file.name.replace(/(?:-revised)?\.pptx$/i, '-revised.pptx'), {type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
}
