// Facts and a report that passes every rule, shared by the report and render tests. Each test
// breaks one thing in a fresh copy from goodReport().
const NEW_CODE = 1;
const EXISTING = 2;
const FRAME = 3;
const OUTSIDE = 4;

const file = (path, proposed, status = "modified") => ({
  added: 1,
  area: "Area",
  owners: [],
  path,
  removed: 0,
  ring: proposed,
  status,
  why: "Proposed by collect.",
});

const FACTS = {
  change: {
    base: "main",
    branch: "feat/chat",
    evidence: ".verification/feat-chat",
    head: "HEAD",
  },
  dependencies: [],
  evidence: {
    attacks: [],
    baseline: "00-baseline.log",
    checks: [
      { exit: null, path: "00-baseline.log", tests: [] },
      {
        exit: 0,
        path: "step-1/check.log",
        tests: [{ failed: 0, passed: 5, suite: "app", total: 5 }],
      },
    ],
    files: [
      "00-baseline.log",
      "01-chat.png",
      "MANUAL_TEST_STEPS.md",
      "step-1/check.log",
    ],
    final: "step-1/check.log",
    notCovered: ["Screen readers."],
    redTests: [],
    report: { path: null, title: null, verdict: null },
    screenshots: ["01-chat.png"],
    videos: [],
    work: {
      allApproved: true,
      pieces: [{ approved: true, name: "step-1", reviews: 2, sentBack: 1 }],
      reviews: 2,
      sentBack: 1,
    },
  },
  files: [
    file("src/chat.ts", NEW_CODE, "added"),
    file("src/notes.ts", EXISTING),
    file("src/index.ts", EXISTING),
  ],
  people: { authors: ["Builder"], signedBy: [] },
  unmatched: [],
  untouched: ["Sign-in"],
  version: 1,
};

const ring = (id) => ({
  check: "Open the page and send a message.",
  ifWrong: "Everyone who chats.",
  ring: id,
  screenshots: [],
  summary: "Chat is new.",
});

/** A report that passes every rule. */
const goodReport = () => ({
  checkedBy: "One reviewer",
  claims: [
    {
      evidence: ["01-chat.png"],
      ring: NEW_CODE,
      status: "Seen",
      text: "Sending a message shows it.",
    },
    {
      evidence: [],
      notCovered: 0,
      ring: EXISTING,
      status: "Not checked",
      text: "Screen readers were not tried.",
    },
  ],
  moves: [{ path: "src/index.ts", ring: NEW_CODE, why: "Only adds exports." }],
  rings: [
    {
      ...ring(NEW_CODE),
      screenshots: [{ caption: "A sent message", path: "01-chat.png" }],
    },
    ring(EXISTING),
  ],
  title: "Chat",
  version: 1,
});

export { EXISTING, FACTS, FRAME, goodReport, NEW_CODE, OUTSIDE, ring };
