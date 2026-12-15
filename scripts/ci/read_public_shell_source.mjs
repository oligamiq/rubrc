// Read-only VFS source observation through the public terminal, not a private API.
export async function readPublicShellSource(page, token, promptPattern) {
  if(!/^[a-zA-Z0-9_]+$/.test(token))throw Error('invalid shell witness token');
  const read=()=>page.evaluate(()=>[...document.querySelectorAll('.xterm-rows>div')].map(x=>x.textContent.replace(/\u00a0/g,' ').trimEnd()).join('\n'));
  const command=async text=>{await page.click('.xterm-helper-textarea');await page.keyboard.type(text,{delay:1});await page.keyboard.press('Enter');};
  await command('clear');
  await page.waitForFunction(pattern=>{const lines=[...document.querySelectorAll('.xterm-rows>div')].map(x=>x.textContent.replace(/\u00a0/g,' ').trimEnd()).filter(x=>x.trim());return lines.length<=5&&lines.some(x=>new RegExp(pattern).test(x));},{timeout:30000},promptPattern);
  const before=await read();await command('cat /src/main.rs');
  // The next echo is queued behind cat; its fresh output and prompt form a barrier.
  const marker=`SOURCE_READ_${token}`;await command(`echo ${marker}`);
  await page.waitForFunction(({marker,pattern})=>{const lines=[...document.querySelectorAll('.xterm-rows>div')].map(x=>x.textContent.replace(/\u00a0/g,' ').trimEnd());const i=lines.findLastIndex(x=>x===marker);return i>=0&&lines.slice(i+1).some(x=>new RegExp(pattern).test(x));},{timeout:30000},{marker,pattern:promptPattern});
  return {method:'ordinary shell cat /src/main.rs followed by nonce echo',before,terminal:await read(),marker};
}
