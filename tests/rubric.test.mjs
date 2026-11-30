import test from 'node:test';
import assert from 'node:assert/strict';
import {rubricCriteria} from '../dist/rubric.mjs';
import {buildReview} from '../dist/review-engine.mjs';
import {withSpeakerNotes} from '../dist/pitch-kit.mjs';
import {demoSlides} from '../dist/review-demo.mjs';
const rules='Originality: 10 points\nTechnical feasibility (40 points)\nReduce cost by 30%';
test('review prioritizes explicit comparable allocations and retains exact wording',()=>{
 const criteria=rubricCriteria(rules);
 assert.deepEqual(criteria.map(c=>c.section),['solution','approach']);
 const m=buildReview(demoSlides,rules);
 assert.deepEqual(m.findings.filter(f=>f.basis==='Supplied rubric').map(f=>f.quote),[criteria[1].rule,criteria[0].rule]);
});
test('PowerPoint notes use the mapped criterion and preserve presenter overrides',()=>{
 const p={name:'Pilot',rules,notes:{solution:'My exact script.'}};
 const {notes}=withSpeakerNotes(p);
 assert.equal(notes.solution,p.notes.solution);
 assert.match(notes.approach,/Technical feasibility \(40 points\)/);
 assert.doesNotMatch(notes.proof,/Technical feasibility/);
});
