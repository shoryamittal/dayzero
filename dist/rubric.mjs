// Accept explicit scoring allocations only. A target such as "reduce cost by
// 30%" is project content and must never become an organiser scoring weight.
const allocation = /^(.*?)\s*(?:[:–—-]\s*|\(\s*)(\d{1,3}(?:\.\d+)?)\s*(%|points?|pts?)\s*\)?\s*[.;]?$/i;
const sections = [
 ['proof', /\b(validat\w*|evidence|testing|traction|experiment\w*)\b/i,'Show what you tested, who took part and what you observed.'],
 ['approach', /\b(feasib\w*|implementation|technical|architecture|execution)\b/i,'Walk through the hardest step and show how you tested it.'],
 ['impact', /\b(impact|outcome\w*|sustainability|scalability)\b/i,'Name the baseline, the measure of success and the time window.'],
 ['solution', /\b(innovat\w*|originality|differentiation|novelty)\b/i,'Compare one concrete feature with the alternative your user has today.'],
 ['problem', /\b(problem|need|audience|market)\b/i,'Identify the affected group and the evidence that this problem matters.'],
 ['ask', /\b(budget|funding|resources|milestone\w*)\b/i,'Tie the resources requested to the next measurable milestone.']
];
export function rubricCriteria(rules=''){
 const result=[];
 for(const raw of String(rules).split(/\r?\n/)){
  const rule=raw.trim().replace(/^[-•]\s+/,'');
  const match=rule.match(allocation);
  if(!match)continue;
  const [,title,amount,unit]=match;
  if(!title.trim()||title.length>160||Number(amount)<=0||(unit==='%'&&Number(amount)>100))continue;
  const mapping=sections.find(([,pattern])=>pattern.test(title));
  result.push({rule,title:title.trim(),amount:Number(amount),unit:unit==='%'?'%':' points',section:mapping?.[0]||null,
   prompt:mapping?.[2]||'Identify the slide and exact passage a judge should use for this criterion.'});
 }
 return result;
}
