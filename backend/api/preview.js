import { timingSafeEqual } from 'node:crypto';
import { chromium } from 'playwright-core';
export const config = { maxDuration: 60 };
const ORIGIN = 'https://bummerica5.github.io';
const TARGET = ORIGIN + '/velvet-browser/';
const ALLOWED = new Set([TARGET, TARGET+'index.html', TARGET+'app.js', TARGET+'style.css']);
const ACTIONS = new Map([['home',null],['bookmarks','[data-view="bookmarks"]'],['history','[data-view="history"]'],['settings','[data-view="settings"]'],['new-tab','#newTab']]);
function validToken(value,expected){
  if(typeof value!=='string'||typeof expected!=='string'||expected.length<24)return false;
  const a=Buffer.from(value), b=Buffer.from('Bearer '+expected);
  return a.length===b.length&&timingSafeEqual(a,b);
}
export default async function handler(req,res){
  const origin=req.headers.origin;
  res.setHeader('Cache-Control','no-store');res.setHeader('Vary','Origin');
  if(origin!==ORIGIN)return res.status(403).json({error:'Origin not permitted'});
  res.setHeader('Access-Control-Allow-Origin',ORIGIN);
  res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
  if(req.method==='OPTIONS')return res.status(204).end();
  if(req.method!=='POST')return res.status(405).json({error:'Use POST'});
  if(!validToken(req.headers.authorization,process.env.VELVET_PREVIEW_TOKEN))return res.status(401).json({error:'Preview access denied'});
  let data=req.body;
  try{if(typeof data==='string')data=JSON.parse(data)}catch{return res.status(400).json({error:'Invalid request'})}
  if(!data||typeof data!=='object'||Object.keys(data).length!==1||!ACTIONS.has(data.action))return res.status(400).json({error:'Unsupported preview action'});
  const key=process.env.BROWSERBASE_API_KEY;
  if(!key)return res.status(503).json({error:'Cloud service not configured'});
  const headers={'x-bb-api-key':key,'content-type':'application/json'};
  let session,browser,image;
  try{
    const response=await fetch('https://api.browserbase.com/v1/sessions',{
      method:'POST',headers,body:JSON.stringify({timeout:60,keepAlive:false,proxies:false,browserSettings:{recordSession:false,logSession:false}}),signal:AbortSignal.timeout(10000)
    });
    if(!response.ok)return res.status(502).json({error:'Cloud browser unavailable or quota reached'});
    session=await response.json();
    browser=await chromium.connectOverCDP(session.connectUrl,{timeout:15000});
    const context=browser.contexts()[0];
    await context.route('**/*',route=>ALLOWED.has(route.request().url())?route.continue():route.abort());
    const page=context.pages()[0]||await context.newPage();
    await page.setViewportSize({width:1280,height:800});
    const loaded=await page.goto(TARGET,{waitUntil:'domcontentloaded',timeout:15000});
    if(!loaded?.ok()||page.url()!==TARGET)throw Error('Preview page unavailable');
    await page.locator('#homeView h1').waitFor({timeout:5000});
    const control=ACTIONS.get(data.action);
    if(control)await page.locator(control).click({timeout:5000});
    if(page.url()!==TARGET)throw Error('Unexpected preview target');
    image=await page.screenshot({type:'jpeg',quality:85,timeout:5000});
  }catch{return res.status(502).json({error:'Cloud preview failed. Try again later.'})}
  finally{
    if(browser)await browser.close().catch(()=>{});
    if(session?.id)await fetch('https://api.browserbase.com/v1/sessions/'+encodeURIComponent(session.id),{method:'POST',headers,body:JSON.stringify({status:'REQUEST_RELEASE'}),signal:AbortSignal.timeout(5000)}).catch(()=>{});
  }
  res.setHeader('Content-Type','image/jpeg');
  return res.status(200).send(image);
}
