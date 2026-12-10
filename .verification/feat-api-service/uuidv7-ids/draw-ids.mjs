// Draws 5 IDs from the real `randomIds`, 5 ms apart, and checks each one and their order.
import { randomIds } from "../../../packages/adapters/system/ids.ts";

const uuidV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const ids = [];
for (let i = 0; i < 5; i++) {
  ids.push(randomIds.next());
  await new Promise((resolve) => setTimeout(resolve, 5));
}
for (const id of ids) console.log(id, uuidV7.test(id) ? "uuidv7" : "NOT-UUIDV7");
const inOrder = JSON.stringify([...ids].sort()) === JSON.stringify(ids);
console.log("sorted equals drawn:", inOrder);
process.exitCode = inOrder && ids.every((id) => uuidV7.test(id)) ? 0 : 1;
