import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { xlsxBytes } from '../src/admin/xlsx.js';

test('excel export keeps numbers as numbers and text as text', () => {
  const sheet = strFromU8(unzipSync(xlsxBytes([{ name: '=1+1 <Paneer>', amount: 320 }]))['xl/worksheets/sheet1.xml']);
  assert.match(sheet, /<c><v>320<\/v><\/c>/);
  assert.match(sheet, /t="inlineStr"><is><t xml:space="preserve">=1\+1 &lt;Paneer&gt;</);
  assert.doesNotMatch(sheet, /<f>/);
});
