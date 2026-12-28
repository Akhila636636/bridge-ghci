import { useStore } from "./store";

/** Interface text in both languages. Keys read as the English, so the code stays readable. */
const TELUGU = {
  "Read aloud": "చదివి వినిపించు",
  Stop: "ఆపు",
  Pause: "కాసేపు ఆపు",
  Continue: "కొనసాగించు",
  "Ask a doubt": "డౌట్ అడుగు",
  Simple: "సులభం",
  Standard: "మామూలు",
  Original: "పుస్తకం",
  Beside: "పక్కనే",
  "Key idea": "ముఖ్య విషయం",
  Words: "పదాలు",
  "When I ask": "అడిగినప్పుడే",
  "Reading level": "చదివే స్థాయి",
  "Telugu support": "తెలుగు సహాయం",
  "Show Telugu": "తెలుగులో చూపించు",
  "Hide Telugu": "తెలుగు దాచు",
  "Let Bridge decide": "Bridge నిర్ణయించనివ్వు",
  "Check yourself": "మీరే పరీక్షించుకోండి",
  "Start the check": "మొదలుపెట్టు",
  "Next question": "తర్వాతి ప్రశ్న",
  "See what changed": "ఏం మారిందో చూడు",
  "Go to the next section": "తర్వాతి భాగానికి వెళ్లు",
  "See how you did": "మీ ఫలితం చూడండి",
  Right: "సరైనది",
  "Not this one": "ఇది కాదు",
  "The same question in Telugu": "అదే ప్రశ్న తెలుగులో",
  "Speak now": "మాట్లాడండి",
  "Listening": "వింటున్నాను",
  "Type your doubt": "మీ డౌట్ టైప్ చేయండి",
  "Find the answer": "జవాబు చూపించు",
  "Show me in the chapter": "పాఠంలో చూపించు",
  "Did you mean one of these?": "వీటిలో ఏదైనా అడిగారా?",
  "None of these": "ఇవేవీ కావు",
  Close: "మూసివేయి",
  Page: "పేజీ",
  Chapters: "పాఠాలు",
  "Words to practise": "సాధన చేయాల్సిన పదాలు",
  Settings: "అమరికలు",
  "Text size": "అక్షరాల పరిమాణం",
  "High contrast": "స్పష్టమైన రంగులు",
  "Wider spacing": "ఎక్కువ ఖాళీ",
  "Interface in Telugu": "తెలుగు ఇంటర్‌ఫేస్",
} as const;

export type Phrase = keyof typeof TELUGU;

export function useWords() {
  const ui = useStore((s) => s.ui);
  return (phrase: Phrase): string => (ui === "te" ? TELUGU[phrase] : phrase);
}
