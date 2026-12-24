"use strict";
/* =====================================================================
   FAST ELA Reading (Grade 3) — interactive lessons
   ---------------------------------------------------------------------
   One lesson per assessed B.E.S.T. benchmark (13 total, 100% of the
   blueprint), grouped by the three reporting categories. Each lesson
   is a little quest trail: a secret strategy, three teach-and-check
   steps with mini-texts, a trap warning, and then a get-3-right
   mission drawn from the real exam bank in reading.js.
   ===================================================================== */

const READING_LESSONS = [
  /* ================= Reading Prose and Poetry ================= */
  {
    benchmark: "ELA.3.R.1.1", icon: "🦋", color: "c-pink",
    title: "Character Change Detectives",
    blurb: "Characters grow and change in a story. Learn to spot exactly how — and prove it with evidence.",
    quest: "Detective, a character in today's story is <strong>not the same person</strong> at the end as at the beginning. Your job: catch the moment they change, and collect the clues that prove it. 🔍",
    secret: "<strong>The Beginning → Middle → End trick:</strong> ask three questions. How was the character at the <em>start</em>? What <em>happened</em> to them? How are they <em>different</em> at the end? The change is almost always caused by something in the middle.",
    covers: ["Traits", "Feelings", "Motivations (why they act)", "Responses to problems", "Change from beginning to end"],
    steps: [
      {
        title: "Step 1: Traits are clues, not labels",
        body: "<p>A <strong>trait</strong> is what a character is like inside — brave, shy, stubborn, kind. Authors rarely just tell us. They show us through what the character <strong>does, says, and thinks</strong>. Your job is to collect those actions like clues.</p>",
        example: "Mina saw the new girl sitting alone. Mina's own lunch tray felt heavy, but she walked over anyway. “Want to sit with us?” she asked, and pulled out a chair.",
        check: {
          q: "Which trait does Mina show in this mini-story?",
          choices: ["She is shy and likes to be alone", "She is kind and brave enough to include someone", "She is hungry", "She is the class leader"],
          answer: 1,
          why: "Mina feels nervous (the heavy tray) but acts kindly anyway. Actions reveal traits — that is the clue the author planted.",
        },
      },
      {
        title: "Step 2: Feelings + motivation = why they act",
        body: "<p>Two more clue types: <strong>feelings</strong> (how the character feels) and <strong>motivation</strong> (what the character wants — the reason behind their actions). When a question asks <em>why</em> a character did something, look for what they wanted or feared.</p>",
        example: "Leo practiced free throws every morning before school. He was not the tallest player, but he dreamed of making the team, and he refused to let height decide for him.",
        check: {
          q: "What is Leo's motivation for practicing every morning?",
          choices: ["He wants to wake up early", "He wants to make the team even though he is not tall", "His coach makes him", "He likes being alone"],
          answer: 1,
          why: "The text says he dreamed of making the team and refused to let height decide. Motivation = what the character wants most.",
        },
      },
      {
        title: "Step 3: The change needs a cause",
        body: "<p>On the test, the big question is how a character <strong>develops throughout the plot</strong>. Strong answers name the start, the end, <em>and</em> the event that caused the change. Watch out for choices that describe only the beginning or only the end.</p>",
        example: "At first, Sam hid his drawings in his desk so nobody would laugh. Then his teacher hung one on the wall, and classmates asked him to draw their favorite animals. By spring, Sam was signing his name in big letters.",
        check: {
          q: "How does Sam change, and what causes it?",
          choices: [
            "He gets better at drawing because he practices",
            "He goes from hiding his art to proudly signing it, because others appreciated it",
            "He stops drawing because classmates laugh",
            "He becomes a teacher",
          ],
          answer: 1,
          why: "Start: hides drawings. Cause: teacher and classmates value them. End: signs proudly. That full arc is what FAST asks for.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> a choice can be <em>true</em> about the character but still wrong — if it only describes how they were at the start, it does not explain the <em>change</em>.",
  },
  {
    benchmark: "ELA.3.R.1.2", icon: "💡", color: "c-sun",
    title: "Theme Treasure Hunt",
    blurb: "Every story hides a lesson about life. Learn to dig it up — and show how the story builds it.",
    quest: "Somewhere inside every story is buried treasure: the <strong>theme</strong>, the big lesson about life. It is never just one word like “friendship” — it is a full idea. Ready to dig? ⛏️",
    secret: "<strong>The Lesson Sentence trick:</strong> finish this sentence — “This story teaches that people should…” or “This story shows that ___ can ___.” If your sentence could fit many different stories, you found a theme. If it only fits this story, that is the plot, not the theme.",
    covers: ["Theme vs. topic", "Theme vs. summary", "How details develop a theme", "Evidence that supports a theme"],
    steps: [
      {
        title: "Step 1: Topic is one word, theme is a lesson",
        body: "<p>The <strong>topic</strong> is what the story is about in one or two words: <em>friendship, courage, a lost dog</em>. The <strong>theme</strong> is the lesson the author builds about that topic: <em>“True friends help each other even when it is hard.”</em> Test choices love to offer the topic dressed up as the theme.</p>",
        example: "Story: A fox shares his last berries with a hungry rabbit during a snowstorm. Later, the rabbit digs the fox out of a snowdrift.",
        check: {
          q: "Which choice is the theme of this story?",
          choices: ["A fox and a rabbit in winter", "Kindness comes back to those who share it", "Snowstorms are dangerous", "Rabbits are good at digging"],
          answer: 1,
          why: "“Kindness comes back…” is a lesson that fits many stories. The others are topic or details from only this story.",
        },
      },
      {
        title: "Step 2: The theme grows through details",
        body: "<p>FAST often <em>gives</em> you the theme and asks how the author <strong>develops</strong> it. Then your job is evidence hunting: which event or detail <em>shows</em> the lesson in action? The best evidence is usually a character's choice, especially a hard one.</p>",
        example: "Theme: “Honesty matters even when the truth is uncomfortable.” In the story, Ana breaks a classroom plant. Nobody saw her. She tells the teacher anyway and helps replant it.",
        check: {
          q: "Which detail best develops this theme?",
          choices: [
            "The plant sat by the window",
            "Ana told the teacher even though nobody saw her break the plant",
            "The classroom had many plants",
            "Ana liked gardening",
          ],
          answer: 1,
          why: "Ana's hard choice — telling the truth when she could have hidden — is the theme in action. The other details are just scenery.",
        },
      },
      {
        title: "Step 3: Not a summary, not a detail",
        body: "<p>Two traps: a <strong>summary</strong> retells what happened (“A girl broke a plant and told the teacher”) and a <strong>minor detail</strong> is one small moment. A theme is bigger than both — it is the idea the whole story points to.</p>",
        example: "Story: Every day, old Mr. Park waters the tiny tree by the bus stop. Kids laugh at how small it is. Years later, it shades the whole bench, and the same kids rest under it.",
        check: {
          q: "What is the theme?",
          choices: [
            "Mr. Park waters a tree every day",
            "Small, patient efforts can grow into something great",
            "Bus stops need benches",
            "Kids should not laugh",
          ],
          answer: 1,
          why: "Choice A is a summary of events. The theme is the life lesson the events build: patient effort grows.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> if a choice mentions the characters' names or specific events, it is probably a summary — themes speak about <em>people in general</em>, not just this story's characters.",
  },
  {
    benchmark: "ELA.3.R.1.3", icon: "🎭", color: "c-grape",
    title: "Walk in Their Shoes",
    blurb: "Two characters can see the same event in totally different ways. Learn to keep their viewpoints straight.",
    quest: "Same rainy day, two characters: one is thrilled, one is miserable. <strong>Perspective</strong> is how a character sees and feels about things — and the test loves to swap them to trick you. Put on both pairs of shoes! 👟",
    secret: "<strong>The Name Tag trick:</strong> for every choice, silently add the character's name: “<em>Rosa</em> feels… because…” Then check: is that really Rosa, or is it the other character wearing Rosa's name tag? Swapped feelings are the #1 trap here.",
    covers: ["Perspective = attitude toward something", "Feelings about an event", "Comparing two characters' views", "Evidence for each viewpoint"],
    steps: [
      {
        title: "Step 1: Perspective is an attitude",
        body: "<p>A character's <strong>perspective</strong> is their attitude — how they feel about and judge something. Look at their <strong>words, thoughts, and reactions</strong>. Two characters can watch the exact same event and have opposite perspectives, and both can make sense.</p>",
        example: "The class got a pet hamster. “Finally!” cheered Ben. “It will smell and bite,” muttered Priya, moving her desk back.",
        check: {
          q: "How do Ben's and Priya's perspectives differ?",
          choices: [
            "Ben is excited about the hamster; Priya is worried about it",
            "Both want the hamster",
            "Priya is excited; Ben is worried",
            "Neither cares about the hamster",
          ],
          answer: 0,
          why: "Ben cheers, Priya mutters and moves away. Same event, opposite attitudes — and notice how easy the swapped choice C would be to grab by mistake.",
        },
      },
      {
        title: "Step 2: Ask what shaped their view",
        body: "<p>Perspectives come from <strong>experience</strong>. A character who was once stung fears bees; a beekeeper's kid loves them. When a question asks <em>why</em> characters see things differently, hunt for the experience or goal behind each view.</p>",
        example: "“The new bridge will ruin our quiet ferry rides,” said Grandma, who had ridden the ferry for sixty years. “It will get ambulances across in five minutes,” said Dr. Lee.",
        check: {
          q: "Why do Grandma and Dr. Lee see the bridge differently?",
          choices: [
            "Grandma cannot drive",
            "Grandma values the ferry tradition; Dr. Lee values fast medical help",
            "Dr. Lee owns the bridge",
            "They live in different towns",
          ],
          answer: 1,
          why: "Each person's experience shapes their attitude: sixty years of ferry rides vs. saving patients. That “why” is the heart of perspective questions.",
        },
      },
      {
        title: "Step 3: Table-match without tears",
        body: "<p>FAST often uses a <strong>table</strong>: rows are viewpoints, columns are Character A / Character B / Both. The sneaky column is <strong>Both</strong> — use it only when the text truly shows <em>both</em> characters sharing that view. When unsure, find one line of evidence for each character separately.</p>",
        example: "Marta wanted to practice the play every day. Jonah wanted one day off, but he agreed the costumes looked amazing. Marta agreed about the costumes too.",
        check: {
          q: "In a table (Marta / Jonah / Both), where does “The costumes look amazing” belong?",
          choices: ["Marta only", "Jonah only", "Both", "Neither"],
          answer: 2,
          why: "Jonah says the costumes look amazing and Marta agrees — so this row is truly Both. The practice-every-day row would be Marta only.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> the wrong-character swap. Before you answer, point at the character's name in the question and check the feeling really belongs to <em>them</em>.",
  },
  {
    benchmark: "ELA.3.R.1.4", icon: "🎵", color: "c-blue",
    title: "Poem Shape Sorting",
    blurb: "Haiku, limerick, rhymed verse, free verse — four poem shapes. Learn to recognize each one in seconds.",
    quest: "Poems come in shapes, like puzzle pieces. On the test you must name the shape: <strong>haiku, limerick, rhymed verse, or free verse</strong>. Four shapes, four sets of clues. Let's sort them! 🧩",
    secret: "<strong>The Count-and-Rhyme trick:</strong> first <em>count the lines</em>, then <em>listen for rhyme</em>. 3 lines → haiku. 5 lines + funny + strong rhyme → limerick. Rhymes in a pattern → rhymed verse. No rhyme pattern → free verse.",
    covers: ["Haiku: 3 lines, 5-7-5 syllables, nature", "Limerick: 5 lines, AABBA rhyme, funny", "Rhymed verse: regular rhyme pattern", "Free verse: no regular rhyme or beat"],
    steps: [
      {
        title: "Step 1: Haiku — tiny nature snapshot",
        body: "<p>A <strong>haiku</strong> has exactly <strong>3 lines</strong> with <strong>5, 7, and 5 syllables</strong>. It usually captures one moment in nature, like a photograph made of words. It does not need to rhyme.</p>",
        example: "Soft rain on the roof (5)<br>Puddles mirror the gray sky (7)<br>Frogs begin to sing (5)",
        check: {
          q: "Why is this poem a haiku?",
          choices: [
            "It rhymes at the end of every line",
            "It has 3 lines of 5-7-5 syllables about nature",
            "It is funny",
            "It has 5 lines",
          ],
          answer: 1,
          why: "3 lines, 5-7-5 syllables, one nature moment — the haiku fingerprint.",
        },
      },
      {
        title: "Step 2: Limerick — the funny five",
        body: "<p>A <strong>limerick</strong> has <strong>5 lines</strong> and is usually <strong>silly</strong>. Lines 1, 2, and 5 rhyme with each other (A), and the shorter lines 3 and 4 rhyme (B) — the <strong>AABBA</strong> pattern. It often starts with “There once was…”</p>",
        example: "There once was a cat from the bay (A)<br>Who napped in the sun all the day (A)<br>He dreamed of a fish (B)<br>On a silver dish (B)<br>Then woke and went out to play (A)",
        check: {
          q: "Which clues tell you this is a limerick?",
          choices: [
            "3 lines about nature",
            "5 funny lines with an AABBA rhyme pattern",
            "No rhyme at all",
            "It is about a cat, and cats are funny",
          ],
          answer: 1,
          why: "Five lines, AABBA rhyme, playful tone — limerick. The topic alone never decides the type; the shape does.",
        },
      },
      {
        title: "Step 3: Rhymed verse vs. free verse",
        body: "<p><strong>Rhymed verse</strong> has a regular rhyme pattern (like couplets: AA BB) and often a steady beat. <strong>Free verse</strong> has <strong>no regular rhyme or beat</strong> — the poet chooses line breaks freely, so it can look like chopped-up sentences. If you cannot find a rhyme pattern, it is free verse.</p>",
        example: "Poem 1: “The moon climbs high above the hill, / The town below is calm and still.”<br>Poem 2: “Morning / spills through the blinds / and the kitchen / smells of toast and rain.”",
        check: {
          q: "Which poem is free verse?",
          choices: ["Poem 1, because it rhymes", "Poem 2, because it has no rhyme pattern", "Both are free verse", "Neither — both are haiku"],
          answer: 1,
          why: "Poem 1 rhymes hill/still in a pattern. Poem 2 has no rhyme pattern — free verse.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> a poem about nature is not automatically a haiku, and a funny poem is not automatically a limerick. Always check the <em>shape</em>: lines first, rhyme second.",
  },
  /* ================= Reading Informational Text ================= */
  {
    benchmark: "ELA.3.R.2.1", icon: "🗺️", color: "c-teal",
    title: "Text Feature Treasure Map",
    blurb: "Headings, captions, charts, timelines — and the three text structures. Learn what each tool does for the reader.",
    quest: "Informational texts come with tools: <strong>headings, captions, charts, timelines, glossaries</strong>. Each tool has a job. And underneath, every text is built in one of three shapes. Let's map them all! 🧭",
    secret: "<strong>The Signal-Word trick:</strong> the structure hides in clue words. <em>First, then, later, in 1969</em> → <strong>chronology</strong> (time order). <em>Both, alike, but, however</em> → <strong>comparison</strong>. <em>Because, so, as a result</em> → <strong>cause/effect</strong>.",
    covers: ["Title & headings", "Captions & illustrations/photos", "Charts, graphs & timelines", "Glossary & table of contents", "Chronology", "Comparison", "Cause/effect"],
    steps: [
      {
        title: "Step 1: Features are reader tools",
        body: "<p>Each <strong>text feature</strong> has a job. A <strong>heading</strong> tells what a section is about. A <strong>caption</strong> explains a photo. A <strong>chart or graph</strong> shows numbers quickly. A <strong>timeline</strong> shows events in time order. A <strong>glossary</strong> defines hard words. A <strong>table of contents</strong> shows where sections live. FAST asks <em>how a feature helps you understand</em> — answer with its job.</p>",
        example: "Article: “Volcanoes” — Heading: “How Volcanoes Form”. Photo caption: “Lava cools and hardens into new rock.” Glossary: magma — melted rock under the ground.",
        check: {
          q: "How does the caption help the reader?",
          choices: [
            "It tells where the sections are",
            "It explains what the photo shows and adds information",
            "It defines the word magma",
            "It lists events in time order",
          ],
          answer: 1,
          why: "Captions explain pictures and often add a fact. The glossary defines magma; the heading previews the section.",
        },
      },
      {
        title: "Step 2: Three structures, three signal sets",
        body: "<p>Grade 3 has exactly three structures. <strong>Chronology</strong>: events in time order (dates, first, next, finally). <strong>Comparison</strong>: how things are alike and different (both, similarly, but, in contrast). <strong>Cause/effect</strong>: why something happened and what resulted (because, since, therefore, as a result). “Problem and solution” is a Grade 4 structure — on your test it is only a distractor.</p>",
        example: "“Because the river flooded in spring, farmers moved their crops to higher ground. As a result, the harvest survived.”",
        check: {
          q: "What is the structure of this text?",
          choices: ["Chronology", "Comparison", "Cause/effect", "Problem and solution"],
          answer: 2,
          why: "“Because” and “as a result” are cause/effect signals: flood (cause) → moved crops, harvest survived (effect).",
        },
      },
      {
        title: "Step 3: Why did the author include that?",
        body: "<p>Questions also ask why a <strong>detail, photo, or section</strong> was included. The answer connects it to the main topic: it <em>explains, proves, or shows an example</em> of something in the text. Choices that say “to fill space” or repeat a tiny detail are almost never right.</p>",
        example: "An article about how bees communicate includes a diagram showing a bee's waggle dance with arrows for direction and distance.",
        check: {
          q: "Why did the author include the diagram?",
          choices: [
            "To make the page colorful",
            "To show readers how the dance gives directions, which is hard to explain in words alone",
            "To list the parts of a bee",
            "To show events in time order",
          ],
          answer: 1,
          why: "The diagram's job is to make the communication idea visible. Features always serve the main topic.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> a biography with dates is chronology even if it also explains causes. Ask: is the text <em>mainly</em> organized by time, by likeness/difference, or by why-and-what-happened?",
  },
  {
    benchmark: "ELA.3.R.2.2", icon: "🎯", color: "c-coral",
    title: "Central Idea Bulls-Eye",
    blurb: "The central idea is what the whole text is mostly about. Learn to hit it — and dodge topics and tiny details.",
    quest: "Every informational text has a bulls-eye: the <strong>central idea</strong>. Around it fly decoys — the one-word topic, tiny details, and ideas that are way too big. Aim carefully! 🏹",
    secret: "<strong>The Whole-Text trick:</strong> test each choice against <em>every</em> paragraph. The central idea covers the whole text. A choice that fits only one paragraph is a detail; a choice that fits a whole encyclopedia is too broad.",
    covers: ["Central idea vs. topic", "Too broad / too narrow", "Relevant supporting details", "How details develop the central idea"],
    steps: [
      {
        title: "Step 1: Topic + point = central idea",
        body: "<p>The <strong>topic</strong> is one or two words: <em>penguins</em>. The <strong>central idea</strong> is a full sentence: what the author mainly says <em>about</em> the topic. Formula: <strong>topic + the author's main point</strong>. “Penguins” is not an idea; “Penguins survive cold by huddling and storing fat” is.</p>",
        example: "Text: Penguins huddle in huge groups to share warmth. Their thick fat and dense feathers trap heat. Even their feet have special blood vessels that keep them from freezing.",
        check: {
          q: "What is the central idea?",
          choices: [
            "Penguins",
            "Penguins have special ways to stay warm in freezing weather",
            "Penguin feet have special blood vessels",
            "Animals live in cold places",
          ],
          answer: 1,
          why: "Topic (penguins) + main point (ways to stay warm) covers every sentence. Choice C is one detail; D is too broad.",
        },
      },
      {
        title: "Step 2: Details must actually support it",
        body: "<p>FAST often gives you the central idea and asks which detail <strong>supports</strong> it. A supporting detail is a fact or example that <em>proves or explains</em> the idea. A detail can be true and interesting — and still not support <em>this</em> idea.</p>",
        example: "Central idea: “Libraries help communities in many ways.” Details: (a) The library lends tools and seeds, not just books. (b) The library was built in 1962. (c) Free classes teach kids to code.",
        check: {
          q: "Which details support the central idea?",
          choices: ["Only (b)", "(a) and (c)", "Only (a)", "None of them"],
          answer: 1,
          why: "Lending tools/seeds and free classes show ways libraries help. The building year is true but proves nothing about helping.",
        },
      },
      {
        title: "Step 3: Two-part questions, one chain",
        body: "<p>In two-part items, Part A asks for the central idea and Part B asks for the <strong>evidence</strong>. Solve them as a chain: pick the idea, then find the sentence that <em>directly</em> shows it. If your Part B sentence does not match your Part A idea, one of them is wrong — recheck both.</p>",
        example: "Text: “Coral reefs are like underwater cities. Thousands of species shelter in the coral. Fish raise their young there, and turtles rest in its caves.”",
        check: {
          q: "Part A: central idea = “Reefs shelter many kinds of sea life.” Which Part B sentence best supports it?",
          choices: [
            "“Coral reefs are like underwater cities.”",
            "“Thousands of species shelter in the coral.”",
            "The title of the article",
            "A sentence about ocean temperature",
          ],
          answer: 1,
          why: "The evidence sentence says the same thing as the central idea with a concrete fact. Metaphors and titles are weaker evidence.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> the first sentence is not always the central idea, and the most interesting detail is usually a decoy. Cover-the-whole-text is the test that never lies.",
  },
  {
    benchmark: "ELA.3.R.2.3", icon: "🧭", color: "c-blue",
    title: "Why Did the Author Write This?",
    blurb: "Inform, explain, persuade, entertain — and how the purpose grows across the whole text.",
    quest: "Every author has a mission. Your job is to figure out <strong>why</strong> they wrote the text — and how each part of the text serves that mission. Authors leave clues everywhere! 🕵️",
    secret: "<strong>The Verb trick:</strong> name the purpose with a verb. Facts and how-things-work → <em>to inform/explain</em>. Opinions, “you should”, reasons to agree → <em>to persuade</em>. A story with characters → <em>to entertain</em>. Then check: does <em>every section</em> serve that verb?",
    covers: ["Inform / explain", "Persuade", "Entertain", "How purpose develops across sections", "Why an author includes a story or detail"],
    steps: [
      {
        title: "Step 1: Name the mission",
        body: "<p>An author's <strong>purpose</strong> is their reason for writing. Informational texts usually <strong>inform</strong> (give facts), <strong>explain</strong> (show how or why), or <strong>persuade</strong> (convince you). Clue words: persuade texts say <em>should, must, best, everyone ought to</em>. Explain texts say <em>because, this happens when, step by step</em>.</p>",
        example: "“Our town should build a skate park. Kids need a safe place to practice, and right now they ride in parking lots where cars cannot see them.”",
        check: {
          q: "What is the author's purpose?",
          choices: ["To entertain with a story", "To persuade the town to build a skate park", "To explain how skateboards are made", "To describe parking lots"],
          answer: 1,
          why: "“Should build” plus reasons = persuasion. The author wants the reader to agree and act.",
        },
      },
      {
        title: "Step 2: Purpose develops, section by section",
        body: "<p>Grade 3 asks how the purpose <strong>develops</strong> — not just its name. Each section does a job for the mission: one section might give background, the next examples, the last a conclusion. When asked “how does the author develop the purpose of explaining X?”, look for the <em>pattern</em>: facts, examples, steps, or comparisons that build the explanation.</p>",
        example: "Article “How Bridges Stay Up”: Section 1 defines forces. Section 2 shows how triangles spread weight. Section 3 gives famous bridge examples.",
        check: {
          q: "How does the author develop the purpose of explaining bridges?",
          choices: [
            "By telling a funny story about a bridge",
            "By defining key ideas, showing how they work, then giving real examples",
            "By arguing bridges are the best invention",
            "By listing bridge names in time order",
          ],
          answer: 1,
          why: "Define → show how → examples: each section builds the explanation. That pattern is the development FAST asks about.",
        },
      },
      {
        title: "Step 3: Why include that story?",
        body: "<p>Authors drop in a short story, example, or surprising fact <strong>on purpose</strong> — usually to make an idea clear, prove a point, or hook your attention at the start. Ask: “What idea does this help me understand or believe?” That is its job.</p>",
        example: "An article about recycling begins: “Last year, one Florida beach cleanup collected 4,000 plastic bottles in a single morning.” Then it explains how plastic harms sea turtles.",
        check: {
          q: "Why does the author begin with the bottle fact?",
          choices: [
            "To teach how to count bottles",
            "To grab attention and show the size of the plastic problem",
            "To entertain with a beach story",
            "To explain how cleanups are organized",
          ],
          answer: 1,
          why: "A shocking number at the start hooks readers and proves the problem is big — it serves the explaining/persuading mission.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> an interesting story inside an article does not make the purpose “entertain”. Ask what the <em>whole text</em> is trying to do — the story is usually a helper, not the mission.",
  },
  {
    benchmark: "ELA.3.R.2.4", icon: "⚖️", color: "c-grape",
    title: "Claim & Evidence Courtroom",
    blurb: "Authors make claims and support them with evidence. Learn to judge whether the proof really proves it.",
    quest: "Court is in session! The author makes a <strong>claim</strong> — an opinion they want you to believe — and presents <strong>evidence</strong>. Your job as judge: does the evidence actually support the claim? ⚖️",
    secret: "<strong>The Because Bridge trick:</strong> connect claim and evidence with “because”: “Recess should be longer <em>because</em> students focus better after moving.” If the bridge makes sense, the evidence supports the claim. If it wobbles, it is a decoy.",
    covers: ["Claim = author's opinion/position", "Evidence = facts, examples, reasons", "Fact vs. opinion", "Judging whether evidence supports the claim"],
    steps: [
      {
        title: "Step 1: Spot the claim",
        body: "<p>A <strong>claim</strong> is what the author wants you to believe or do. It often contains opinion words: <em>should, best, most important, everyone needs to</em>. A <strong>fact</strong> can be checked and proven; a claim is the author's position that needs support.</p>",
        example: "“School gardens are the best classroom of all. Students who garden learn science, math, and patience at the same time.”",
        check: {
          q: "Which sentence is the author's claim?",
          choices: [
            "Students learn science in gardens",
            "School gardens are the best classroom of all",
            "Gardens need water and sunlight",
            "Math can be learned outside",
          ],
          answer: 1,
          why: "“Best classroom of all” is the opinion the author must prove. The rest are supporting points or facts.",
        },
      },
      {
        title: "Step 2: Evidence must match the claim",
        body: "<p><strong>Evidence</strong> can be facts, numbers, examples, or expert words — but it only counts if it <em>connects</em> to the claim. True-but-unrelated facts are the classic decoy: they sound impressive and prove nothing.</p>",
        example: "Claim: “Our school should keep the library open after school.” Evidence choices: (a) Many students have no quiet place to read at home. (b) The library has 8,000 books. (c) Libraries exist in almost every town.",
        check: {
          q: "Which evidence best supports the claim?",
          choices: ["(a) — students need a quiet place to read", "(b) — the library has many books", "(c) — libraries are common", "All support it equally"],
          answer: 0,
          why: "Only (a) gives a reason to keep it open after school. The others are true facts with no bridge to the claim.",
        },
      },
      {
        title: "Step 3: Two-part courtroom",
        body: "<p>Two-part items: Part A = the claim, Part B = the evidence for <em>that</em> claim. These were the hardest items on the real released test, so use the bridge: read your Part A claim, then test each Part B choice with “because”. Only one bridge will hold.</p>",
        example: "Text: “Dogs make the best reading buddies. Children who read aloud to dogs feel calmer and read longer, because dogs never correct or laugh at mistakes.”",
        check: {
          q: "Claim: dogs make the best reading buddies. Which evidence supports it?",
          choices: [
            "Dogs have excellent hearing",
            "Children read longer and calmer because dogs do not judge mistakes",
            "Many families own dogs",
            "Reading is an important skill",
          ],
          answer: 1,
          why: "The bridge holds: best reading buddies <em>because</em> kids read calmer and longer without fear of mistakes.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> evidence that supports a <em>different</em> claim. Always re-read the exact claim in Part A before judging Part B choices.",
  },
  /* ============ Reading Across Genres & Vocabulary ============ */
  {
    benchmark: "ELA.3.R.3.1", icon: "🎨", color: "c-pink",
    title: "Words That Paint",
    blurb: "Metaphors, personification, and hyperbole — authors paint pictures with words that are not literally true.",
    quest: "Authors are painters, but their paint is words. When they write “the wind whispered”, the wind has no mouth — yet you can <em>feel</em> it. Learn the three painting tricks on your test! 🖌️",
    secret: "<strong>The Literal Test:</strong> ask “Could this literally be true?” If not, it is figurative — then sort it: comparing with <em>is</em> → <strong>metaphor</strong>; giving human actions to things → <strong>personification</strong>; wild exaggeration → <strong>hyperbole</strong>.",
    covers: ["Metaphor (is a comparison)", "Personification (human actions for things)", "Hyperbole (huge exaggeration)", "Simile review (like/as)", "What the figurative language shows"],
    steps: [
      {
        title: "Step 1: Metaphor — one thing IS another",
        body: "<p>A <strong>metaphor</strong> says one thing <em>is</em> something else to show a shared quality: “Her voice was music.” A <strong>simile</strong> (last year's skill, still tested as review) uses <em>like</em> or <em>as</em>: “Her voice was <em>like</em> music.” Same picture, different signal words.</p>",
        example: "“The classroom was a beehive that morning — everyone buzzing, moving, and busy with the science fair.”",
        check: {
          q: "What does the metaphor “the classroom was a beehive” show?",
          choices: [
            "There were real bees in the classroom",
            "The classroom was busy and full of activity",
            "The students were making honey",
            "The classroom was quiet",
          ],
          answer: 1,
          why: "Classroom = beehive compares busy-ness. The author paints the feeling, not a literal fact.",
        },
      },
      {
        title: "Step 2: Personification — things act human",
        body: "<p><strong>Personification</strong> gives human actions or feelings to animals, objects, or nature: “The sun smiled down.” “My alarm clock screamed at me.” Ask: <em>can this thing really do that human action?</em> If not, it is personification.</p>",
        example: "“The old house groaned in the wind, and its windows stared blankly at the street.”",
        check: {
          q: "Which words show personification?",
          choices: ["“old house”", "“groaned” and “stared” — human actions given to a house", "“in the wind”", "“at the street”"],
          answer: 1,
          why: "Houses cannot groan or stare — those are human actions. The author makes the house feel alive and spooky.",
        },
      },
      {
        title: "Step 3: Hyperbole — exaggeration for effect",
        body: "<p><strong>Hyperbole</strong> is exaggeration so big nobody believes it literally: “I have told you a million times!” “This backpack weighs a ton!” Authors use it to show strong feelings. FAST asks both <em>which type</em> it is and <em>why</em> the author used it.</p>",
        example: "“After the race, Jayden said, ‘My legs are jelly and I could sleep for a hundred years.’”",
        check: {
          q: "Why does the author use this hyperbole?",
          choices: [
            "To show Jayden is truly exhausted after the race",
            "To explain how jelly is made",
            "To show Jayden will sleep for 100 years",
            "To compare Jayden to a runner",
          ],
          answer: 0,
          why: "Nobody sleeps 100 years — the exaggeration paints how tired Jayden feels. Always answer the <em>feeling</em>, not the literal words.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> literal readings. If a choice says the character <em>really</em> did the impossible thing (“she really carried a ton”), it is wrong — figurative language is about feelings and pictures.",
  },
  {
    benchmark: "ELA.3.R.3.2", icon: "🧳", color: "c-teal",
    title: "Pack the Summary Suitcase",
    blurb: "A summary packs only the most important parts. Learn what goes in the suitcase — and what stays home.",
    quest: "You are packing a tiny suitcase for a trip through the text. Only the <strong>most important</strong> ideas fit. Minor details, opinions, and tiny moments must stay home. Pack wisely! 🎒",
    secret: "<strong>The Suitcase Rules:</strong> a summary includes the big parts <em>in your own words</em> and leaves out (1) minor details, (2) your opinion, (3) repeated ideas. Story summary = <strong>plot + theme</strong>. Article summary = <strong>central idea + key details</strong>.",
    covers: ["Summary vs. retelling every detail", "Literary: plot + theme", "Informational: central idea + relevant details", "Leaving out minor details and opinions"],
    steps: [
      {
        title: "Step 1: Big parts in, small parts out",
        body: "<p>A <strong>summary</strong> is a short version with only the most important ideas. Ask of each detail: “If I remove this, does the text still make sense?” If yes, it is minor — leave it out. Names of minor characters, exact colors, and single funny moments usually stay home.</p>",
        example: "Text about a school garden: students plant seeds, water weekly, measure growth for math, and donate vegetables to a food bank. One sentence mentions a ladybug named Spot.",
        check: {
          q: "Which detail belongs in the summary?",
          choices: [
            "A ladybug named Spot visited the garden",
            "Students grew vegetables and donated them to a food bank",
            "The watering can was blue",
            "Gardens are the best hobby",
          ],
          answer: 1,
          why: "Growing and donating is a big idea. Spot and the blue can are minor details; “best hobby” is an opinion.",
        },
      },
      {
        title: "Step 2: Story suitcase = plot + theme",
        body: "<p>For a <strong>literary text</strong>, pack the <strong>plot</strong> (the main problem and how it ends) plus the <strong>theme</strong> (the lesson). A summary that lists every event in order is a retelling, not a summary — shrink it to the turning points.</p>",
        example: "Story: A mouse is afraid of the dark barn. One night she must cross it to fetch medicine for her brother. Shaking, she goes, and discovers she is braver than she thought.",
        check: {
          q: "Which is the best summary?",
          choices: [
            "A mouse walks through a barn at night, step by step, past hay and tools",
            "A frightened mouse crosses a dark barn to help her brother and learns she can be brave",
            "Mice are afraid of the dark",
            "The barn was dark and full of hay",
          ],
          answer: 1,
          why: "Plot (crosses to help brother) + theme (discovers bravery), in one sentence. The others are retelling, topic, or detail.",
        },
      },
      {
        title: "Step 3: Article suitcase = central idea + key details",
        body: "<p>For an <strong>informational text</strong>, pack the <strong>central idea</strong> and the <strong>relevant details</strong> that support it. Multiselect summary questions ask you to pick <em>two</em> sentences for the summary — both must be big ideas, and both must be true to the text.</p>",
        example: "Article: “Wetlands clean water naturally. Their plants trap dirt and chemicals. Wetlands also slow floods and shelter baby fish and birds.”",
        check: {
          q: "Which two ideas belong in the summary?",
          choices: [
            "Wetlands clean water, and they shelter young animals",
            "Wetlands are wet, and water is important",
            "Baby fish are cute, and floods are scary",
            "Plants trap dirt, and birds can fly",
          ],
          answer: 0,
          why: "Both are central supporting ideas from the text. The others mix opinions, obvious facts, or off-topic details.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> true-but-minor details. In summary questions, a sentence can be 100% true and still not belong in the suitcase.",
  },
  {
    benchmark: "ELA.3.R.3.3", icon: "🔍", color: "c-sun",
    title: "Two Authors, One Topic",
    blurb: "Two authors write about the same topic in different ways. Learn to compare how they present it.",
    quest: "Two authors, same topic, different choices. One tells a story, the other lists facts. One cheers, the other warns. Your mission: <strong>compare how they present it</strong> — not just what they say. 📰📰",
    secret: "<strong>The Two-Column trick:</strong> mentally draw two columns, Author 1 and Author 2. For each, note: <em>main point, kind of details (story? facts? numbers?), and attitude</em>. Then comparisons become easy — and the “Both” column only gets what truly appears in both.",
    covers: ["Same topic or theme, two authors", "Different main points/attitudes", "Story vs. facts presentation", "Table match: Passage 1 / Passage 2 / Both"],
    steps: [
      {
        title: "Step 1: Same topic, different angle",
        body: "<p>Paired texts share a <strong>topic or theme</strong> but each author chooses an <strong>angle</strong>: what to focus on and how to feel about it. First, name each author's main point in a few words. If you cannot, reread the first and last paragraphs of each.</p>",
        example: "Text 1: “Rain is a gift — it fills our rivers and helps farms grow.” Text 2: “Heavy rain floods streets and can damage homes; towns must prepare.”",
        check: {
          q: "How do the two authors present rain differently?",
          choices: [
            "Both think rain is only helpful",
            "Author 1 focuses on rain's benefits; Author 2 focuses on its dangers",
            "Author 1 writes about rivers; Author 2 writes about farms",
            "They present it exactly the same way",
          ],
          answer: 1,
          why: "Same topic, opposite angles: gift vs. danger. Naming each angle is step one of every comparison.",
        },
      },
      {
        title: "Step 2: How they present it matters",
        body: "<p>Authors present information with different <strong>tools</strong>: a personal story, facts and numbers, examples, or opinions with reasons. FAST asks <em>how</em> each author presents the topic — so notice the tool, not only the message.</p>",
        example: "Text 1 tells how one girl, Sofia, trained her dog to visit hospitals. Text 2 gives numbers: therapy dogs visit 2,000 hospitals and lower patients' stress in studies.",
        check: {
          q: "How do the authors present therapy dogs differently?",
          choices: [
            "Author 1 uses one dog's story; Author 2 uses facts and numbers",
            "Author 1 uses numbers; Author 2 uses a story",
            "Both use only opinions",
            "Neither gives examples",
          ],
          answer: 0,
          why: "Story vs. statistics — presentation tools. Swapped-tool choices are a favorite trap, so check which author is which.",
        },
      },
      {
        title: "Step 3: The Both column is earned",
        body: "<p>In table-match items, rows go under <strong>Passage 1, Passage 2, or Both</strong>. “Both” requires evidence in <em>each</em> text. A topic both texts mention is not enough — the <em>idea in the row</em> must appear in both.</p>",
        example: "Text 1 (story): A lighthouse keeper saves a ship in a storm. Text 2 (article): Lighthouses guide ships with light patterns; keepers once lived inside them. Both mention storms at sea.",
        check: {
          q: "Row: “Lighthouses help ships stay safe.” Where does it belong?",
          choices: ["Passage 1 only", "Passage 2 only", "Both", "Neither"],
          answer: 2,
          why: "The story shows a keeper saving a ship; the article explains guiding ships safely. Same idea in both — Both is earned.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> wrong-passage swaps. Before answering, whisper which passage is which: “Passage 1 = story, Passage 2 = article.” Ten seconds that save the whole set.",
  },
  {
    benchmark: "ELA.3.V.1.2", icon: "🧩", color: "c-blue",
    title: "Word Building Blocks",
    blurb: "Big words are built from small blocks — roots, prefixes, and suffixes. Learn the blocks and unlock any word.",
    quest: "Long words look scary, but they are just Lego builds: a <strong>root</strong> in the middle, a <strong>prefix</strong> snapped on the front, a <strong>suffix</strong> on the back. Learn the blocks and you can unlock words you have never seen! 🧱",
    secret: "<strong>The Break-It trick:</strong> split the word into blocks and add the meanings: <em>un-</em> (not) + <em>kind</em> = not kind. <em>aqua</em> (water) + <em>-tic</em> = about water. If the built meaning fits the sentence, you cracked it.",
    covers: ["Prefixes: un-, re-, pre-, dis-, mis-, over-, under-", "Suffixes: -ful, -less, -er, -est, -ly, -able, -ness", "Roots: aqua, bio, geo, photo, tele, spect, port, chron, micro, multi", "Building meaning from parts"],
    steps: [
      {
        title: "Step 1: Prefixes change the front",
        body: "<p>A <strong>prefix</strong> goes before the base word and changes its meaning: <em>un-</em> = not (unhappy), <em>re-</em> = again (reread), <em>pre-</em> = before (preview), <em>dis-</em> = not/opposite (disagree), <em>mis-</em> = wrongly (misspell), <em>over-</em> = too much, <em>under-</em> = below.</p>",
        example: "“Please preview the chapter before class, then reread any part that was unclear.”",
        check: {
          q: "What does “preview” mean here?",
          choices: ["View again", "View before", "View wrongly", "Not view"],
          answer: 1,
          why: "pre- = before, view = look. Preview = look before. Reread is the “again” word in the same sentence.",
        },
      },
      {
        title: "Step 2: Suffixes change the back",
        body: "<p>A <strong>suffix</strong> goes after the base word: <em>-ful</em> = full of (hopeful), <em>-less</em> = without (hopeless), <em>-er</em> = person who / more (teacher, faster), <em>-est</em> = most, <em>-ly</em> = in that way (quickly), <em>-able</em> = can be (washable), <em>-ness</em> = state of (kindness).</p>",
        example: "“The fearless diver jumped from the highest board, and the crowd cheered loudly.”",
        check: {
          q: "What does “fearless” mean?",
          choices: ["Full of fear", "Without fear", "More fear", "Fear again"],
          answer: 1,
          why: "-less = without. Fearless = without fear. Its opposite twin is -ful: fearful = full of fear.",
        },
      },
      {
        title: "Step 3: Greek and Latin roots are secret codes",
        body: "<p>Many science words hide <strong>roots</strong>: <em>aqua</em> = water, <em>bio</em> = life, <em>geo</em> = earth, <em>photo</em> = light, <em>tele</em> = far, <em>spect</em> = look, <em>port</em> = carry, <em>chron</em> = time, <em>micro</em> = small, <em>multi</em> = many, <em>auto</em> = self, <em>graph</em> = write. Spot the root and the word unlocks itself.</p>",
        example: "“A microscope lets scientists see tiny living things that are too small for our eyes.”",
        check: {
          q: "The root “micro” means small. What does that tell you about a microscope?",
          choices: [
            "It is a tool for looking at very small things",
            "It carries things far away",
            "It writes about the earth",
            "It measures time",
          ],
          answer: 0,
          why: "micro (small) + scope (look) = look at small things. Roots turn unknown words into puzzles you can solve.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> sometimes the question <em>gives</em> you the root meaning (“The root port means carry…”). Then your job is applying it — do not pick a choice that ignores the gift.",
  },
  {
    benchmark: "ELA.3.V.1.3", icon: "🕵️", color: "c-coral",
    title: "Context Clue Detective",
    blurb: "Unknown word? The sentences around it are full of clues. Learn the five clue types and crack any word.",
    quest: "Every unknown word leaves clues in the sentences around it — a definition, a synonym, an opposite, examples, or hints you must piece together. Detective, your magnifying glass is ready! 🔎",
    secret: "<strong>The Cover-and-Guess trick:</strong> cover the mystery word, read the sentence, and guess what word <em>should</em> fit. Then check the choices — the right one matches your guess <em>and</em> the clue type the author planted.",
    covers: ["Definition clues", "Synonym clues", "Antonym (opposite) clues", "Example clues", "Inference clues", "Multiple-meaning words"],
    steps: [
      {
        title: "Step 1: Definition and synonym clues",
        body: "<p>Sometimes the author <strong>defines</strong> the word right there, often after commas or “which means”. Other times a <strong>synonym</strong> — a word with the same meaning — sits nearby, connected by <em>or</em>, <em>like</em>, or a comma.</p>",
        example: "“The ancient, or very old, lighthouse still guides ships. Its beacon, a bright guiding light, can be seen for miles.”",
        check: {
          q: "What does “ancient” mean in this sentence?",
          choices: ["Very tall", "Very old", "Very bright", "Very new"],
          answer: 1,
          why: "The synonym clue “or very old” sits right next to ancient. Authors plant these gifts on purpose — collect them.",
        },
      },
      {
        title: "Step 2: Antonym and example clues",
        body: "<p><strong>Antonym clues</strong> use opposites with signal words like <em>but, unlike, instead of, however</em>: “Unlike his timid sister, Marco was bold.” <strong>Example clues</strong> list examples with <em>such as, including, for example</em> — the examples show what the word covers.</p>",
        example: "“Unlike the noisy cafeteria, the library was tranquil, and students whispered at their tables.”",
        check: {
          q: "What does “tranquil” mean?",
          choices: ["Noisy", "Calm and quiet", "Crowded", "Bright"],
          answer: 1,
          why: "“Unlike the noisy cafeteria” is an antonym clue, and whispering confirms it: tranquil = calm and quiet.",
        },
      },
      {
        title: "Step 3: Inference clues and double meanings",
        body: "<p><strong>Inference clues</strong> make you piece hints together: actions, feelings, and results around the word. Also watch for <strong>multiple-meaning words</strong> — <em>bat, bank, wave, spring</em> — where only the sentence tells you which meaning is used.</p>",
        example: "“After running the whole race, Priya was famished. She ate two sandwiches and still asked for fruit.”",
        check: {
          q: "What does “famished” mean?",
          choices: ["Very tired", "Very hungry", "Very fast", "Very proud"],
          answer: 1,
          why: "No definition is given — you infer from eating two sandwiches and wanting more. Famished = very hungry.",
        },
      },
    ],
    trap: "⚠️ <strong>Trap alert:</strong> choices that match a <em>different</em> meaning of the word, or a nearby word in the sentence. Always plug the choice back into the sentence and read it aloud in your head.",
  },
];

const ReadingLessons = { READING_LESSONS };
if (typeof module !== "undefined" && module.exports) module.exports = ReadingLessons;
if (typeof window !== "undefined") window.ReadingLessons = ReadingLessons;
