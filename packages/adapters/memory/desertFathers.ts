import type { CorpusPassage } from "./inMemoryCollection";

const nicene = "Nicene and Post-Nicene (325–451)";

/**
 * The Passages of `fathersCorpus` from the Desert Fathers' writings: the Life
 * of Antony, Jerome's Lives of Paul and Hilarion, and Cassian.
 */
export const desertFathers: readonly CorpusPassage[] = [
  {
    id: "antony-sells-everything",
    title: "Antony gives away his inheritance",
    author: "Athanasius",
    work: "Life of Antony",
    era: nicene,
    year: 360,
    traditions: ["Desert monastic"],
    summary:
      "The young Antony hears the Gospel of the rich man read in church and takes it as spoken to him. He gives his land to his neighbours and his money to the poor.",
    text: "Antony, as though God had put him in mind of the Saints, and the passage had been read on his account, went out immediately from the church, and gave the possessions of his forefathers to the villagers—they were three hundred acres, productive and very fair—that they should be no more a clog upon himself and his sister. And all the rest that was movable he sold, and having got together much money he gave it to the poor, reserving a little however for his sister’s sake.",
    source: "NPNF2 vol. 4, Athanasius, Life of Antony, ch. 2",
  },
  {
    id: "antony-virtue-within",
    title: "Virtue is within us",
    author: "Athanasius",
    work: "Life of Antony",
    era: nicene,
    year: 360,
    traditions: ["Desert monastic"],
    summary:
      "Antony tells the monks not to be daunted by the word virtue. Unlike the learning the Greeks travel abroad for, it needs only a willing heart.",
    text: "But fear not to hear of virtue, nor be astonished at the name. For it is not far from us, nor is it without ourselves, but it is within us, and is easy if only we are willing. That they may get knowledge, the Greeks live abroad and cross the sea, but we have no need to depart from home for the sake of the kingdom of heaven, nor to cross the sea for the sake of virtue.",
    source: "NPNF2 vol. 4, Athanasius, Life of Antony, ch. 20",
  },
  {
    id: "antony-cells-in-the-mountains",
    title: "Cells in the mountains",
    author: "Athanasius",
    work: "Life of Antony",
    era: nicene,
    year: 360,
    traditions: ["Desert monastic"],
    summary:
      "After Antony's long discourse, his hearers take heart against the Evil One. Athanasius pictures the monks' mountain cells as full of psalms, fasting and harmony.",
    text: "While Antony was thus speaking all rejoiced; in some the love of virtue increased, in others carelessness was thrown aside, the self-conceit of others was stopped; and all were persuaded to despise the assaults of the Evil One, and marvelled at the grace given to Antony from the Lord for the discerning of spirits. So their cells were in the mountains, like filled with holy bands of men who sang psalms, loved reading, fasted, prayed, rejoiced in the hope of things to come, laboured in alms-giving, and preserved love and harmony one with another.",
    source: "NPNF2 vol. 4, Athanasius, Life of Antony, ch. 44",
  },
  {
    id: "jerome-paul-the-palm",
    title: "Paul's cave and palm tree",
    author: "Jerome",
    work: "Life of Paul the First Hermit",
    era: nicene,
    year: 376,
    traditions: ["Desert monastic"],
    summary:
      "Fleeing persecution, Paul finds a cave with a spring and a palm in the Egyptian desert. He takes it as God's gift and stays there in prayer for the rest of his life.",
    text: "Accordingly, regarding his abode as a gift from God, he fell in love with it, and there in prayer and solitude spent all the rest of his life. The palm afforded him food and clothing.",
    source: "NPNF2 vol. 6, Jerome, Life of Paul the First Hermit, ch. 6",
  },
  {
    id: "jerome-hilarion-meets-antony",
    title: "Hilarion goes to Antony",
    author: "Jerome",
    work: "Life of Hilarion",
    era: nicene,
    year: 390,
    traditions: ["Desert monastic"],
    summary:
      "The young Hilarion travels into the desert to see Antony and stays two months to learn from him. He studies Antony's prayer, humility and firmness.",
    text: "At that time he heard of the famous name of Antony, which was in the mouth of all the races of Egypt. He was fired with a desire to see him, and set out for the desert. He no sooner saw him than he changed his former mode of life and abode with him about two months, studying the method of his life and the gravity of his conduct: his assiduity in prayer, his humility in his dealings with the brethren, his severity in rebuke, his eagerness in exhortation.",
    source: "NPNF2 vol. 6, Jerome, Life of Hilarion, ch. 3",
  },
  {
    id: "cassian-accidie",
    title: "The midday demon",
    author: "John Cassian",
    work: "Institutes",
    era: nicene,
    year: 420,
    traditions: ["Desert monastic"],
    summary:
      "Cassian describes accidie, the weariness of heart that attacks monks around noon. It is the sixth of the eight vices he teaches monks to fight.",
    text: "Our sixth combat is with what the Greeks call ἀκηδία, which we may term weariness or distress of heart. This is akin to dejection, and is especially trying to solitaries, and a dangerous and frequent foe to dwellers in the desert; and especially disturbing to a monk about the sixth hour, like some fever which seizes him at stated times, bringing the burning heat of its attacks on the sick man at usual and regular hours.",
    source: "NPNF2 vol. 11, John Cassian, Institutes, bk. 10, ch. 1",
  },
  {
    id: "cassian-make-speed-to-save-me",
    title: "O God, make speed to save me",
    author: "John Cassian",
    work: "Conferences",
    era: nicene,
    year: 426,
    traditions: ["Desert monastic"],
    summary:
      "Abba Isaac gives the monks a single verse of the Psalms for unceasing prayer. It fits every feeling and every assault the soul can meet.",
    text: "And so for keeping up continual recollection of God this pious formula is to be ever set before you. “O God, make speed to save me: O Lord, make haste to help me,” for this verse has not unreasonably been picked out from the whole of Scripture for this purpose. For it embraces all the feelings which can be implanted in human nature, and can be fitly and satisfactorily adapted to every condition, and all assaults.",
    source: "NPNF2 vol. 11, John Cassian, Conferences, Conference 10, ch. 10",
  },
  {
    id: "cassian-grace-of-god",
    title: "Human pride and the grace of God",
    author: "John Cassian",
    work: "Conferences",
    era: nicene,
    year: 426,
    traditions: ["Desert monastic"],
    summary:
      "Abba Chaeremon likens the monk to a farmer whose harvest depends on more than his own toil. No one should credit their own effort with what God's mercy gives.",
    text: "But herein human pride should never try to put itself on a level with the grace of God or to intermingle itself with it, so as to fancy that its own efforts were the cause of Divine bounty, or to boast that a very plentiful crop of fruits was an answer to the merits of its own exertions.",
    source: "NPNF2 vol. 11, John Cassian, Conferences, Conference 13, ch. 3",
  },
];
