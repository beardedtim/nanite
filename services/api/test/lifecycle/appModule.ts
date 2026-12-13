// Stands in for the app's modules: `app.ts` imports it only from its start
// step, so it must not be evaluated before every init step has run.
import { evaluated } from "./evaluated";

evaluated.appModule = true;
process.stdout.write("app module evaluated\n");

/** The running app's name, as the shutdown handler prints it. */
export const appName = "the app";
