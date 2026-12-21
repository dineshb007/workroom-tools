import {booking} from '../lib/calendar.mjs';
import {fileURLToPath} from 'node:url';
export function intervalReport() {
 const format=i=>'202701'+String(i).padStart(2,'0');
 const calendar=(a,b)=>['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT','DTSTART;VALUE=DATE:'+format(a),'DTEND;VALUE=DATE:'+format(b),'END:VEVENT','END:VCALENDAR'].join('\r\n');
 const days=Array.from({length:7},(_,i)=>i+1);
 const intervals=days.flatMap(a=>days.filter(b=>b>a).map(b=>({a,b,ics:calendar(a,b),nights:days.filter(day=>day>=a&&day<b)})));
 const counts={'Overlap':0,'Same dates':0,'Turnover':0,'Gap':0},mismatches=[];
 for(const first of intervals)for(const second of intervals){
   const nights=first.nights.filter(i=>second.nights.includes(i));
   const equal=first.a===second.a && first.b===second.b;
   const touch=first.b===second.a||first.a===second.b;
   const label=equal?'Same dates':nights.length?'Overlap':touch?'Turnover':'Gap';
   counts[label]++;
   const actual=booking({first:first.ics,second:second.ics}).rows;
   const type=actual[0]?.[0]??'Gap';
   if(type!==label||(actual[0]?.[5]??0)!==nights.length||actual.length>1)
     mismatches.push({a:[first.a,first.b],b:[second.a,second.b],label,nights,type});
 }
 return {intervals:intervals.length,pairs:intervals.length**2,counts,mismatches};
}
if(process.argv[1]===fileURLToPath(import.meta.url)) console.log(JSON.stringify(intervalReport(),null,2));
