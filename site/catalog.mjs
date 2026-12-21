const field=(name,label,placeholder='',type='text',value='')=>({name,label,placeholder,type,value});
const area=(n,l,p,accept)=>({...field(n,l,p,'textarea'),accept,wide:true});
const select=(name,label,options)=>({...field(name,label,'','select'),options});
const repeat=(name,label,fields,min=1,max=50)=>({name,label,fields,min,max});
const file=(stays)=>['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Creative Dinesh//Workroom example//EN',
  ...stays.flatMap(([a,b,id=a,rev,status])=>['BEGIN:VEVENT','UID:'+id+'@example.org',...(rev==null?[]:['SEQUENCE:'+rev]),...(status?['STATUS:'+status]:[]),'DTSTAMP:20261201T000000Z','DTSTART;VALUE=DATE:'+a,'DTEND;VALUE=DATE:'+b,'END:VEVENT']),'END:VCALENDAR',''].join('\r\n');
const mapCSV='from,to\n/menus,/dinner\n/dinner,/restaurant\n/old,/legacy\n/legacy,/old\n/book,/rooms\n/book,/stays\n/spa,/wellness';
const srt='1\n00:00:10,000 --> 00:00:12,200\nA room with a view.\n\n2\n00:05:10,000 --> 00:05:13,000\nFive minutes later…\n\n3\n00:10:10,000 --> 00:10:12,500\n¡Hasta mañana!\n';
const timing=(n,l,p)=>({...field(n,l,p),optional:n.endsWith('2')});
export const tools=[
{
 id:'booking-overlap',run:'booking',title:'Booking overlap checker',group:'Hospitality',color:'#ff7544',icon:'calendar',
 summary:'Compare two iCal exports for the same property. Spot overlapping nights and plan same-day turnovers.',
 action:'Compare calendars',example:'Two stays share a night. A third starts on checkout day.',
 fields:[area('first','Calendar A','Paste a complete all-day iCalendar export.','.ics'),area('second','Calendar B','Use the same property and time period.','.ics')],
 sample:{first:file([['20270104','20270108'],['20270112','20270115']]),second:file([['20270107','20270109'],['20270115','20270118']])},
 movedExample:{first:file([['20270102','20270105','stay-17',1]]),second:file([['20270108','20270111','stay-17',2]])},
 cancelledExample:{first:file([['20270312','20270315','stay-204',1,'CONFIRMED']]),second:file([['20270312','20270315','stay-204',2,'CANCELLED']])},
 how:'Export one .ics file per booking channel. Use files, not private feed URLs. Match A1 or B2 to event order in that file, including skipped entries. Guest names never appear in the report.',
 limit:'The 4th to the 8th covers four nights. An arrival on the 8th is a turnover. An exact event ID can flag changed dates or a cancellation in only one file. A missing entry alone tells us little. Channels may change IDs. Check the original reservation before reopening dates. Use full all-day exports. This tool cannot sync calendars.',
 ref:['iCalendar event dates','https://www.rfc-editor.org/rfc/rfc5545#section-3.6.1'],
 service:'a booking operations dashboard'
},
{
 id:'subtitle-sync',run:'subtitles',title:'SRT subtitle sync',group:'Creative',color:'#cbb7ff',icon:'subtitles',
 summary:'Move just one section after an edit, fix drift across the whole video or check overlapping captions. Download a new SRT or timing report.',
 action:'Retime subtitles',example:'Move the first line by one second and the last by three. See the middle line adjust by two.',
 fields:[area('srt','Subtitle file','Paste UTF-8 SRT text or choose a file.','.srt'),
 timing('from1','First subtitle time','00:00:10,000'),timing('to1','First spoken time','00:00:11,000'),
 timing('from2','Later subtitle (optional)','00:10:10,000'),timing('to2','Later speech (optional)','00:10:13,000')],
 reviewExample:{srt:'1\n00:00:01,000 --> 00:00:02,003\nStill raining?\n\n2\n00:00:02,000 --> 00:00:03,000\nOnly a little.',reviewOnly:true},
 sectionExample:{
   srt:['1\n00:00:04,000 --> 00:00:06,000\nLast ferry tonight.',
     '2\n00:00:09,000 --> 00:00:11,000\nTwo tickets, please.',
     '3\n00:00:22,000 --> 00:00:24,000\nLook at the lights.',
     '4\n00:00:28,000 --> 00:00:30,000\nAlmost home.',
     '5\n00:00:41,000 --> 00:00:43,000\nGood night.'].join('\n\n')+'\n',
   range:{first:3,last:4,offsetMs:2000}
 },
 sample:{srt,from1:'00:00:10,000',to1:'00:00:11,000',from2:'00:10:10,000',to2:'00:10:13,000'},
 how:'If timing jumps after a cut, choose Selected cues. Count from 1 in file order. Enter the first and last cues to move, or leave the last blank to move everything from that point on. For steady drift, use Whole file and enter two pairs of times.',
 limit:'Use Check overlaps on the original file. Two speakers can overlap on purpose. A section needs cues in time order and a clear gap on the side you move towards. Check the first and last lines by ear. No tool here can recover a missing scene.',
 service:'a media production workflow'
},
{
 id:'sku-audit',run:'inventory',title:'Duplicate SKU finder',group:'Commerce',color:'#cbdb80',icon:'barcode',
 summary:'Check a product CSV for missing SKUs, extra spaces and collisions before importing your catalogue.',
 action:'Check SKUs',example:'Catch a case mismatch, an empty value and an extra space while preserving leading zeros.',
 fields:[area('csv','Catalogue CSV','Name,Variant SKU\nClassic,001A\nMini,001a','.csv'),{...field('column','SKU header (optional)','Auto-detect SKU or Variant SKU'),optional:true,wide:true}],
 sample:{csv:'Name,Variant SKU\n"Oil, 500 ml",001A\nRefill," 001a "\nGift box,\nSampler,1A',column:''},
 how:'Use a UTF-8, comma-delimited export with a header row. Enter a custom SKU header for other formats. The report lists original line numbers, even when a quoted product name spans two lines.',
 limit:'The comparison ignores letter case and outside spaces. Related variants and image-only rows may be intentional. Review collisions before editing. When opening a CSV in a spreadsheet, import SKU values as text so leading zeros survive.',
 service:'a catalogue import workflow'
},
{
 id:'redirect-map',run:'redirects',title:'Redirect map checker',group:'Web & AI',color:'#97ceff',icon:'turn',
 summary:'Find redirect chains, loops and conflicting targets in a migration spreadsheet before launch.',
 action:'Check redirects',example:'Trace a two-hop chain, a loop and a conflicting rule, all without requesting a URL.',
 fields:[area('csv','Redirect CSV','from,to\n/old,/new\n/new,/latest','.csv')],
 sample:{csv:mapCSV},
 how:'Use two columns named from and to. Enter root-relative paths from one host, such as /shop and /store. Review the suggested final path and test it on your staging site.',
 limit:'The check follows exact paths, including case and trailing slashes. It cannot verify HTTP status, page content, pattern rules, parameters or targets outside the supplied map. A blank suggestion means the route is unsafe to flatten.',
 ref:['Google’s site migration guide','https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes'],
 service:'a website migration'
},
{
 id:'json-extract',run:'extractJSON',title:'AI JSON extractor',group:'Web & AI',color:'#ffb9ce',icon:'braces',
 summary:'Pull a single JSON object or array out of an AI reply. Keep long identifiers and reject duplicate keys.',
 action:'Extract JSON',example:'Unwrap a Markdown response with an integer too large for exact conversion to a JavaScript number.',
 fields:[area('response','Model response','Paste a complete object or array, optionally surrounded by prose or a Markdown fence.','.txt,.json,.md')],
 sample:{response:'Here is your data.\n\x60\x60\x60json\n{"order":9007199254740993,"items":["label","box"],"approved":false}\n\x60\x60\x60'},
 how:'Put the object or array on its own lines. The tool selects from the first opening brace or bracket to the last closing one, checks JSON syntax, and scans original tokens to preserve number spelling. Duplicate property names in an object stop the export.',
 limit:'The extractor can mistake a standalone example or a bracketed reference for the intended data. Extra brackets in prose can block a valid result. Check the preview and validate your schema. Syntax cannot prove meaning or truth.',
 ref:['JSON object names in RFC 8259','https://www.rfc-editor.org/rfc/rfc8259#section-4'],
 service:'a structured AI import'
},
{
 id:'shift-handover',run:'handover',title:'Hotel shift handover',group:'Hospitality',color:'#ffcf5b',icon:'bell',
 summary:'Turn open front desk tasks into a prioritised, printable handover with a team, deadline and next action.',
 action:'Build handover',example:'Turn three loose notes into a handover for reception, housekeeping and maintenance.',
 fields:[{...field('title','Shift and date','Front desk · 4 Jan · AM'),wide:true},repeat('tasks','Task',[select('priority','Priority',['Urgent','Today','Watch']),field('due','Due','', 'time'),field('owner','Department','Front desk'),field('task','Next action','Check lobby signage')])],
 sample:{title:'Front desk · 4 Jan · AM',tasks:[{priority:'Today',due:'10:30',owner:'Housekeeping',task:'Confirm linen delivery'},{priority:'Urgent',due:'08:30',owner:'Maintenance',task:'Inspect lobby door sensor'},{priority:'Watch',due:'11:00',owner:'Front desk',task:'Check conference signage'}]},
 how:'Use one local date per sheet. Give each task a responsible department, select a priority and enter the next action. Print the sorted list or copy the text into your approved log.',
 limit:'Keep guest names, room numbers, payment information and medical details out of the sheet. This is a handover draft. It cannot notify staff or replace an emergency procedure. Clear it on shared devices.',
 service:'a hotel operations portal'
},
{
 id:'meeting-overlap',run:'meeting',title:'Meeting time finder',group:'Teams',color:'#cbb7ff',icon:'clock',
 summary:'Find meeting slots that fit local hours across Dubai, London, New York, Toronto or any supported time zone.',
 action:'Find times',example:'Compare a 30-minute meeting across four cities in July. Try January to see the difference.',
 fields:[field('date','Date in first city','','date'),field('duration','Length (minutes)','30','number','30'),
 repeat('people','Location',[field('zone','Time zone','Asia/Dubai','zone'),field('start','Start','','time','09:00'),field('end','End','','time','18:00')],2,8)],
 sample:{date:'2027-07-15',duration:'30',people:['Asia/Dubai','Europe/London','America/New_York','America/Toronto'].map(zone=>({zone,start:'09:00',end:'18:00'}))},
 how:'Pick a date in the first location. Add two to eight IANA city zones and their local windows. An end earlier than the start means an overnight shift. Times are in the 24-hour clock.',
 limit:'The tool checks every elapsed minute in each slot, with possible starts every 15 minutes in UTC. It uses your browser’s time zone data. Local days can differ. Weekends, holidays and calendar events are not checked.',
 ref:['Time zones in Intl.DateTimeFormat','https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat'],
 service:'a team scheduling tool'
},
{
 id:'print-size',run:'printSize',title:'Print size & PPI',group:'Creative',color:'#97ceff',icon:'crop',
 summary:'Check whether an image has enough pixels for your print size, including bleed and cropping.',
 action:'Calculate print size',example:'Check how a 3000 × 2000 photo fits a square label with 3 mm of bleed on every edge.',
 fields:[field('px','Image width (px)','3000','number'),field('py','Image height (px)','2000','number'),field('width','Trim width','100','number'),field('height','Trim height','100','number'),select('unit','Trim and bleed units',['mm','in']),field('bleed','Bleed per edge','3','number','0'),field('goal','Target PPI','300','number','300')],
 sample:{px:'3000',py:'2000',width:'100',height:'100',unit:'mm',bleed:'3',goal:'300'},
 how:'Use the actual raster dimensions and your printer’s requested resolution. Enter the finished size, then the bleed on one edge. The calculator adds that bleed twice to each axis.',
 limit:'The result assumes a centre crop that fills the sheet without stretching. Effective PPI is the lower of the two pixel-to-inch ratios. A higher resolution tag cannot add missing detail. Confirm colour, margins and sharpness on a proof.',
 ref:['Adobe’s print resolution guide','https://helpx.adobe.com/photoshop/using/image-size-resolution.html'],
 service:'print and packaging design'
},
{
 id:'utm-builder',run:'campaigns',title:'Bulk UTM builder',group:'Commerce',color:'#ff7544',icon:'links',
 summary:'Create a consistent set of campaign URLs for email, social posts and partner links in one go.',
 action:'Build links',example:'Create email and partner URLs while keeping an existing language parameter and section link.',
 fields:[{...field('url','Destination URL','https://example.org/shop','url'),wide:true},{...field('campaign','Campaign name','Winter launch'),wide:true},
 repeat('channels','Channel',[field('source','Source','newsletter'),field('medium','Medium','email'),{...field('content','Content (optional)','header'),optional:true}])],
 sample:{url:'https://example.org/shop?lang=en#gift',campaign:'Winter launch',channels:[{source:'Newsletter',medium:'Email',content:'Hero'},{source:'Travel Guide',medium:'Referral',content:'Footer'}]},
 how:'Supply the final destination once. Enter a source and medium for each placement. Add content to distinguish different links in the same message. The tool lowercases tags and replaces spaces with hyphens.',
 limit:'All existing utm_ parameters are replaced. Other parameters may be re-encoded. Avoid signed URLs, internal navigation and personal information. Verify that the naming convention matches your reports before sharing.',
 ref:['Google Analytics campaign conventions','https://support.google.com/analytics/answer/10917952?hl=en'],
 service:'a campaign landing page'
},
{
 id:'scope-change',run:'scope',title:'Change request writer',group:'Teams',color:'#cbdb80',icon:'edit',
 summary:'Price extra revision requests and draft a clear note for your client to approve before work starts.',
 action:'Draft request',example:'Price an extra layout and a second export at one hourly rate with a two-day extension.',
 fields:[{...field('project','Project','Spring menu'),wide:true},{...field('request','Original scope','one printed menu'),wide:true},select('currency','Currency',['AED','USD','CAD','GBP','EUR','INR']),field('rate','Hourly rate','150','number'),field('delay','Extra working days','2','number','0'),repeat('items','Extra',[field('item','Deliverable','Second layout'),field('hours','Hours','1.5','number')])],
 sample:{project:'Spring menu',request:'one printed menu',currency:'AED',rate:'150',delay:'2',items:[{item:'Digital menu layout',hours:'2.5'},{item:'Additional export',hours:'0.5'}]},
 how:'Describe the original deliverable, then list only additional work. Use decimal hours, for example 1.5 for 90 minutes. Enter any extra working days and review the resulting message.',
 limit:'One currency and rate per request. Fees are calculated before tax. Review your existing agreement and obtain approval separately. No message is sent from this page.',
 service:'a client approval portal'
},
{
 id:'csv-locator',run:'locateCSV',title:'CSV error locator',group:'Web & AI',color:'#ffcf5b',icon:'barcode',
 summary:'Find a broken quote or an extra comma. See the file line, column, record, data row and field together.',
 action:'Find CSV errors',example:'Two warnings point to different columns on the same line. See how a header changes the row count.',
 fields:[area('csv','CSV or tab-separated text','Paste the original text here.','.csv,.tsv,.txt'),select('delimiter','Separator',['Comma','Semicolon','Tab']),select('header','Does the first row contain names?',['Yes','No'])],
 sample:{csv:'a,b,c\n4,"5"5",6,7\n7,8,9',delimiter:'Comma',header:'Yes'},
 how:'Use the same separator as your export. Count from one. Line and column locate the character in the text. Record counts rows including the header. Data row leaves out the header. A quoted line break can make a record span several lines.',
 limit:'The first record sets the width. An extra field is marked at the separator before it. A short record is marked at its end. After an ambiguous quote, counts can be tentative. Blank lines count. Columns count Unicode code points in the loaded text. Review a copy before editing.',
 service:'a safer file import'
},
{
 id:'headerless-csv',run:'mapCSVColumns',title:'CSV without headers',group:'Web & AI',color:'#cbdb80',icon:'braces',
 summary:'Give your CSV column names and download JSON without losing the first record or leading zeros.',
 action:'Build JSON',example:'Keep both product codes, a comma in a size and a line break inside a quoted description.',
 fields:[area('names','Column names, one per line','code\nlabel'),area('csv','Data without a header row','001,"Blue, XL"','.csv,.txt')],
 sample:{names:'code\nlabel',csv:'001,"Blue, XL"\n002,"green\nfolded"'},
 how:'Enter one unique name per column, in order. Paste only the data rows. The first value is matched to the first name. Check the first and last objects against your original file before using the JSON.',
 limit:'Use comma-separated UTF-8 text with consistent row widths. All values stay strings. Empty lines are skipped. Line endings become LF. A malformed row stops the conversion. Keep a copy of your source.',
 service:'a catalogue converter'
}
];
