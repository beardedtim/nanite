// The A3 rules with a2's original exclude, to show that exclude hid resolved third-party imports.
import config from "../../../.dependency-cruiser.mjs";
export default {
  ...config,
  options: { ...config.options, exclude: { path: "(^|/)(node_modules|dist|\\.verification)/" } },
};
