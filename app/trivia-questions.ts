/**
 * The carol service quiz. Each run asks 15 at the current timings (see
 * REVEAL_SECONDS in config.ts), drawn in a fresh random order every time — or
 * the first 15 in this order with SHUFFLE_QUESTIONS off. Add, remove or reorder
 * freely; keep options short enough to sit side by side on one line.
 *
 * `answer` is the letter of the right option. Verses are NKJV. Thomas Nelson
 * allows up to 250 verses to be quoted, on screen included, as long as the
 * translation is credited — the trivia screen adds "NKJV" after each reference.
 */

export type TriviaQuestion = {
  question: string;
  options: [string, string, string, string];
  answer: "A" | "B" | "C" | "D";
  reference: string;
  verse: string;
};

export const QUESTIONS: TriviaQuestion[] = [
  {
    question: "How many wise men does Matthew say came to see Jesus?",
    options: ["Two", "Three", "Twelve", "He doesn’t say"],
    answer: "D",
    reference: "Matthew 2:1, 11",
    verse:
      "…wise men from the East came to Jerusalem… they presented gifts to Him: gold, frankincense, and myrrh.",
  },
  {
    question: "Which title does Isaiah give the promised child?",
    options: ["Good Shepherd", "Morning Star", "Prince of Peace", "Bread of Life"],
    answer: "C",
    reference: "Isaiah 9:6",
    verse:
      "…And His name will be called Wonderful, Counselor, Mighty God, Everlasting Father, Prince of Peace.",
  },
  {
    question: "In which town did Gabriel visit Mary?",
    options: ["Bethlehem", "Nazareth", "Jerusalem", "Jericho"],
    answer: "B",
    reference: "Luke 1:26–27",
    verse:
      "Now in the sixth month the angel Gabriel was sent by God to a city of Galilee named Nazareth, to a virgin betrothed to a man whose name was Joseph, of the house of David. The virgin’s name was Mary.",
  },
  {
    question: "How does Matthew begin the story of Jesus?",
    options: ["With a family tree", "With a star", "With a census", "With a shepherd"],
    answer: "A",
    reference: "Matthew 1:1",
    verse:
      "The book of the genealogy of Jesus Christ, the Son of David, the Son of Abraham.",
  },
  {
    question: "Whose throne did Gabriel say Jesus would receive?",
    options: ["Solomon’s", "Saul’s", "Herod’s", "David’s"],
    answer: "D",
    reference: "Luke 1:32",
    verse:
      "He will be great, and will be called the Son of the Highest; and the Lord God will give Him the throne of His father David.",
  },
  {
    question: "Which emperor’s decree sent Joseph and Mary to Bethlehem?",
    options: ["Nero", "Caesar Augustus", "Tiberius", "Julius Caesar"],
    answer: "B",
    reference: "Luke 2:1",
    verse:
      "And it came to pass in those days that a decree went out from Caesar Augustus that all the world should be registered.",
  },
  {
    question: "Which woman in Jesus’ family tree was King David’s great-grandmother?",
    options: ["Esther", "Rachel", "Ruth", "Miriam"],
    answer: "C",
    reference: "Matthew 1:5–6",
    verse:
      "Salmon begot Boaz by Rahab, Boaz begot Obed by Ruth, Obed begot Jesse, and Jesse begot David the king.",
  },
  {
    question: "What were the shepherds doing when the angel appeared?",
    options: ["Sleeping", "Keeping watch by night", "Travelling to Bethlehem", "Praying in the temple"],
    answer: "B",
    reference: "Luke 2:8–9",
    verse:
      "Now there were in the same country shepherds living out in the fields, keeping watch over their flock by night. And behold, an angel of the Lord stood before them…",
  },
  {
    question: "Which prophet foretold that a ruler would come from Bethlehem?",
    options: ["Micah", "Jonah", "Elijah", "Daniel"],
    answer: "A",
    reference: "Micah 5:2",
    verse:
      "But you, Bethlehem Ephrathah, though you are little among the thousands of Judah, yet out of you shall come forth to Me the One to be Ruler in Israel…",
  },
  {
    question: "Which angel appeared to Zacharias in the temple?",
    options: ["Michael", "Raphael", "Gabriel", "He isn’t named"],
    answer: "C",
    reference: "Luke 1:19",
    verse:
      "And the angel answered and said to him, “I am Gabriel, who stands in the presence of God, and was sent to speak to you and bring you these glad tidings.”",
  },
  {
    question: "What name did Zacharias write on a tablet for his son?",
    options: ["Zacharias", "Samuel", "Elijah", "John"],
    answer: "D",
    reference: "Luke 1:63",
    verse:
      "And he asked for a writing tablet, and wrote, saying, “His name is John.” So they all marveled.",
  },
  {
    question: "Who was governing Syria during the census?",
    options: ["Pontius Pilate", "Quirinius", "Herod", "Felix"],
    answer: "B",
    reference: "Luke 2:2",
    verse:
      "This census first took place while Quirinius was governing Syria.",
  },
  {
    question: "Why did Joseph go to Bethlehem for the census?",
    options: ["He owned land there", "Mary was born there", "Of the house of David", "He was a shepherd"],
    answer: "C",
    reference: "Luke 2:4",
    verse:
      "Joseph also went up from Galilee… to the city of David, which is called Bethlehem, because he was of the house and lineage of David.",
  },
  {
    question: "What sign did the angel give the shepherds?",
    options: ["A bright star", "A choir of angels", "A Babe in a manger", "A spotless lamb"],
    answer: "C",
    reference: "Luke 2:12",
    verse:
      "And this will be the sign to you: You will find a Babe wrapped in swaddling cloths, lying in a manger.",
  },
  {
    question: "How old was Jesus when He was named and circumcised?",
    options: ["Three days", "Seven days", "Forty days", "Eight days"],
    answer: "D",
    reference: "Luke 2:21",
    verse:
      "And when eight days were completed for the circumcision of the Child, His name was called JESUS, the name given by the angel before He was conceived in the womb.",
  },
  {
    question: "What had the Holy Spirit promised Simeon before he died?",
    options: ["To be high priest", "To see the Lord’s Christ", "To have a son", "To rebuild the temple"],
    answer: "B",
    reference: "Luke 2:26",
    verse:
      "And it had been revealed to him by the Holy Spirit that he would not see death before he had seen the Lord’s Christ.",
  },
  {
    question: "Which elderly prophetess spoke about Jesus in the temple?",
    options: ["Anna", "Hannah", "Deborah", "Huldah"],
    answer: "A",
    reference: "Luke 2:36, 38",
    verse:
      "Now there was one, Anna, a prophetess… and spoke of Him to all those who looked for redemption in Jerusalem.",
  },
  {
    question: "Where did the wise men find the young Child?",
    options: ["In a stable", "In the temple", "In a cave", "In a house"],
    answer: "D",
    reference: "Matthew 2:11",
    verse:
      "And when they had come into the house, they saw the young Child with Mary His mother, and fell down and worshiped Him.",
  },
  {
    question: "Where did Joseph take Mary and Jesus to escape Herod?",
    options: ["Nazareth", "Egypt", "Babylon", "Damascus"],
    answer: "B",
    reference: "Matthew 2:13",
    verse:
      "…“Arise, take the young Child and His mother, flee to Egypt, and stay there until I bring you word; for Herod will seek the young Child to destroy Him.”",
  },
  {
    question: "In John’s Gospel, what “became flesh and dwelt among us”?",
    options: ["The Light", "The Truth", "The Law", "The Word"],
    answer: "D",
    reference: "John 1:14",
    verse:
      "And the Word became flesh and dwelt among us, and we beheld His glory, the glory as of the only begotten of the Father, full of grace and truth.",
  },
];
