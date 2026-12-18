import test from 'node:test';
import assert from 'node:assert/strict';
import { THINKERS } from '../config/thinkers.js';
import { candidatesFor, passageFor, selectPassage } from '../../client/src/passages.js';

test('the complete roster has distinct, attributed excerpts with stable keys',()=>{
  assert.equal(THINKERS.length,71);
  for(const {id} of THINKERS) {
    const list=candidatesFor(id);
    const newAuthors = ['isaiah_berlin','leo_tolstoy','fyodor_dostoevsky','martin_luther','blaise_pascal','erving_goffman','albert_hirschman','joseph_schumpeter','john_maynard_keynes','friedrich_hayek'];
    assert.ok(list.some(q=>q.text.trim().split(/\s+/).length>=6),id);
    assert.ok(list.length>=(newAuthors.includes(id)?1:5),id);
    assert.equal(new Set(list.map(q=>q.key)).size,list.length);
    assert.equal(new Set(list.map(q=>q.text.toLowerCase())).size,list.length);
    for(const q of list) {
      assert.ok(q.work.trim() && q.chapter.trim() && q.text.trim() && q.concepts.length,id);
      assert.equal(new URL(q.url).protocol,'https:');
      assert.equal(passageFor(id,q.key,[q.work]).text,q.text);
    }
  }
});
test('selection respects authorship, reviewed choices and title variants',()=>{
  const reading=Object.freeze({thinkerId:'immanuel_kant',passageKey:'primary',
    textsReferenced:['Groundwork of the Metaphysics of Morals']});
  assert.equal(selectPassage('immanuel_kant',reading).key,'primary');
  assert.equal(selectPassage('plato',reading),null);
  assert.equal(selectPassage('constructor',{}),null);
  assert.match(selectPassage('john_rawls',{headline:'Status behind the veil of ignorance'}).text,/no one knows/);
  assert.match(selectPassage('karl_popper',{headline:'Testing falsifiable science'}).text,/refutable/);
});

test('reviewed essays do not fall back to a topic fragment or an unselected quote',()=>{
  const reading={editorialVersion:'v2',thinkerId:'ester_boserup',textsReferenced:['The Conditions of Agricultural Growth']};
  assert.equal(selectPassage('ester_boserup',reading),null);
  assert.equal(selectPassage('ester_boserup',{...reading,passageKey:'q1'}),null);
});


test('every thinker has a new source-linked study passage plus a choice of usable passages',()=>{
  for(const {id} of THINKERS) {
    const list=candidatesFor(id).filter(p=>p.text.trim().split(/\s+/).length>=6);
    assert.ok(list.length>=2,id);
    assert.ok(list.some(p=>p.key.startsWith('study') && p.concepts[0] && p.chapter && p.url.startsWith('https://')),id);
  }
  for(const [id,concept,chapter] of [['niccolo_machiavelli','mercenary arms','XII'],['niccolo_machiavelli','resistance to reform','VI'],['albert_hirschman','voice and institutional repair','Chapter 3 · Voice']])
    assert.ok(candidatesFor(id).some(p=>p.chapter===chapter && p.concepts.includes(concept)));
});
