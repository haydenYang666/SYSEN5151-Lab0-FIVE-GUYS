// Scripted execution of VR.2 (UC.1 approval gate) and VR.7 (UC.2) on the clean clone, keyword stub, no keys.
// Requires Playwright (not a project dependency): npx playwright install chromium; server on :3000.
const { chromium } = require('playwright'); const fs=require('fs');
const out={started:new Date().toISOString(),vr2:{},vr7:{}};
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
  const click=async c=>{const l=p.getByRole('button',{name:c}).first();await l.waitFor({timeout:20000});await l.click();await p.waitForTimeout(900);};
  const log=async()=>p.evaluate(()=>fetch('/api/log').then(r=>r.json()));
  const reset=async()=>{await p.goto('http://localhost:3000/');await p.evaluate(()=>fetch('/api/reset',{method:'POST'}));await p.reload();await p.waitForTimeout(1200);};
  // ---------- VR.2 ----------
  await reset(); const t0=Date.now();
  for (const c of ['Start demo call','Run AI triage','Confirm unit status','Recommend unit']) await click(c);
  await p.screenshot({path:'vr2_1_recommendation.png'});
  const before=(await log()).length;
  await click('Dispatch without approval'); await p.waitForTimeout(600);
  const l1=await log(); out.vr2.blockedMsg=l1.slice(before).map(e=>e.kind+': '+e.text);
  out.vr2.ordersAfterBlockedSend=l1.filter(e=>/order .*issued|Dispatch order issued|issued dispatch order/i.test(e.text)).length;
  await p.screenshot({path:'vr2_2_blocked.png'});
  await click('Approve Delta'); await click('Send dispatch order');
  const l2=await log(); out.vr2.orderEntries=l2.filter(e=>/order/i.test(e.text)).map(e=>e.kind+': '+e.text);
  await p.screenshot({path:'vr2_3_order.png'});
  await click('Ack as RT-A'); const l3=await log(); out.vr2.wrongTeamAck=l3.slice(-2).map(e=>e.kind+': '+e.text);
  await click('Delta acknowledges'); await p.waitForTimeout(1200);
  out.vr2.cardAfterAck=(await p.locator('#step-card').innerText()).replace(/\s+/g,' ').slice(0,400);
  await p.screenshot({path:'vr2_4_ack.png'});
  out.vr2.seconds=(Date.now()-t0)/1000;
  // ---------- VR.7 ----------
  await reset(); const t1=Date.now();
  await click('Caller unsure of location'); await click('Run AI triage'); await p.waitForTimeout(800);
  out.vr7.notice=(await p.locator('#step-card').innerText()).replace(/\s+/g,' ').match(/COORDINATOR REVIEW.{0,260}/)?.[0];
  await p.screenshot({path:'vr7_1_notice.png'});
  const sel=p.locator('#step-card select');
  await sel.nth(0).selectOption('collegetown'); await sel.nth(1).selectOption('High');
  await p.locator('#step-card label:has-text("Medical") input').check();
  await p.locator('#step-card input[type=number]').fill('1');
  await p.screenshot({path:'vr7_2_details.png'});
  await click('Confirm incident details');
  out.vr7.afterDetails=(await p.locator('#step-card').innerText()).replace(/\s+/g,' ').slice(0,300);
  const vis=await p.evaluate(()=>[...document.querySelectorAll('#step-card button')].filter(e=>e.offsetParent).map(e=>e.innerText.trim()));
  out.vr7.buttons=vis;
  await click('Confirm unit status'); await click('Recommend unit');
  const ap=(await p.evaluate(()=>[...document.querySelectorAll('#step-card button')].filter(e=>e.offsetParent).map(e=>e.innerText.trim()))).find(x=>/^Approve/.test(x));
  out.vr7.recommended=ap; out.vr7.rationale=(await p.locator('#step-card').innerText()).replace(/\s+/g,' ').match(/RECOMMEND.{0,300}/i)?.[0];
  await p.screenshot({path:'vr7_3_recommendation.png'});
  await click(ap); await click('Send dispatch order');
  const ackBtn=(await p.evaluate(()=>[...document.querySelectorAll('#step-card button')].filter(e=>e.offsetParent).map(e=>e.innerText.trim()))).find(x=>/acknowledges$/.test(x));
  await click(ackBtn); await p.waitForTimeout(1200);
  out.vr7.final=(await p.locator('#step-card').innerText()).replace(/\s+/g,' ').slice(0,300);
  await p.screenshot({path:'vr7_4_dispatched.png'});
  out.vr7.seconds=(Date.now()-t1)/1000;
  fs.writeFileSync('demo-results.json',JSON.stringify(out,null,1)); console.log(JSON.stringify(out,null,1)); await b.close();
})();
