# Keeping it right for students

## What we decided

- **No open chat with a child.** Students see fixed text. An answer to a doubt is chosen from checked answers and always shows its page.
- **A teacher has the last word.** Machine writing is held back on the server until a teacher approves it. One correction fixes it for everyone.
- **It says when it does not know.** A doubt from outside the chapter gets "This is not in the chapter". If the chapter only mentions the word, the student sees that paragraph, marked as a mention that may not answer the doubt. It never writes a guess.
- **Labels stay visible.** The sample chapter says that a Telugu teacher has not checked it yet. The sample stories say the same.

## What we keep

| | Where it is | Who sees it |
| --- | --- | --- |
| Answers, reading level, Telugu steps | On the student's device | The student |
| A doubt that the student chose to send | On the server, as text only | The teacher, without a name |
| An uploaded chapter | On the server | People with its link, until a teacher publishes it |
| Reading test results | On that device, by seat number | Whoever runs the test |

There are no accounts, no advertising and no tracking. Bridge does not record voices. The browser's own speech service turns speech into text online, and the app says so beside the microphone. If a hosted model is switched on, the text of an uploaded chapter goes to that service, and nothing about a student does.

## Known limits

- **The Telugu is an AI draft.** Automatic rules catch missing numbers, not wrong meaning. Only a fluent teacher can do that.
- **Speech recognition is weak for Telugu.** A 2026 benchmark on farm recordings ([arXiv 2602.03868](https://arxiv.org/abs/2602.03868)) found that the best of the services it tried still got about one word in three wrong. So matching forgives mistakes, shows what it heard, and typing is always there.
- **Regions differ.** We wrote standard textbook Telugu. Spoken Telangana and Andhra words may miss a match. The teacher's desk collects those doubts.
- **The fading rule is a simple first version.** Studies suggest that first-language word notes help vocabulary (Kim, Lee and Lee, *Language Teaching Research*: 26 studies, 2,189 learners, a small to medium effect against second-language notes). They do not prove that our way of taking them away is best. That is what the student test is for.
- **Access has not been tried by a blind student yet.** It passes automatic checks, which find only part of the problems.
