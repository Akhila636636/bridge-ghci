# How Bridge works

## One idea holds it together

A student never talks to a language model. A model may write a **learning pack** before class, a teacher checks it, and the app plays that pack back. This one decision gives us safety (nothing unexpected on a child's screen), speed (nothing to wait for), low cost (one draft serves every student) and offline use.

```
UPLOAD                      DRAFT                       REVIEW                    READ
extract.py ─▶ basic.py ─▶ write.py + model.py ─▶ quality.py ─▶ review.py ─▶ web/ on the phone
split pages   words we     sentence by sentence   look here      a teacher       fading rule,
no AI         know, no AI  AI, optional           first, no AI   approves        doubts: no AI
```

## The learning pack

One JSON file for each chapter (`server/app/schemas.py`, `web/src/lib/pack.ts`). Every paragraph keeps the book's own words and page. Each sentence is stored as `{standard, simple, te}`, so both languages can light up together while one is read aloud. Science words are marked as `[[echo]]` and stay in English inside the Telugu.

## Splitting a chapter (`extract.py`, `basic.py`)

Headings are found by size and weight, columns by the empty strip between them, running headers by repetition. Shapes that touch are joined into one figure and cut out as a picture, with the words printed inside kept as text for screen readers. Scanned pages and photos go through Tesseract. Without any model the student then has the chapter in sections, Telugu for known science words, word questions in both languages, and answers to "what is …?".

## Writing with a model (`model.py`, `write.py`)

One client speaks the OpenAI chat format, so Ollama, Gemini, Groq, Sarvam or another service only differ by address and model name. It asks for JSON in a fixed shape, falls back when a service cannot do that, repairs one bad reply, waits when it is busy, and gives up with a plain reason. Each paragraph is a separate step that is saved at once. One failure costs one paragraph, and pressing the button again fills only the gaps.

## Checking the writing (`quality.py`)

Fast rules that need no AI point the teacher to likely trouble: a number that is missing or new, Telugu that is mostly English, letters from another script, a "simple" sentence that is still long, an answer whose length gives it away.

## Reviewing (`review.py`)

Text that nobody has approved is removed **on the server** before a chapter is sent to a student. A teacher's correction counts as approved, reaches every reader at the next opening, and removes the old voice clip. `content/tools/save_review.py` moves corrections of the sample chapter into the repository.

The sample chapter is the one exception. It is published without a teacher's check, so that there is something to show, and says so at the top.

## The fading rule (`web/src/engine/fading.ts`)

Telugu has four steps: beside every sentence, the key idea, the hard words, only when asked. Each question comes in English first. If the answer is wrong, the same question comes back in Telugu:

| English | Telugu | It means |
| --- | --- | --- |
| right | | the student read it in English |
| wrong | right | the student knows the science, and the English was hard |
| wrong | wrong | the idea needs another look |

Three of four right in English takes one step away, unless the student opened the Telugu for most paragraphs. Half or more wrong in both languages puts one step back. Anything else changes nothing. The student can always choose for themselves. The rule is small on purpose, so a teacher can explain it.

## Doubts (`web/src/engine/match.ts`)

Speech becomes text in the browser. The text may be Telugu, Telugu in English letters, English or a mix, so words are first mapped to shared ideas (`ప్రతిధ్వని`, `echo` and `pratidhwani` become one). Rare ideas weigh more, and letter groups forgive small spelling and hearing mistakes. A clear match shows the prepared answer with its page. A close call asks "did you mean". Otherwise the student sees the passage that mentions it, or "This is not in the chapter" and can send the doubt to the teacher without a name.

This runs on the phone. It cannot invent an answer, because it only chooses among checked ones.

## Working offline (`web/src/sw.js`)

After one visit the app, the sample chapter and its voice clips are kept on the device. Uploaded chapters are kept once opened. The teacher's desk is never kept.

## Growing

- **More students:** packs are small files that can be cached near the student. Serving them costs the same with or without AI.
- **More chapters:** the draft is written once for each chapter, not once for each student.
- **More schools:** the store is one SQLite file behind one class (`store.py`). A shared service would move it to PostgreSQL, move jobs to a queue, and give teachers accounts in place of a PIN. None of that is built.
- **More languages:** the reader, the review and the fading rule do not depend on Telugu. A new language needs a word list, spoken forms for the matching, and teachers.
