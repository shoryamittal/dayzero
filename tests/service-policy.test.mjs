import test from 'node:test';
import assert from 'node:assert/strict';
import {handleAssist} from '../api/assist.mjs';
import {handleReviewAI} from '../api/review-ai.mjs';
import competition from '../api/competition.mjs';

const key='configured-server-key-for-offline-test';
const noNetwork=()=>assert.fail('The pending service attempted outbound traffic.');
const request=(path,body,headers={})=>new Request('https://pitch.test'+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});

test('provider credentials alone cannot enable pending services or source retrieval',async()=>{
 const previous=process.env.PITCHVIVA_ENABLE_EXTERNAL_APIS;
 delete process.env.PITCHVIVA_ENABLE_EXTERNAL_APIS;
 try{
  const assist=await handleAssist(request('/api/assist',{mode:'draft',input:{problem:'Students wait.'}}),noNetwork,{serverKey:key});
  assert.equal(assist.status,503);assert.equal((await assist.json()).status,'pending');
  const review=await handleReviewAI(request('/api/review-ai',{action:'prepare',source:'https://event.example/rules'}),{serverKey:key,fetcher:noNetwork,reader:noNetwork});
  assert.equal(review.status,503);assert.equal((await review.json()).status,'pending');
  for(const [handler,path] of [[handleReviewAI,'/api/review-ai'],[(req,opts)=>handleAssist(req,noNetwork,opts),'/api/assist']]){
   const status=await handler(new Request('https://pitch.test'+path),{serverKey:key});
   assert.equal((await status.json()).available,false);
  }
  const output={setHeader(){},status(code){this.code=code;return this;},json(body){this.body=body;return this;}};
  await competition({method:'GET',url:'/api/competition?url=https://event.example/rules'},output);
  assert.equal(output.code,503);assert.equal(output.body.status,'pending');
 }finally{if(previous===undefined)delete process.env.PITCHVIVA_ENABLE_EXTERNAL_APIS;else process.env.PITCHVIVA_ENABLE_EXTERNAL_APIS=previous;}
});

test('client-supplied credentials cannot activate a service without an owner-side key',async()=>{
 const headers={'x-gemini-key':key};
 assert.equal((await handleAssist(request('/api/assist',{mode:'review',input:{problem:'Example'}},headers),noNetwork,{externalEnabled:true,serverKey:''})).status,401);
 assert.equal((await handleReviewAI(request('/api/review-ai',{action:'slides'},headers),{externalEnabled:true,serverKey:'',fetcher:noNetwork})).status,401);
});

test('the public live entry point requires a trusted gateway before reading input', async () => {
 const {trustedProvider,requestBudget}=await import('../api/service-policy.mjs');
 const original=process.env.PITCHVIVA_ENABLE_EXTERNAL_APIS, token=process.env.PITCHVIVA_PROVIDER_TOKEN;
 let called=0;
 const guarded=trustedProvider(()=>{called++;return new Response();});
 try{
  process.env.PITCHVIVA_ENABLE_EXTERNAL_APIS='1';delete process.env.PITCHVIVA_PROVIDER_TOKEN;
  assert.equal((await guarded(request('/api/review-ai',{}))).status,503);
  const credential='fixture'.repeat(7);
  process.env.PITCHVIVA_PROVIDER_TOKEN=credential;
  assert.equal((await guarded(request('/api/review-ai',{}))).status,401);
  assert.equal(called,0);
  assert.equal((await guarded(request('/api/review-ai',{}, {Authorization:'Bearer '+credential}))).status,200);
  assert.equal(called,1);
  const budget=requestBudget(2,1000);
  assert.deepEqual([budget(0),budget(1),budget(2),budget(999),budget(1000)],[0,0,1,1,0]);
 }finally{
  for(const [key,value] of [['PITCHVIVA_ENABLE_EXTERNAL_APIS',original],['PITCHVIVA_PROVIDER_TOKEN',token]])
   if(value===undefined) delete process.env[key];else process.env[key]=value;
 }
});
