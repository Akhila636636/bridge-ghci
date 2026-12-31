# Bridge

**A Class 9 student who studied science in a regional language opens an English textbook. Bridge puts that language beside the English, then takes it away step by step as the student needs it less.**

The examples below use Telugu, the language of the prepared chapter.

Built by The Marauders for the GHCI 27 Hackathon, problem statement 2, Accessible Learning.

![Four screens of one chapter. The Telugu column narrows from half the page to a thin strip.](docs/images/fade.webp)

## Start it

You need [Python](https://www.python.org) 3.11 or newer and [Node.js](https://nodejs.org) 20.19 or newer.

```bash
python start.py
```

On a Mac, type `python3`. The first start takes a minute or two, then your browser opens Bridge. There is no account and no key to set up. With Docker, `docker compose up` does the same.

On Windows, keep the folder somewhere with a short path, such as `C:\bridge`. Deep folders can stop Python packages from loading, and `start.py` says so if that happens.

## Five minutes with Bridge

1. **Read.** Open the Sound chapter. Telugu stands beside every paragraph. Tap an underlined word such as *compression* for its Telugu name and meaning.
2. **Answer.** Press *Start the check* under the first section. Get a question wrong on purpose and it comes back in Telugu. That tells Bridge whether the science was hard or only the English.
3. **Watch the Telugu step back.** Get three of four right in English and the next section shows less Telugu.
4. **Ask.** Press *Ask a doubt* in Chrome and say `echo ante enti?` Then ask about cricket, and see it refuse.
5. **Add a chapter.** Go to *Add a chapter*, pick the student's language (22 to choose from), and choose any English science PDF, or a photo of a page. Then open the *Teacher's desk* to add that language, check it and publish it.
6. **Other readers.** *See one page in three modes* shows the same lines for a child learning to read, a Class 9 student, and a student who cannot see the page.

## What works, and what is a design

| Part | State |
| --- | --- |
| Bridge: side by side reading, word cards, reading levels, checks, fading Telugu, doubts, word revision | Works |
| The sample chapter in other languages | Hindi, Tamil, Bengali and Marathi, including the worked examples. Not checked by a teacher of those languages |
| Uploading a chapter for any of 22 languages | Works without AI: English text, word questions and word meanings. The translation comes from an AI model (not yet tried with a live one), Chrome's translator where it has the language, or the teacher typing it |
| Early-reader stories and the Foundation mode | Telugu only |
| Worked examples with the working in English and Telugu (teacher-approved for an uploaded chapter) | Works. The sample chapter has three, written by us, not checked by a Telugu teacher |
| Access: by ear, heading, figure, question and table cell; voice quiz; bookmarks; EPUB, DAISY, MP3 and Braille files | Works. Not tried with TalkBack, NVDA or a braille reader |
| Foundation: child profiles, placement, read-along, stories, offline pack, weekly voice message, class placement | Works. The 8 sample stories are not checked by a Telugu teacher yet. Not tried with children; speech recognition on their voices is unmeasured |
| Before-and-after tests for all three, and a session log | Works. No test has been run yet |
| Sarvam Vision for photos and scans (when `SARVAM_API_KEY` is set) | Written against the published API; not tried with a real key |
| One uploaded chapter in all three modes (`/chapter/<id>`), with teacher-checked stories | Works. Without an AI model the stories are simple practice sheets |
| Your own mode: reading level, letter size and spacing, saved on this device and applied to the reader | Works. With the server, a mode can be shared with a class by a short code |

## Does it need AI to run?

No. AI writes **before** class, a teacher checks, and students only ever see fixed text. That is why the app still works when a model or the internet is down.

| | Prepared chapter | Your upload, no model | Your upload, with a model |
| --- | --- | --- | --- |
| Sections, figures and tables from the PDF | yes | yes | yes |
| Science words with meanings in the second language | yes | Telugu only, for words in our list | yes, plus new words |
| Full sentences in the second language | yes | yes, in Chrome on a computer, or typed by a teacher | yes |
| Simpler English | yes | no | yes |
| Questions | about ideas | about words | about ideas |
| Doubts | 36 prepared answers | "What is …?" for known words, and the right passage with its page | prepared answers |

To let a model write the first draft of a chapter, choose one:

- **On your own computer:** install [Ollama](https://ollama.com), run `ollama pull gemma4:e4b`, then start Bridge. It is found by itself.
- **Hosted:** copy `.env.example` to `.env` and add a Gemini, Groq or Sarvam key. Keys are read from there and never reach the browser.

## How it is built

```
   a PDF or a photo                                            student's phone
          │                                                          ▲
          ▼                                                          │ fixed text
   ┌─────────────┐    ┌──────────────┐    ┌───────────────┐    ┌─────┴──────┐
   │   split     │ ─▶ │ first draft  │ ─▶ │ teacher reads │ ─▶ │  learning  │
   │ no AI       │    │ AI, optional │    │ and corrects  │    │    pack    │
   └─────────────┘    └──────────────┘    └───────────────┘    └────────────┘
```

```
content/   the sample chapter, the word list, the reading test, and the tools that build them
server/    FastAPI: splits files, asks the model, checks its writing, keeps the teacher's corrections
web/       React: one folder for each feature. engine/ holds the fading rule and the doubt matching
docs/      architecture, responsible AI, and the student test kit
```

Read [how it works](docs/architecture.md) and [how we keep it safe for students](docs/responsible-ai.md).

## The chapter, and NCERT

The sample is an open-licensed chapter on sound from Siyavula. NCERT's website terms say its contents may not be reproduced without permission, so no NCERT text is in this repository. The sections line up with the 2026-27 NCERT Class 9 chapter:

| Our section | NCERT Class 9, Exploration, Chapter 10, Sound Waves |
| --- | --- |
| What is sound? | How sound is produced, longitudinal waves |
| How fast is sound? | The need for a medium, speed of sound |
| Echoes and sonar | Reflection, echo |
| Pitch and loudness | Characteristics of a sound wave |
| Sounds we cannot hear | Ultrasound, infrasound and their uses |

Not covered: reverberation, and the calculation that links speed, wavelength and time period.

You can add your own copy of an NCERT chapter for private use. Uploads stay in `data/` on your computer and are never committed.

## What we tested

```bash
make test    # server and app
make e2e     # the whole app in Chromium, at phone and computer size
make eval    # how well doubts find their answers
```

- **Whole app:** 35 journeys, each at two screen sizes: reading, checks, fading, voice (with a simulated microphone), uploads, bad files, the teacher's review, no connection, a slow connection, a failing server, and the reading test. Every page also goes through the axe accessibility checks (WCAG 2.2 AA rules), and the main ones again in high contrast at the largest text size.
- **Doubts:** we wrote 57 new doubts in Telugu, English and a mix, after the matching was finished.
  - 45 are covered by the chapter. 41 reached the right answer: 17 at once and 24 in a choice of up to three. The other 4 did not: 3 were told the chapter does not cover it, and 1 was offered two other answers. Nobody was shown a wrong answer as the answer.
  - 12 are not covered. 11 were refused. The other one, "kinetic energy formula enti", got the book's own paragraph that mentions kinetic energy, marked as a mention that may not answer it. We left the matching as it was, because changing it for a test question would spoil the test.
  - The doubts were written with AI, not collected from students.

**Not tested yet.** No live AI model, no real Telugu speech through a microphone, no TalkBack or NVDA session with a blind user, no Telugu teacher's check and no student test has been done. The Docker files have not been run. The [student test kit](docs/student-test) is ready to use.

## Put it online

The prepared chapters run as plain files on any static host: `cd web && npm run build` and publish `web/dist`. Uploads and the teacher's desk need the server. Set `BRIDGE_TEACHER_PIN` before you share it. Voice needs an `https` address or `localhost`, because browsers switch the microphone off elsewhere.

## Licence

Code: [MIT](LICENSE). The sample chapter: CC BY 3.0, adapted from Siyavula. See [credits](CREDITS.md).
