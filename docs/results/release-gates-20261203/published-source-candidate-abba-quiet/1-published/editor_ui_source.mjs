// Public keyboard/clipboard only; no Monaco globals, private model or test API.
// Use in an isolated measurement browser with clipboard permissions granted.
export async function replaceAndVerifyEditorSource(page, source) {
  const chord = async key => {
    await page.keyboard.down('Control');
    try { await page.keyboard.press(key); } finally { await page.keyboard.up('Control'); }
  };
  await page.click('.monaco-editor textarea');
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
