// Self-check for the in-browser Form 16 parser and PII redaction. Run: npm test
import assert from 'node:assert/strict';
import { parseForm16, redactPII } from '../src/utils/localForm16';

const form16 = `
FORM NO. 16 PART B
Name and address of the Employer
Acme Technologies Pvt Ltd, Bengaluru 560001
Name and address of the Employee
Priya Sharma, Pune
PAN of the Employee ABCPS1234K   TAN of the Deductor BLRA12345B
1. Gross Salary
(a) Salary as per provisions contained in section 17(1) 14,80,000.00
2. Less: Allowances to the extent exempt under section 10
(e) House rent allowance under section 10(13A) 1,20,000.00
4. (a) Standard deduction under section 16(ia) 75,000.00
(a) Deduction in respect of life insurance premia, contributions to provident fund etc. under section 80C 1,62,000.00 1,50,000.00
(e) Deduction in respect of contribution by taxpayer to notified pension scheme under section 80CCD (1B) 50,000.00 50,000.00
(f) Deduction in respect of health insurance premia under section 80D 25,000.00 25,000.00
Total tax deducted 1,60,000.00
`;

const parsed = parseForm16(form16);
assert.ok(parsed, 'parses a TRACES-style Form 16');
assert.equal(parsed!.grossSalary, 1480000);
assert.equal(parsed!.hraExemption, 120000);
assert.equal(parsed!.deduction80C, 150000, 'takes the deductible (last) column, not 80CCD');
assert.equal(parsed!.deduction80CCD1B, 50000);
assert.equal(parsed!.deduction80D, 25000);
assert.equal(parsed!.tdsDeducted, 160000);
assert.equal(parsed!.deduction80G, undefined, 'absent fields stay empty');

assert.equal(parseForm16('hello, this is not a form 16'), null, 'unparseable text falls back');

const red = redactPII(form16 + '\nreach me at priya.s@example.in or +91 9876543210, Aadhaar 1234 5678 9012');
for (const leaked of ['ABCPS1234K', 'BLRA12345B', 'Priya Sharma', 'Acme Technologies', 'priya.s@example.in', '9876543210', '1234 5678 9012']) {
  assert.ok(!red.includes(leaked), `redacts ${leaked}`);
}
assert.ok(red.includes('14,80,000.00'), 'amounts are kept');

console.log('localForm16: all checks passed');
