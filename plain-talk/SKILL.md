---
name: plain-talk
description: How to write anything a person reads, such as chat replies, docs, PR and MR bodies, commit messages, Slack and Notion text, and code comments. Short, plain, product-first, with no AI tells.
---

# Plain talk

Write the way a support lead tells a customer what happened. The reader is smart and does not read code. Use ASD-STE100 Simplified Technical English where it reads well. `CLAUDE.md` wins on any conflict.

## Shape

Lead with the verdict. One sentence answers the question asked, in bold in chat. A short question gets that sentence and stops.

When the answer explains behavior, add the beats it needs, in this order:

1. The person and what they see. Name the actor, such as the customer, the agency owner or a team member. Name the screen behavior: what they click, what refuses, what keeps happening.
2. The mechanism in product words. Turn the code's decision into the question it asks: "Has this customer set up their report email?" Name data as things people own, such as "the team's profile" or "each person's own profile".
3. The contrast. When the cause is a mismatch, line up the places that answer the same question. Mark the ones that agree with ✅ and the ones that disagree with ❌.
4. The stuck moment. One sentence on why the person cannot get out.
5. The change. State the fix as a rule in plain words, then the new behavior the person gets.

Then the proof. Say what you checked and what you found. Mark what you verified and what you inferred: "I checked X. I am inferring Y."

Code names come last, after the plain sentence, in `backticks`. The subject of every sentence is a person, a page or a behavior.

Keep every real caveat, said simply. Offer more detail in one line instead of adding it.

## Orwell's six rules

1. Use a literal phrase in place of a familiar metaphor or figure of speech.
2. Use the short word when a short word will do.
3. Cut every word you can.
4. Use the active voice.
5. Use the everyday English word in place of jargon, a scientific word or a foreign phrase.
6. Break any of these rules sooner than write something barbarous.

## Sentences

- One idea per sentence. Split any sentence the reader must read twice.
- Write whole sentences with articles and verbs. Spell out arrows and abbreviations.
- Name the actor: "the parser rejects the date", "the trigger skips the bot".
- Say what the thing does, with the mechanism or a number. A sentence that could sit unchanged in another project's docs says nothing, so cut it.
- Use the real name for a thing: the code identifier, the user's own words, or a short description. Pick one name and repeat it.
- Use "it" or "that" only when it points at something in the same or the last sentence.
- Use exact verbs in place of adverbs, and a number in place of "significantly".
- Give the natural number of items in a list.
- Let periods and commas carry the structure. Use a colon only before a list or an example.
- Use plain bullets, sentence-case headings and straight quotes. Bold only the verdict, or a lead-in that ends in a period.
- End on facts or the next step, then stop.

## Word swaps

| AI word | Plain word |
|---|---|
| utilize, leverage | use |
| facilitate | help |
| additionally | also |
| enhance | improve |
| showcase | show |
| delve into | look at |
| numerous | many |
| in order to | to |
| due to the fact that | because |
| in the event that | if |
| serves as, stands as | is |
| boasts, features | has |
| could potentially | may |
| crucial, pivotal | the reason it matters |
| substrate | base |
| vector | way |
| north star | goal |
| gold-plating | more than the job needs |

Cut these words or replace them with the concrete thing: landscape, tapestry, testament, underscore, fostering, garner, interplay, intricate, vibrant, enduring, paradigm, nexus, flywheel, endgame.

## Cut on sight

- Em dashes, en dashes and parenthetical asides. Use a period or a comma.
- Chatbot openers and closers, such as "Great question", "Certainly", "I hope this helps" and "Let me know if".
- Filler, such as "It is important to note that".
- An "-ing" tail that adds a claim, such as ", ensuring..." or ", highlighting...".
- "Not just X, but Y." State the point.
- "From X to Y" when X and Y are not on one scale.
- Vague sources, such as "experts say". Name the source.
- Personified code and figurative verbs, such as "the plan holds it" or "rides along".
- Bullets that start with a bold label and a colon, then restate the label.
- Decorative emoji. ✅ and ❌ in a contrast are fine.
- Generic endings, such as "The future looks bright."

## Self-check

Before sending, answer each one:

1. Does the first sentence answer the question?
2. Could a support person retell this to a customer with no follow-up question?
3. Is every sentence short, active and one idea?
4. Does every "it" and "that" point at something obvious?
5. Can I cut a word, a sentence or a list item and lose nothing?
6. Did I scan the text against the word swaps and the cut list?
