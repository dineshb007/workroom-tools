import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tools} from '../site/catalog.mjs';
import {checks} from '../site/checks.mjs';
import {booking} from '../lib/calendar.mjs';
import {subtitles} from '../lib/subtitles.mjs';
import {inventory,redirects,mapCSVColumns} from '../lib/tables.mjs';
import {locateCSV} from '../lib/locations.mjs';
import {extractJSON} from '../lib/json.mjs';
import {handover,campaigns,printSize,scope} from '../lib/studio.mjs';
import {meeting} from '../lib/meeting.mjs';

const methods={booking,subtitles,inventory,redirects,extractJSON,handover,meeting,printSize,campaigns,scope,locateCSV,mapCSVColumns};
const verify={
 'booking-overlap':r=>assert.deepEqual(r.rows,[['Turnover','A1','B1','2027-02-01','2027-02-01',0]]),
 'subtitle-sync':r=>assert.deepEqual(r.rows.map(row=>row.slice(-2)),[['00:00:04,250','00:00:05,500'],['00:00:19,500','00:00:20,750']]),
 'sku-audit':r=>assert.deepEqual(r.rows.map(row=>[row[1],row[3]]),[['007',2],['7',3],['007',2],[' 7 ',3]]),
 'redirect-map':r=>assert.deepEqual(r.rows.map(row=>row[3]),['Loop','Loop','Loop','Direct']),
 'json-extract':r=>{
   assert.match(r.text,/9007199254740995,[\s\S]*1\.2300,[\s\S]*"004"/);
   assert.equal(String(JSON.parse(r.text).batch),'9007199254740996');
 },
 'shift-handover':r=>assert.deepEqual(r.rows.map(row=>row[2]),['IT','Reception','Events']),
 'meeting-overlap':r=>assert.deepEqual(r.rows,[['2027-01-13 20:15','01-14 00:15','01-13 20:15','01-13 15:15']]),
 'print-size':r=>assert.deepEqual(r.rows.map(row=>[row[3],row[3]-row[1]]),[[1875,75],[1275,75]]),
 'utm-builder':r=>{
   const urls=r.rows.map(row=>new URL(row.at(-1)));
   assert.deepEqual(urls.map(u=>u.searchParams.get('utm_content')),['welcome-card','lift-sign']);
   for(const u of urls){
     assert.equal(u.hash,'#suites');
     assert.equal(u.searchParams.get('lang'),'ar');
     assert.deepEqual(u.searchParams.getAll('utm_source'),['lobby']);
   }
 },
 'scope-change':r=>assert.deepEqual(r.rows.map(row=>row[2]),['AED 135.00','AED 270.00']),
 'csv-locator':r=>assert.deepEqual(r.rows[0].slice(0,5),[4,11,3,2,4]),
 'headerless-csv':r=>{
   const items=JSON.parse(r.text);
   assert.equal(items[0].stop,'Gate, East');
   assert.deepEqual(items.map(row=>row.code),['0004','','0']);
 }
};

for(const t of tools)test('Second example for '+t.id,()=>{
 const c=checks[t.id];
 assert.notDeepEqual(c.input,t.sample);
 assert.notEqual(c.description,t.summary);
 const result=methods[t.run](c.input);
 assert.equal(result.headline,c.headline);
 verify[t.id](result);
});
