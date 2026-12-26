// Run: node apps/mobile/src/data/kyc.test.mjs (made-up numbers)
import assert from 'node:assert';
import { cleanDob, cleanPan, cleanPhone, formatDob } from './kyc.ts';

assert.equal(cleanPan(' abcpe1234f '), 'ABCPE1234F');
for (const bad of ['', 'ABCCE1234F', 'ABCPE12345', 'ABCPE1234FF', '999941057058']) assert.equal(cleanPan(bad), null, bad);
for (const ok of ['9876543210', '+91 98765 43210', '09876543210', '91-9876543210', '9187654321']) assert.match(cleanPhone(ok), /^\d{10}$/, ok);
for (const bad of ['', '5876543210', '987654321', '98765432101', 'abc']) assert.equal(cleanPhone(bad), null, bad);
assert.equal(cleanDob('28/02/1990'), '1990-02-28');
assert.equal(cleanDob('29/02/2000'), '2000-02-29');
for (const bad of ['', '29/02/1990', '31/04/1990', '02/28/1990', '00/01/1990', '01/01/1899', '01/01/2999', '1/1/1990', '28/02/90']) assert.equal(cleanDob(bad), null, bad);
let typed = '';
for (const key of '28021990') typed = formatDob(typed + key);
assert.equal(typed, '28/02/1990');
for (let i = 0; i < 10 && typed; i++) typed = formatDob(typed.slice(0, -1)); // backspace never gets stuck on a slash
assert.equal(typed, '');
console.log('kyc checks passed');
