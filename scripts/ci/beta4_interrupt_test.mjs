import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as ui from './beta4_ui.mjs';

test('the UI distinguishes interrupted children from a natural 130', () => {
  const stopped=['/ $ cargo run','B4_SPIN','Interrupted','/ $'];
  const natural=['/ $ cargo run','NATURAL_EXIT','Command exited with status: 130','/ $'];
  ui.checkChildResult(stopped, true);
  ui.checkChildResult(natural, false);
  assert.throws(()=>ui.checkChildResult([stopped[0],stopped[1],natural[2],stopped[3]],true));
  assert.throws(()=>ui.checkChildResult([natural[0],natural[1],stopped[2],natural[3]],false));
  assert.throws(()=>ui.checkChildResult([...stopped.slice(0,2),natural[2],...stopped.slice(2)],true));
});
