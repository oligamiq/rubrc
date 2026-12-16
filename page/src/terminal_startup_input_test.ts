import { startupInput } from "./terminal_startup_input.ts";

Deno.test("shell stays responsive; compiler submission and following bytes wait in order", async () => {
  const sent: string[] = [];
  const gate = Promise.withResolvers<void>();
  const input = startupInput(
    (s) => sent.push(s),
    () => gate.promise,
    console.error,
  );
  input.send("echo ok\r");
  input.send("cargo --version\r");
  input.send("car");
  input.send("go run");
  input.send("\r");
  input.send("echo next\r");
  const first = "echo ok\rcargo --version\rcargo run";
  if (sent.join("") !== first) throw Error("compiler not held or echo blocked");
  gate.resolve();
  await gate.promise;
  if (sent.join("") !== first + "\recho next\r") throw Error("lost input");
});

for (const cancel of [true, false]) {
  Deno.test(`held paste and history never execute after ${cancel ? "interrupt" : "dispose"}`, async () => {
    const sent: string[] = [];
    const gate = Promise.withResolvers<void>();
    const input = startupInput(
      (s) => sent.push(s),
      () => gate.promise,
      console.error,
    );
    input.send(cancel ? "rustc main.rs\r" : "\x1b[A");
    if (!cancel) input.send("\r");
    if (cancel) input.send("\x03");
    else input.dispose();
    gate.resolve();
    await gate.promise;
    if (sent.join("").includes("\r")) {
      throw Error("cancelled command submitted");
    }
    if (cancel && sent.at(-1) !== "\x03") throw Error("lost interrupt");
  });
}
