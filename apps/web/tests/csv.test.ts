import { describe, it, expect } from 'vitest';
import { csvText } from '../src/lib/csv';
describe('spreadsheet-safe operational exports', () => {
  it('neutralises formulas after leading whitespace', () => {
    expect(csvText([['  =1+1', '\t=1+1']])).toBe('"\'  =1+1","\'\t=1+1"');
  });
  it('neutralises formulas in user-controlled labels while preserving quoting', () => {
    expect(
      csvText([
        ['=HYPERLINK("https://invalid.test")', '+1', '-1', '@SUM(A1)', 'Admissions, "north"'],
      ]),
    ).toBe(
      '"\'=HYPERLINK(""https://invalid.test"")","\'+1","\'-1","\'@SUM(A1)","Admissions, ""north"""',
    );
  });
});
