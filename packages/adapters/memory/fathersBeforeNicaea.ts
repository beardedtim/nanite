import type { CorpusPassage } from "./inMemoryCollection";

const apostolic = "Apostolic Fathers (to c. 150)";
const anteNicene = "Ante-Nicene (c. 150–325)";

/** The Passages of `fathersCorpus` written before the Council of Nicaea, in date order. */
export const fathersBeforeNicaea: readonly CorpusPassage[] = [
  {
    id: "clement-rome-love-unites",
    title: "Love unites us to God",
    author: "Clement of Rome",
    work: "First Epistle to the Corinthians",
    era: apostolic,
    year: 96,
    traditions: ["Greek"],
    summary:
      "Clement praises love as the bond that joins the Church to God and to itself. Love, he says, makes no schisms and does everything in harmony.",
    text: "Love unites us to God. Love covers a multitude of sins. Love beareth all things, is long-suffering in all things. There is nothing base, nothing arrogant in love. Love admits of no schisms: love gives rise to no seditions: love does all things in harmony.",
    source:
      "ANF vol. 9, Clement of Rome, First Epistle to the Corinthians, ch. 49",
  },
  {
    id: "ignatius-wheat-of-god",
    title: "The wheat of God",
    author: "Ignatius of Antioch",
    work: "Epistle to the Romans",
    era: apostolic,
    year: 107,
    traditions: ["Greek"],
    summary:
      "On his way to martyrdom, Ignatius begs the Roman Christians not to save him. He longs to be ground like wheat so that he may become the pure bread of Christ.",
    text: "I write to the Churches, and impress on them all, that I shall willingly die for God, unless ye hinder me. I beseech of you not to show an unseasonable good-will towards me. Suffer me to become food for the wild beasts, through whose instrumentality it will be granted me to attain to God. I am the wheat of God, and let me be ground by the teeth of the wild beasts, that I may be found the pure bread of Christ.",
    source: "ANF vol. 1, Ignatius, Epistle to the Romans, ch. 4",
  },
  {
    id: "justin-sunday-gathering",
    title: "The gathering on Sunday",
    author: "Justin Martyr",
    work: "First Apology",
    era: anteNicene,
    year: 155,
    traditions: ["Greek"],
    summary:
      "Justin describes to the emperor how Christians meet each Sunday. The apostles and prophets are read aloud, and the one presiding teaches from them.",
    text: "And on the day called Sunday, all who live in cities or in the country gather together to one place, and the memoirs of the apostles or the writings of the prophets are read, as long as time permits; then, when the reader has ceased, the president verbally instructs, and exhorts to the imitation of these good things.",
    source: "ANF vol. 1, Justin Martyr, First Apology, ch. 67",
  },
  {
    id: "irenaeus-living-man",
    title: "The glory of God is a living man",
    author: "Irenaeus of Lyons",
    work: "Against Heresies",
    era: anteNicene,
    year: 180,
    traditions: ["Greek"],
    summary:
      "Irenaeus holds that a human being fully alive shows God's glory. Life itself, for him, consists in seeing God as the Word reveals the Father.",
    text: "For the glory of God is a living man; and the life of man consists in beholding God. For if the manifestation of God which is made by means of the creation, affords life to all living in the earth, much more does that revelation of the Father which comes through the Word, give life to those who see God.",
    source: "ANF vol. 1, Irenaeus, Against Heresies, bk. 4, ch. 20, §7",
  },
  {
    id: "clement-alexandria-word-became-man",
    title: "The Word became man",
    author: "Clement of Alexandria",
    work: "Exhortation to the Heathen",
    era: anteNicene,
    year: 195,
    traditions: ["Greek"],
    summary:
      "Clement urges the pagans of his day to listen to the Word who now speaks to them in person. The Word became man so that humans could learn how to become like God.",
    text: "And now the Word Himself clearly speaks to thee, shaming thy unbelief; yea, I say, the Word of God became man, that thou mayest learn from man how man may become God. Is it not then monstrous, my friends, that while God is ceaselessly exhorting us to virtue, we should spurn His kindness and reject salvation",
    source:
      "ANF vol. 2, Clement of Alexandria, Exhortation to the Heathen, ch. 1",
  },
  {
    id: "tertullian-blood-is-seed",
    title: "The blood of Christians is seed",
    author: "Tertullian",
    work: "Apology",
    era: anteNicene,
    year: 197,
    traditions: ["Latin"],
    summary:
      "Tertullian tells Rome's magistrates that persecution does not work. Every Christian put to death brings more people to the faith.",
    text: "Nor does your cruelty, however exquisite, avail you; it is rather a temptation to us. The oftener we are mown down by you, the more in number we grow; the blood of Christians is seed.",
    source: "ANF vol. 3, Tertullian, Apology, ch. 50",
  },
  {
    id: "tertullian-wall-of-faith",
    title: "The wall of faith",
    author: "Tertullian",
    work: "On Prayer",
    era: anteNicene,
    year: 200,
    traditions: ["Latin"],
    summary:
      "Tertullian closes his treatise by calling prayer the Christian's armour. Believers keep watch with it by day and by night.",
    text: "Prayer is the wall of faith: her arms and missiles against the foe who keeps watch over us on all sides. And, so never walk we unarmed. By day, be we mindful of Station; by night, of vigil.",
    source: "ANF vol. 3, Tertullian, On Prayer, ch. 29",
  },
  {
    id: "cyprian-public-and-common",
    title: "Our prayer is public and common",
    author: "Cyprian of Carthage",
    work: "On the Lord's Prayer",
    era: anteNicene,
    year: 252,
    traditions: ["Latin"],
    summary:
      "Cyprian notes that Christ taught his disciples to say 'Our Father', not 'My Father'. Whoever prays asks on behalf of the whole people, who are one.",
    text: "Our prayer is public and common; and when we pray, we pray not for one, but for the whole people, because we the whole people are one. The God of peace and the Teacher of concord, who taught unity, willed that one should thus pray for all, even as He Himself bore us all in one.",
    source: "ANF vol. 5, Cyprian, Treatise 4, On the Lord's Prayer, §8",
  },
  {
    id: "cyprian-church-for-mother",
    title: "The Church for his mother",
    author: "Cyprian of Carthage",
    work: "On the Unity of the Church",
    era: anteNicene,
    year: 251,
    traditions: ["Latin"],
    summary:
      "Writing against a schism in Carthage, Cyprian insists there is one Church. Whoever leaves it cuts himself off from the promises made to her.",
    text: "Whoever is separated from the Church and is joined to an adulteress, is separated from the promises of the Church; nor can he who forsakes the Church of Christ attain to the rewards of Christ. He is a stranger; he is profane; he is an enemy. He can no longer have God for his Father, who has not the Church for his mother.",
    source: "ANF vol. 5, Cyprian, Treatise 1, On the Unity of the Church, §6",
  },
];
