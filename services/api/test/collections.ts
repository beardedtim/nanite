// What the Manifest's Collections tests share: the Collections the API makes
// of the fake Soren's sources, and helpers to read and time the Manifest.
import { json, sorenSources } from "./sorenAnswers";

const ok = 200;
const unavailable = 503;

/** The era values of `sorenSources()`, as a fixed choice's options. */
const eraOptions = [
  { value: "ante-nicene", label: "Ante-Nicene (100–325)", count: null },
  {
    value: "nicene",
    label: "Nicene and Post-Nicene (325–451)",
    count: null,
  },
];

const workEra = {
  kind: "choice",
  key: "era",
  label: "Era",
  description: "The era of the work, where its dating is settled.",
  options: eraOptions,
};

/** The Collections the API makes of `sorenSources()`. */
export const collections = [
  {
    id: "ccel",
    label: "Christian Classics Ethereal Library",
    description: "The Church Fathers and later Christian writers.",
    filters: [
      {
        kind: "choice",
        key: "author",
        label: "Author",
        description:
          "Books credited to one person. Editorial sections (prefaces, introductions) are left out.",
      },
      {
        kind: "choice",
        key: "era",
        label: "Era",
        description:
          "The era of the book's author, where known. Editorial sections are left out.",
        options: eraOptions,
      },
      {
        kind: "choice",
        key: "tradition",
        label: "Tradition",
        description:
          "The church tradition of the book's author, where known. Editorial sections are left out.",
        options: [
          { value: "protestant", label: "Protestant", count: null },
          {
            value: "anglican",
            label: "Anglican",
            count: null,
            parent: "protestant",
          },
          { value: "jewish", label: "Jewish", count: null },
        ],
      },
    ],
  },
  {
    id: "bible",
    label: "Bible translations",
    description: "CEB, NET, NIV and NRSVUE, one passage per verse.",
    filters: [{ kind: "choice", key: "translation", label: "Translation" }],
  },
  {
    id: "sefaria",
    label: "Sefaria",
    description:
      "The Talmuds, Mishnah, Tosefta, Midrash, Targums and Second Temple works.",
    filters: [
      {
        kind: "choice",
        key: "collection",
        label: "Collection",
        options: [{ value: "mishnah", label: "Mishnah", count: null }],
      },
      workEra,
    ],
  },
  {
    id: "pseudepigrapha",
    label: "Old Testament Pseudepigrapha",
    description:
      "Jewish and early Christian works outside the Bible, such as 1 Enoch and 2 Baruch.",
    filters: [workEra],
  },
];

/** A clock a test moves by hand. */
export function clock() {
  let now = 0;
  return {
    now: () => now,
    pass: (ms: number) => {
      now += ms;
    },
  };
}

/** The status of the Manifest, and the Collections it lists. */
export async function collectionsIn(
  response: Response,
): Promise<{ status: number; collections: unknown }> {
  const body = (await response.json()) as { collections?: unknown };
  return { status: response.status, collections: body.collections };
}

/** The answer of the Manifest that lists `listed`. */
export function listing(listed: unknown) {
  return { status: ok, collections: listed };
}

/** Soren's sources while it is up, a 503 while it is down: each answer in turn. */
export function sourcesInTurn(...up: readonly boolean[]) {
  const left = [...up];
  return () =>
    left.shift() === true
      ? json(sorenSources())
      : json({ detail: "down" }, unavailable);
}
