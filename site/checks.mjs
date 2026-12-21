// A second, fictional example shared by the browser and the downloadable skill.
export const checkCommand = 'node scripts/run.mjs --stdin < assets/check.json';
export const checks = {
  'booking-overlap': {
    title: "Check iCal bookings across two months",
    description: "Compare bookings across January and February. Try the browser calendar check or run the same two fictional stays with Node.js.",
    question: "Do these two stays overlap on 1 February?",
    answer: "One guest leaves on 1 February and the next arrives that day. They share no nights. Check that there’s time to clean the room before confirming the new arrival.",
    headline: "0 overlapping pairs · 1 turnover",
    input: {"first":"BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Creative Dinesh//Sample stay//EN\r\nBEGIN:VEVENT\r\nUID:garden-a@example.org\r\nDTSTAMP:20261215T120000Z\r\nDTSTART;VALUE=DATE:20270130\r\nDTEND;VALUE=DATE:20270201\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n","second":"BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Creative Dinesh//Sample stay//EN\r\nBEGIN:VEVENT\r\nUID:garden-b@example.org\r\nDTSTAMP:20261215T120000Z\r\nDTSTART;VALUE=DATE:20270201\r\nDTEND;VALUE=DATE:20270204\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n"}
  },
  'subtitle-sync': {
    title: "Shift part of an SRT file or fix subtitle drift",
    description: "Move just the captions after a cut. Try a five-cue example, check for overlaps and download an SRT. The same test works locally with Node.js.",
    question: "What if the sound comes first?",
    answer: "“Keys, please” appears at 5 seconds. You hear it at 4.25 seconds. Move both cues 750 ms earlier. The second now starts at 19.5 seconds. Each still lasts 1.25 seconds.",
    headline: "2 cues retimed",
    input: {"srt":"1\n00:00:05,000 --> 00:00:06,250\nKeys, please.\n\n2\n00:00:20,250 --> 00:00:21,500\nAt the night desk.\n","from1":"00:00:05,000","to1":"00:00:04,250","from2":"","to2":""}
  },
  'sku-audit': {
    title: "Find duplicate SKUs without losing leading zeros",
    description: "Check a product CSV with a custom Code column. See why 007 and 7 belong in separate groups and how spaces affect matches. Includes a local Node.js test.",
    question: "Do 007 and 7 mean the same thing?",
    answer: "Two products use 007. Two others use 7, one with spaces. The check trims those spaces for comparison and keeps the zeros. Look at the original codes before merging anything.",
    headline: "2 collision groups · 0 blank",
    input: {"csv":"Product,Code\nSaucer,007\nCup,7\nTray,007\nNapkin,\" 7 \"","column":"Code"}
  },
  'redirect-map': {
    title: "Find the pages that lead into a redirect loop",
    description: "Trace four website redirects in a CSV. Check which pages get trapped in a loop and which one reaches its destination. Run the same example in Node.js.",
    question: "Why are three pages stuck in a two-page loop?",
    answer: "The menus and dinner pages send visitors back to each other. The food page points into that loop too. Only /rooms reaches its destination, /stay.",
    headline: "3 blocked rows · 0 chains",
    input: {"csv":"from,to\n/food,/menus\n/menus,/dinner\n/dinner,/menus\n/rooms,/stay"}
  },
  'json-extract': {
    title: "Extract JSON and preserve long IDs and decimals",
    description: "Use a stock-count example to pull JSON out of a reply while keeping a 16-digit ID, a decimal written as 1.2300 and the bin code 004. Includes a Node.js test.",
    question: "Did the last digit survive?",
    answer: "Check that the batch ends in 995, the rate still reads 1.2300 and the bin is “004”. Read the text before passing it to another parser. A later conversion can still change those values.",
    headline: "One valid JSON object",
    input: {"response":"Stock count\n{\"batch\":9007199254740995,\"rate\":1.2300,\"bin\":\"004\"}\nEnd of count."}
  },
  'shift-handover': {
    title: "Sort hotel handover tasks by urgency and time",
    description: "Put three sample front desk jobs in order. Compare priorities and due times in a handover sheet, then repeat the check with Node.js.",
    question: "Why is the 08:00 job last?",
    answer: "The desk printer is urgent at 08:30. The key reader is urgent at 09:00. Menus are due at 08:00 but marked Today. This list groups by priority first. Check any deadline that has already passed.",
    headline: "2 urgent · 3 open",
    input: {"title":"Lobby · 8 February · Morning","tasks":[{"priority":"Today","due":"08:00","owner":"Events","task":"Set out menus"},{"priority":"Urgent","due":"09:00","owner":"Reception","task":"Test the spare key reader"},{"priority":"Urgent","due":"08:30","owner":"IT","task":"Reconnect the desk printer"}]}
  },
  'meeting-overlap': {
    title: "Find a meeting across two calendar dates",
    description: "Compare Dubai, London and Toronto across midnight. Check the date in each city for one 30-minute slot and repeat the time-zone test locally with Node.js.",
    question: "Which day goes in the invitation?",
    answer: "In Dubai the call starts at 00:15 on 14 January 2027. London sees 20:15 and Toronto sees 15:15, both on 13 January. Use the UTC start when you send the invitation.",
    headline: "1 shared start time",
    input: {"date":"2027-01-14","duration":"30","people":[{"zone":"Asia/Dubai","start":"00:15","end":"00:45"},{"zone":"Europe/London","start":"19:30","end":"21:00"},{"zone":"America/Toronto","start":"15:00","end":"16:00"}]}
  },
  'print-size': {
    title: "Check the pixels for a 6 × 4 print with bleed",
    description: "Try a 1,800 × 1,200 photo at 300 PPI. See how an eighth of an inch of bleed changes the required pixels. Includes a repeatable Node.js example.",
    question: "The photo is 300 PPI. Why is it short?",
    answer: "An eighth of an inch on every edge makes the artwork 6.25 × 4.25 inches. At 300 PPI you need 1,875 × 1,275 pixels. The original photo is 75 pixels short in each direction.",
    headline: "282.353 PPI · below target",
    input: {"px":"1800","py":"1200","width":"6","height":"4","unit":"in","bleed":"0.125","goal":"300"}
  },
  'utm-builder': {
    title: "Make distinct UTM links for two QR placements",
    description: "Tag a welcome card and a lift sign for one hotel campaign. Keep the page language and section link, replace old tags and compare the URLs in Node.js.",
    question: "Which QR code brought the visitor?",
    answer: "The two links share a campaign. Look for welcome-card or lift-sign in utm_content. Both keep lang=ar and #suites. A scan only shows up if the destination records the tags.",
    headline: "2 tagged links",
    input: {"url":"https://example.org/stay?lang=ar&utm_source=old#suites","campaign":"Garden Suites","channels":[{"source":"Lobby","medium":"QR","content":"Welcome card"},{"source":"Lobby","medium":"QR","content":"Lift sign"}]}
  },
  'scope-change': {
    title: "Estimate design changes in quarter hours",
    description: "Work out the cost of two portrait crops and a new menu cover at AED 180 an hour. Review the draft estimate or reproduce it in Node.js.",
    question: "How much is 45 minutes of extra work?",
    answer: "At AED 180 an hour, 0.75 hours costs AED 135. Add 1.5 hours for a cover at AED 270. The sample asks for one extra working day. Review the draft before sharing it.",
    headline: "AED 405.00 extra",
    input: {"project":"Menu photography","request":"six edited photographs","currency":"AED","rate":"180","delay":"1","items":[{"item":"Two portrait crops","hours":"0.75"},{"item":"One menu cover","hours":"1.5"}]}
  },
  'csv-locator': {
    title: "Locate an extra semicolon after a multiline cell",
    description: "Find a fourth field in a three-column file. Check the line, column and data row after a quoted line break in the browser or with Node.js.",
    question: "Why does row 2 start on line 4?",
    answer: "The heading takes one line. The note “upper shelf” wraps across two more. Look on line 4 at column 11. The separator just before red adds an extra field.",
    headline: "1 issue · 3 records",
    input: {"csv":"id;note;qty\n001;\"upper\nshelf\";2\n002;tray;3;red","delimiter":"Semicolon","header":"Yes"}
  },
  'headerless-csv': {
    title: "Convert a headerless CSV with empty fields to JSON",
    description: "Map route, stop and code from a CSV with no headings. Keep the first record, quoted commas, blanks and zeros. Includes a Node.js test.",
    question: "Is an empty code the same as zero?",
    answer: "The first code stays “0004”. The second is an empty string. The last is “0”. The comma in “Gate, East” stays inside the stop name.",
    headline: "3 records · 3 columns",
    input: {"names":"route\nstop\ncode","csv":"09,\"Gate, East\",0004\n10,West,\n11,South,0"}
  }
};
