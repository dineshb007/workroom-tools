import test from 'node:test';
import assert from 'node:assert/strict';
import hospitality from './hospitality.mjs';
import clinic from './clinic-office.mjs';
import field from './field-service.mjs';

const catalogue = [...hospitality, ...clinic, ...field];
const tools = new Map(catalogue.map(t => [t.id, t.run]));

test('Each service collection has ten tools with working examples', () => {
  assert.deepEqual([hospitality.length, clinic.length, field.length], [10, 10, 10]);
  assert.equal(tools.size, 30);
  for (const tool of catalogue) {
    const sample = Object.fromEntries(tool.fields.map(([key, , , value]) => [key, value]));
    const result = tool.run(sample);
    const [label, value] = tool.example;
    assert.equal(String(result[label]), value, tool.id);
    assert.deepEqual(tool.run(sample), result, tool.id);
  }
});

function check(id, input, expected, invalid = []) {
  test(id, () => {
    const run = tools.get(id);
    const result = run(input);
    for (const [key, value] of Object.entries(expected)) assert.equal(result[key], value, key);
    for (const [patch, reason] of invalid) assert.throws(() => run({ ...input, ...patch }), reason);
  });
}

check('restaurant-arrival-pacing', { bookings: '23:15,3\n23:14,3\n23:00,2\n23:59,5', cap: 4 },
  { 'Slots above the limit': 2, 'Diners above the limit': 2, 'Peak arrivals in 15 minutes': 5 },
  [[{ bookings: '24:00,3' }, /24-hour/], [{ bookings: '09:01,0' }, /whole/], [{ bookings: '10:10,3\n'.repeat(301).trim() }, /300/]]);

check('dining-table-match', { seats: '8,2,4', parties: '2,4,8,6' },
  { 'Diners seated': 14, 'Waiting': 'Party 4 (6)', 'Unused table numbers': 'None' },
  [[{ seats: '4,,5' }, /whole/], [{ parties: '2.5' }, /whole/]]);

check('banquet-menu-tally', { orders: 'A,4,1,1,1\r\nB,4,1,2,2' },
  { 'Guests': 8, 'Main C': 3, 'Tables to check': 'A  •  1 missing\nB  •  1 extra' },
  [[{ orders: 'A,4,1,1,2\na,5,1,2,2' }, /separate label/], [{ orders: 'A,4,1,1' }, /4 counts/]]);

check('kitchen-prep-batches', { items: 'Bread,17,9,8\nBuns,1,0,6\nCake,3,3,9' },
  { 'Items needing prep': 2, 'Surplus portions after prep': 'Buns  •  5' },
  [[{ items: 'Soup,7,1,0' }, /positive/], [{ items: 'Soup,5,-1,3' }, /whole/]]);

check('hotel-cleaning-workload', { departures: 0, full: 45, stays: 9, refresh: 10, team: 2, minutes: 60 },
  { 'Minutes short': 0, 'Spare minutes': 30, 'Total minutes needed': 90 });

check('hotel-block-pickup', { first: '2028-02-28', held: '2,0,1', booked: '1,1,1' },
  { 'By night': '2028-02-28  •  1 unused\n2028-02-29  •  1 over\n2028-03-01  •  0 unused', 'Room nights above allocation': 1 },
  [[{ held: '2' }, /same number/], [{ first: '2199-12-31' }, /2199/]]);

check('hotel-linen-return', { linen: 'Napkins,12,9,3\nSheets,9,8,2' },
  { 'Unaccounted pieces': 0, 'Excess pieces': 1, 'Still at the laundry': 5 },
  [[{ linen: 'Napkins,12,9,3\n\nSheets,9,7,2' }, /gaps/]]);

check('hotel-found-item-notice', { area: 'Garden', day: '2028-02-29', desk: 'Guest services desk' },
  { 'Guest notice': 'Did you leave something in the garden? We found an item on 29 February 2028. Please ask at the guest services desk and describe what you lost.' });

check('restaurant-menu-update', { service: 'Lunch', dish: 'Apple pie', alternative: 'Cake' },
  { 'Service': 'Lunch', 'Staff note': 'Mark “Apple pie” as sold out for lunch. Check existing orders with the kitchen. Confirm the guest’s choice before replacing any dish.' },
  [[{ alternative: 'APPLE   PIE' }, /different dish/], [{ dish: 'A'.repeat(81) }, /80/]]);

check('hotel-room-status-check', { due: 'a01,B02,A04', clean: '-', checked: 'A01' },
  { 'Missing both marks': 'B02, A04', 'Inspected without a clean mark': 'A01', 'Both marks present': 'None' },
  [[{ due: 'A01,a01' }, /once/], [{ clean: 'A01,,B02' }, /codes/]]);

check('clinic-attendance-records', { total: 12, attended: 0, missed: 0, cancelled: 10 },
  { 'Statuses to check': 2, 'Attendance among known visits': 'No cases' },
  [[{ attended: 3 }, /exceed/]]);

check('clinic-call-comparison', { first: 6, firstLost: 1, second: 15, secondLost: 4 },
  { 'Change in percentage points': '10.00', 'Later abandonment rate': '26.7%', 'Change in abandoned calls': 3 },
  [[{ firstLost: 7 }, /cannot exceed/], [{ secondLost: 16 }, /cannot exceed/]]);

check('clinic-refilled-slots', { cancelled: 5, closed: 5, waiting: 0, other: 0 },
  { 'Reopened but unfilled': 0, 'Share of reopened slots refilled': 'No cases', 'Waiting list share of replacements': 'No cases' },
  [[{ other: 1 }, /exceed/]]);

check('clinic-office-backlog', { pending: 7, daily: 11, available: 49, duration: 5 },
  { 'Working days to clear': 'No spare daily capacity', 'Tasks left after five working days': 17, 'Whole tasks per day': 9 });

check('clinic-reception-cover', { start: '23:00', required: '3,2', staffed: '5,1' },
  { 'Uncovered desk minutes': 30, 'Extra desk minutes': 60, 'Cover needed': '23:30–24:00  •  1 short' },
  [[{ start: '23:01' }, /midnight/], [{ required: '1' }, /same number/], [{ staffed: 'desk profiles' }, /anonymous/]]);

check('clinic-desk-notice', { from: 'East reception', to: 'West reception', start: '13:00', end: '13:15' },
  { 'Desk sign': 'East reception is closed today from 13:00 to 13:15. Please use West reception during this time.' },
  [[{ from: 'West reception' }, /different/], [{ end: '12:55' }, /later/]]);

check('clinic-reception-queue', { start: '08:00', initial: 5, joined: '0,4,1', left: '4,0,3' },
  { 'Peak recorded queue': 5, 'First recorded peak': '08:00', 'Waiting at close': 3 },
  [[{ left: '6,0,0' }, /08:15/], [{ left: '0' }, /matching/], [{ joined: '5,,,6' }, /anonymous/]]);

check('clinic-admin-allocation', { packs: 2, team: 3, first: 3 },
  { 'Next starting position': 2, 'Packs per position': 'Position 1  •  1\nPosition 2  •  0\nPosition 3  •  1' },
  [[{ first: 4 }, /within/]]);

check('clinic-admin-slots', { start: '08:00', end: '08:55', pause: '08:15', resume: '08:20', slot: 15, gap: 20 },
  { 'Complete bookings': 2, 'Proposed times': '08:00–08:15\n08:35–08:50' },
  [[{ pause: '07:45' }, /break/], [{ resume: '08:15' }, /break/]]);

check('clinic-reception-survey', { one: 0, two: 2, three: 0, four: 0, five: 2 },
  { 'Average out of 5': '3.50', 'Median out of 5': 3.5, 'Four or five stars': '50.0%' },
  [[{ two: 0, five: 0 }, /at least one/]]);

check('field-visit-route', { start: '22:30', jobs: 'A1, 15, 23:00, 23:00, 60', back: 10, end: '23:55' },
  { 'Waiting minutes': 15, 'Late starts': 'None', 'Return to base': '00:10 (day 2)', 'Minutes past return deadline': 15 },
  [[{ jobs: 'A1,5,23:10,22:50,5' }, /precedes/], [{ jobs: 'A1,5,22:60,23:40,8' }, /24-hour/], [{ end: '06:00' }, /same day/]]);

check('contractor-parts-kits', { kits: 3, parts: 'L,2,20,10\nM,3,15,0' },
  { 'Requested kits ready to pack': 3, 'Extra units needed': 'None', 'Parts limiting capacity': 'L, M' },
  [[{ parts: 'L,3,2,3' }, /exceed/], [{ parts: 'L,0,10,0' }, /whole/]]);

check('contractor-job-review', { code: 'A22', visit: 'Work finished', notes: 'Filed', parts: 'Usage recorded', update: 'Done' },
  { 'Open actions': 0, 'Office status': 'Ready for office review' },
  [[{ code: 'bad@code' }, /short code/]]);

check('field-van-transfers', { vans: 'A,0,4\nB,6,3\nC,8,4\nD,0,1' },
  { 'Units moved': 5, 'Units still short': 0, 'Spare units left': 2, 'Transfer plan in units': 'B → A  •  3\nC → A  •  1\nC → D  •  1' },
  [[{ vans: 'A,1,2' }, /two vans/], [{ vans: 'a,2,3\nA,2,3' }, /once/]]);

check('field-repeat-visits', { first: '2024-02-29', months: 12, visits: 5 },
  { 'Short months adjusted': 3, 'Weekend visits': 2, 'Planned visits': '2024-02-29\n2025-02-28  •  adjusted\n2026-02-28  •  adjusted  •  weekend\n2027-02-28  •  adjusted  •  weekend\n2028-02-29' },
  [[{ first: '2199-12-31' }, /2199/]]);

check('field-access-request', { code: 'j-10', date: '2030-01-14', early: '07:45', late: '08:05', duration: 60, point: 'Site office' },
  { 'Latest expected finish': '09:05', 'Arrival window in minutes': 20 },
  [[{ early: '08:05' }, /after/], [{ late: '23:00' }, /midnight/]]);

check('field-first-visit-review', { total: 8, done: 8, parts: 0, access: 0, other: 0 },
  { 'Completed on first visit': '100.0%', 'Reasons and share of returns': 'No returns' },
  [[{ parts: 1 }, /exactly once/], [{ done: 7 }, /exactly once/]]);

check('contractor-equipment-returns', { asOf: '2028-02-29', days: 1, items: 'A, 2028-03-01\nB, 2028-02-29\nC, 2028-02-28' },
  { 'Overdue list': 'C  •  2028-02-28 (1 day late)', 'Due in review window': 'B  •  2028-02-29 (today)\nA  •  2028-03-01', 'Due later': 'None' },
  [[{ items: 'A, 2027-02-29' }, /real dates/], [{ items: 'A, 1899-01-01' }, /1900/]]);

check('field-time-log-check', { start: '08:30', end: '10:00', travel: 30, work: 54, breaks: 5, admin: 8 },
  { 'Unassigned minutes': 0, 'Minutes over the shift': 7, 'Finish day': 'Same day' },
  [[{ end: '08:30' }, /distinct/]]);

check('contractor-snag-groups', { snags: 'X1,Decor,West\nX2,DECOR,EAST\nX3,decor,WEST' },
  { 'Crew lists': 'DECOR\nWEST  •  X1, X3\nEAST  •  X2', 'Trades': 1, 'Snags included': 3 },
  [[{ snags: 'A,Decor,West\na,Decor,West' }, /once/], [{ snags: 'A,Decor' }, /3 comma/]]);
