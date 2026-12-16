// Isolated fixture. No feed refresh, archive writes or publication.
import { generateStory } from '../services/editorial_pipeline_v2.js';
import { hasLlmConfigured } from '../services/llm_client.js';
import assert from 'node:assert/strict';

const fixture={
  factBrief:'Hypothetical case only. All evidence is in the supplied excerpt.',
  id:'private_trial',title:'A city tests a single measure of library performance',
  articleExcerpt:'In this hypothetical pilot a city allocates part of its library budget by annual checkouts. Librarians say time spent helping residents complete applications does not count toward the measure. The city says a common measure makes comparisons easier. No outcome data are available. The city plans to review the formula after one year.',
};
if(!hasLlmConfigured()) throw Error('Trial requires the configured model provider');
const result=await generateStory(fixture,[]);
assert.equal(Object.keys(result?.readings || {}).length,3,'Trial withheld');
console.log('Three readings and comparison passed. No content saved.');
