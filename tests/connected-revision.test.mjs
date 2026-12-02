import test from 'node:test';
import assert from 'node:assert/strict';
import {editableFinding, revisionKind} from '../dist/review-revision.mjs';
import {matchingPDF} from '../dist/connected-analysis.mjs';

test('a suggested rewrite replaces only a unique quotation and preserves surrounding text', () => {
  const finding = {topic:'Clarify the workflow', basis:'AI suggestion', passage:'seamless workflow', rewrite:'one sign-up form'};
  const line = 'Students use a seamless workflow to enrol.';
  const edit = editableFinding(finding, {paragraphs:[line]});
  assert.equal(revisionKind(edit), 'text');
  assert.equal(edit.passage, line);
  assert.equal(edit.suggested, 'Students use a one sign-up form to enrol.');
  for (const paragraphs of [[line, line], ['seamless workflow or seamless workflow'], ['unrelated']])
    assert.equal(revisionKind(editableFinding(finding, {paragraphs})), null);
});

test('a visual attachment requires per-submission consent, matching order and valid PDF bytes', async () => {
  const elements={connectedAnalysis:{checked:false},matchingPDF:{files:[new File(['wrong'], 'slides.pdf')]},matchingOrder:{checked:false}};
  assert.equal(await matchingPDF({elements}), '');
  elements.connectedAnalysis.checked=true;
  await assert.rejects(matchingPDF({elements}), /Confirm/);
  elements.matchingOrder.checked=true;
  await assert.rejects(matchingPDF({elements}), /matching PDF/);
});
