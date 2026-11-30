const text = (value, limit) => {
  if(typeof value !== 'string' || value.length > limit) throw Error('Invalid slide text.');
  return value;
};
const integer = (value, max) => {
  if(!Number.isInteger(value) || value < 0 || value > max) throw Error('Invalid slide metadata.');
  return value;
};
export function reviewInput(data) {
  if(!data || !Array.isArray(data.slides) || !data.slides.length || data.slides.length > 40)
    throw Error('Upload a presentation with 1–40 slides.');
  const rules=text(data.rules ?? '',6000);
  const slides=data.slides.map((slide,i)=>{
    if(!slide || slide.index!==i+1 || !Array.isArray(slide.paragraphs) || slide.paragraphs.length>2000 ||
      !Array.isArray(slide.runs) || slide.runs.length>5000 || !Array.isArray(slide.outside) ||
      slide.outside.length>2000 || typeof slide.hidden!=='boolean') throw Error('Invalid slide structure.');
    const paragraphs=slide.paragraphs.map(p=>text(p,30000));
    const joined=paragraphs.join(' ');
    if(joined.length>60000) throw Error('Too much text on one slide.');
    const runs=slide.runs.map(run=>{
      if(!run || !(run.size===null || Number.isFinite(run.size)&&run.size>0&&run.size<=4000))
        throw Error('Invalid text size.');
      return {text:text(run.text,30000),font:text(run.font,200),size:run.size};
    });
    const pictures=integer(slide.pictures,10000),missingAlt=integer(slide.missingAlt,10000);
    if(missingAlt>pictures) throw Error('Invalid picture metadata.');
    const objects=slide.objects==null?null:Object.fromEntries(['charts','tables','diagrams','audio','videos']
      .map(key=>[key,integer(slide.objects[key]??0,10000)]));
    let chartData=null;
    if(slide.chartData!=null) {
      const c=slide.chartData;
      chartData={inspected:integer(c.inspected,objects?.charts||0),series:integer(c.series,1000000),values:integer(c.values,100000000)};
    }
    const noteWords=slide.noteWords==null?null:integer(slide.noteWords,2000000);
    return {index:i+1,objects,chartData,noteWords,title:text(slide.title,90),paragraphs,text:joined,
      count:(joined.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).length,
      runs,outside:slide.outside.map(name=>text(name,1000)),pictures,missingAlt,hidden:slide.hidden};
  });
  return {slides,rules};
}
