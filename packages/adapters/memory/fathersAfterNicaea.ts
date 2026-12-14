import type { CorpusPassage } from "./inMemoryCollection";

const nicene = "Nicene and Post-Nicene (325–451)";

/**
 * The Passages of `fathersCorpus` written from the Council of Nicaea to that of
 * Chalcedon, apart from the Desert Fathers, in rough date order.
 */
export const fathersAfterNicaea: readonly CorpusPassage[] = [
  {
    id: "athanasius-made-man",
    title: "He was made man that we might be made God",
    author: "Athanasius",
    work: "On the Incarnation of the Word",
    era: nicene,
    year: 335,
    traditions: ["Greek"],
    summary:
      "Athanasius sums up why the Word took a body. He shared our nature so that we might share his immortality and come to know the unseen Father.",
    text: "For He was made man that we might be made God; and He manifested Himself by a body that we might receive the idea of the unseen Father; and He endured the insolence of men that we might inherit immortality.",
    source: "NPNF2 vol. 4, Athanasius, On the Incarnation of the Word, ch. 54",
  },
  {
    id: "aphrahat-faith-a-building",
    title: "Faith is like a building",
    author: "Aphrahat",
    work: "Demonstrations",
    era: nicene,
    year: 337,
    traditions: ["Syriac"],
    summary:
      "Aphrahat compares faith to a house raised stone by stone. Its foundation is Christ, the true Stone, on whom all the rest is built.",
    text: "Faith is compounded of many things, and by many kinds is it brought to perfection. For it is like a building that is built up of many pieces of workmanship and so its edifice rises to the top. And know, my beloved, that in the foundations of the building stones are laid, and so resting upon stones the whole edifice rises until it is perfected. Thus also the true Stone, our Lord Jesus Christ, is the foundation of all our faith.",
    source: "NPNF2 vol. 13, Aphrahat, Demonstration 1, Of Faith, §2",
  },
  {
    id: "ephrem-day-in-december",
    title: "The Day rose in December",
    author: "Ephrem the Syrian",
    work: "Hymns on the Nativity",
    era: nicene,
    year: 360,
    traditions: ["Syriac"],
    summary:
      "Ephrem sings of Christ's birth in the depth of winter. When the nights are longest, the Day without end rises on the world.",
    text: "In December when the nights are long, rose unto us the Day, of Whom there is no bound! In winter when all the world is gloomy, forth came the Fair One Who cheered all in the world!",
    source: "NPNF2 vol. 13, Ephrem the Syrian, Hymns on the Nativity, Hymn 3",
  },
  {
    id: "cyril-faith-holds-affairs",
    title: "By faith the world's affairs are held together",
    author: "Cyril of Jerusalem",
    work: "Catechetical Lectures",
    era: nicene,
    year: 350,
    traditions: ["Greek"],
    summary:
      "Cyril shows his catechumens that everyone already lives by faith. Farmers trust the harvest and sailors trust a plank of wood.",
    text: "By faith husbandry also is sustained, for he who believes not that he shall receive a harvest endures not the toils. By faith sea-faring men, trusting to the thinnest plank, exchange that most solid element, the land, for the restless motion of the waves, committing themselves to uncertain hopes, and carrying with them a faith more sure than any anchor.",
    source: "NPNF2 vol. 7, Cyril of Jerusalem, Catechetical Lecture 5, §3",
  },
  {
    id: "basil-study-of-scripture",
    title: "The study of inspired Scripture",
    author: "Basil the Great",
    work: "Letters",
    era: nicene,
    year: 358,
    traditions: ["Greek"],
    summary:
      "Writing to Gregory about the solitary life, Basil names Scripture as the surest guide to duty. Its lives of holy men are images to imitate.",
    text: "The study of inspired Scripture is the chief way of finding our duty, for in it we find both instruction about conduct and the lives of blessed men, delivered in writing, as some breathing images of godly living, for the imitation of their good works.",
    source: "NPNF2 vol. 8, Basil, Letter 2, To Gregory, §3",
  },
  {
    id: "gregory-nazianzus-impossible-to-express",
    title: "Impossible to express Him",
    author: "Gregory of Nazianzus",
    work: "Theological Orations",
    era: nicene,
    year: 380,
    traditions: ["Greek"],
    summary:
      "Gregory goes further than the Greek philosophers on the limits of speech about God. God cannot be put into words, and still less fully grasped by the mind.",
    text: "It is difficult to conceive God but to define Him in words is an impossibility, as one of the Greek teachers of Divinity taught, not unskilfully, as it appears to me; with the intention that he might be thought to have apprehended Him; in that he says it is a hard thing to do; and yet may escape being convicted of ignorance because of the impossibility of giving expression to the apprehension. But in my opinion it is impossible to express Him, and yet more impossible to conceive Him.",
    source:
      "NPNF2 vol. 7, Gregory Nazianzen, Oration 28, The Second Theological Oration, §4",
  },
  {
    id: "chrysostom-honour-christs-body",
    title: "Honour Christ's body in the poor",
    author: "John Chrysostom",
    work: "Homilies on Matthew",
    era: nicene,
    year: 390,
    traditions: ["Greek"],
    summary:
      "Chrysostom warns against adorning the church while neglecting the poor. The same Christ who is honoured at the altar goes cold and naked in the street.",
    text: "Wouldest thou do honor to Christ’s body? Neglect Him not when naked; do not while here thou honorest Him with silken garments, neglect Him perishing without of cold and nakedness.",
    source: "NPNF1 vol. 10, John Chrysostom, Homilies on Matthew, Homily 50",
  },
  {
    id: "augustine-restless-heart",
    title: "Our heart is restless",
    author: "Augustine of Hippo",
    work: "Confessions",
    era: nicene,
    year: 398,
    traditions: ["Latin"],
    summary:
      "Augustine opens his Confessions in praise of God. Made for God, the human heart finds no rest until it rests in him.",
    text: "Great art Thou, O Lord, and greatly to be praised; great is Thy power, and of Thy wisdom there is no end. And man, being a part of Thy creation, desires to praise Thee, man, who bears about with him his mortality, the witness of his sin, even the witness that Thou “resistest the proud,”—yet man, this part of Thy creation, desires to praise Thee. Thou movest us to delight in praising Thee; for Thou hast formed us for Thyself, and our hearts are restless till they find rest in Thee.",
    source: "NPNF1 vol. 1, Augustine, Confessions, bk. 1, ch. 1",
  },
  {
    id: "augustine-too-late",
    title: "Too late did I love Thee",
    author: "Augustine of Hippo",
    work: "Confessions",
    era: nicene,
    year: 398,
    traditions: ["Latin"],
    summary:
      "Augustine grieves the years he spent looking for beauty outside himself. All the while God was within him, waiting.",
    text: "Too late did I love Thee, O Fairness, so ancient, and yet so new! Too late did I love Thee! For behold, Thou wert within, and I without, and there did I seek Thee; I, unlovely, rushed heedlessly among the things of beauty Thou madest. Thou wert with me, but I was not with Thee.",
    source: "NPNF1 vol. 1, Augustine, Confessions, bk. 10, ch. 27",
  },
  {
    id: "augustine-two-cities",
    title: "Two cities formed by two loves",
    author: "Augustine of Hippo",
    work: "City of God",
    era: nicene,
    year: 426,
    traditions: ["Latin"],
    summary:
      "Augustine divides humanity into two cities by what each loves most. One loves itself to the contempt of God, the other loves God to the contempt of self.",
    text: "Accordingly, two cities have been formed by two loves: the earthly by the love of self, even to the contempt of God; the heavenly by the love of God, even to the contempt of self. The former, in a word, glories in itself, the latter in the Lord. For the one seeks glory from men; but the greatest glory of the other is God, the witness of conscience.",
    source: "NPNF1 vol. 2, Augustine, City of God, bk. 14, ch. 28",
  },
];
