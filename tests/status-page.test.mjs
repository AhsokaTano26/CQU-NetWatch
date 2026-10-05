import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeStatusHistory, statusHistoryWindow, createStatusHistory } from '../server/status-history.mjs';
const now=1800000000;
const config={labels:{campus:'campus'},campuses:[{id:'hx',name:'虎溪'}],events:{campusMinBuildings:3,campusRatio:.6}};
const series=(values)=>[{metric:{campus:'hx'},values:values.map(([t,v])=>[t,String(v)])}];
test('historical status distinguishes outage, degradation and missing observations',()=>{
 const raw={online:series([[now-2700,1],[now-1800,.4],[now-900,.9]]),loss:series([[now-2700,0],[now-1800,0],[now-900,.1]]),monitored:series([[now-2700,5],[now-1800,5],[now-900,5]])};
 const r=summarizeStatusHistory(raw,config,now-3600,now,900,[]);
 assert.deepEqual(r.campuses[0].samples.map(s=>s.status),['online','offline','pending','empty']);assert.equal(r.incidents.length,1);assert.equal(r.incidents[0].severity,'critical');
 assert.equal(r.campuses[0].availability, .7666666666666666);assert.equal(r.campuses[0].coverage,.75);
});
test('missing quality query cannot appear fully operational',()=>{
 const raw={online:series([[now,1]]),monitored:series([[now,5]])};
 const r=summarizeStatusHistory(raw,config,now-900,now,900,['loss']);assert.equal(r.campuses[0].samples[0].status,'pending');assert.equal(r.incidents.length,0);
});
test('below three monitored buildings cannot imply campus-wide outage',()=>{
 const raw={online:series([[now,0]]),loss:series([[now,0]]),monitored:series([[now,2]])};
 const r=summarizeStatusHistory(raw,config,now-900,now,900,[]);assert.equal(r.campuses[0].samples[0].status,'pending');assert.equal(r.incidents.length,0);
});

test('historical pages are fixed seven-day adjacent windows at the same sampling precision', () => {
 const latest = statusHistoryWindow(undefined, now + 123);
 const previous = statusHistoryWindow(String(latest.start), now + 123);
 assert.equal(latest.end, now);assert.equal(latest.end-latest.start,604800);
 assert.equal(previous.end,latest.start);assert.equal(previous.end-previous.start,604800);
 assert.equal(previous.step,900);assert.equal(statusHistoryWindow(previous.end+604800,now).end,latest.end);
});
test('historical cutoff rejects future, unsafe, negative, empty and malformed timestamps', () => {
 for(const end of ['', '-1', '1.5', 'NaN', 'Infinity', '1e9', '9007199254740992', now+1, 604799]) {
  assert.throws(()=>statusHistoryWindow(end,now), e=>e.status===400);
 }
 assert.equal(statusHistoryWindow('604800',now).start,0);
});
test('historical query forwards the requested window to all upstream metrics without expanding the range', async () => {
 const { loadConfig } = await import('../server/config.mjs');
 const c=await loadConfig({PROMETHEUS_URL:'http://prometheus.test:9090'}),calls=[];
 const p={queryExpression:async(expression,window)=>{calls.push(window);return []}};
 const end=Math.floor(Date.now()/900000)*900-604800;
 const result=await createStatusHistory(c,p)(end);
 assert.equal(result.end,end);assert.equal(result.start,end-604800);
 assert.equal(calls.length,3);assert(calls.every(w=>w.end===result.end && w.start===result.start && w.step===900));
 assert(result.campuses.every(c=>c.availability===null && c.coverage===0 && c.samples.every(s=>s.status==='empty')));
});
