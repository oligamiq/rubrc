// Public keyboard/clipboard only; no Monaco globals, private model or test API.
// Use in an isolated measurement browser with clipboard permissions granted.
export async function replaceAndVerifyEditorSource(page, source) {
  const selector = await page.evaluate(() => {
    // New Monaco uses EditContext on a div and keeps a readonly IME textarea.
    // Prefer the element that owns public paste/copy events, not that fallback.
    if (document.querySelector('.monaco-editor .native-edit-context')) return '.monaco-editor .native-edit-context';
    return '.monaco-editor textarea:not([readonly]):not([aria-hidden="true"])';
  });
  const focusEditor = async () => {
    // Monaco's textarea can be covered by rendered text; pointer clicks may
    // leave xterm focused. Use the public DOM input and verify actual focus.
    await page.focus(selector);
    await page.waitForFunction(selector => document.activeElement?.matches(selector), {timeout:10000}, selector);
  };
  const chord = async key => {
    await focusEditor();
    await page.keyboard.down('Control');
    try { await page.keyboard.press(key); } finally { await page.keyboard.up('Control'); }
  };
  await focusEditor();
  await page.evaluate(text => navigator.clipboard.writeText(text), source);
  await chord('KeyA');
  await chord('KeyV');
  // Await renderer paint, not a fixed delay that would hide synchronization bugs.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await chord('KeyA');
  const sentinel='__rubrc_clipboard_verify_pending__';
  await page.evaluate(text => navigator.clipboard.writeText(text), sentinel);
  await chord('KeyC');
  await page.waitForFunction(sentinel => navigator.clipboard.readText().then(text => text !== sentinel), {timeout:10000}, sentinel);
  const actual=await page.evaluate(() => navigator.clipboard.readText());
  if(actual.replaceAll('\r\n','\n')!==source.replaceAll('\r\n','\n')){
    const error=new Error('editor clipboard roundtrip differs from expected source');
    error.actualSource=actual;throw error;
  }
  await page.keyboard.press('ArrowRight');
  return {method:'public clipboard paste/copy roundtrip',source:actual};
}
