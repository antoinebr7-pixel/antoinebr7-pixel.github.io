import test from 'node:test';
import assert from 'node:assert/strict';
import {paragraphs,readingMinutes} from '../../client/src/essayText.js';

test('preserve explicit paragraph breaks and italic markup',()=>{
  assert.deepEqual(paragraphs('Fire needs fuel.\n\nConsider *emptiness*.'),['Fire needs fuel.','Consider *emptiness*.']);
  const block=('An illustration of a familiar idea can make its meaning clearer to a reader. ').repeat(7).trim();
  assert.ok(paragraphs(block).length>1);
  assert.equal(paragraphs(block).join(' '),block);
});
test('reading time includes optional sections',()=>{
  assert.equal(readingMinutes({reading:['word '.repeat(220)]}),1);
  assert.equal(readingMinutes({reading:['word '.repeat(220)],modernTwist:{text:'Example.'}}),2);
});
