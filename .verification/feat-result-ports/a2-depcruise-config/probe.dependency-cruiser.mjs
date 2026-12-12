// The real config plus one probe rule that forbids every import of packages/use-cases/.
// Used by MANUAL_TEST_STEPS.md step 4 to show that a violation fails depcruise.
import base from "../../../.dependency-cruiser.mjs";

export default {
  ...base,
  forbidden: [
    {
      name: "probe",
      severity: "error",
      from: {},
      to: { path: "^packages/use-cases/" },
    },
  ],
};
