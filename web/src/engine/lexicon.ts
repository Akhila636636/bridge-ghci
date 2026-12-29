/**
 * Everyday words a student uses in a doubt, grouped by meaning. Each group is
 * [concept, ...ways to say it] in English, romanised Telugu and Telugu script,
 * including the way speech recognition writes English words in Telugu letters.
 *
 * `~word` matches by prefix, because Telugu joins endings to the word:
 * వినిపిస్తుంది, వినిపించదు and వినిపిస్తాయి all start with వినిపి.
 */
export const LEXICON: readonly (readonly string[])[] = [
  ["?what", "what", "meaning", "define", "definition", "ante", "anthe", "enti", "enty", "emiti", "emity", "ఏమిటి", "ఏంటి", "అంటే", "అర్థం", "artham", "stand", "emantaru", "~ఏమంటా", "called", "~antar"],
  ["?why", "why", "reason", "enduku", "endhuku", "yenduku", "~ఎందుకు", "karanam", "కారణం"],
  ["?how", "how", "ela", "yela", "elaa", "~ఎలా"],
  ["?where", "where", "ekkada", "ekada", "~ఎక్కడ"],
  ["?which", "which", "ఏది", "edi", "ఏ"],
  ["?howmuch", "entha", "enta", "ఎంత", "enni", "ఎన్ని", "range", "రేంజ్", "పరిధి"],
  ["difference", "difference", "different", "teda", "theda", "~తేడా", "డిఫరెన్స్", "bhedam", "భేదం", "same", "okate", "ఒకటే"],
  ["relation", "relation", "related", "relationship", "sambandham", "సంబంధం", "depend", "depends", "~ఆధారప", "aadhaaram"],
  ["sound", "sound", "sounds", "dhwani", "dhvani", "~ధ్వని", "~ధ్వను", "shabdam", "sabdam", "~శబ్ద", "సౌండ్", "noise"],
  ["hear", "hear", "heard", "hearing", "listen", "audible", "~vinipi", "~vinta", "~vina", "~vintu", "~వినిపి", "~వింటా", "~వింటుం", "~విన"],
  ["ear", "ear", "ears", "chevi", "~చెవి", "~చెవు"],
  ["make", "make", "makes", "made", "produce", "produced", "create", "created", "~puttis", "pudutundi", "puttukundi", "~putti", "~పుడు", "~పుట్ట", "~ఏర్పడ", "~తయార"],
  ["travel", "travel", "travels", "move", "moves", "go", "goes", "~velt", "~veltu", "~vellu", "~prayan", "~వెళ్", "~ప్రయాణ", "~కదులు", "~కదిలి", "~కదల", "~kadul"],
  ["fast", "fast", "faster", "fastest", "quick", "quicker", "vegamga", "veganga", "~వేగంగా", "~త్వరగా", "tvaraga", "ఫాస్ట్"],
  ["slow", "slow", "slower", "slowest", "nemmadiga", "~నెమ్మది", "స్లో"],
  ["solid", "solid", "solids", "iron", "steel", "metal", "inumu", "~ఇనుము", "~ఘన", "ghana", "సాలిడ్", "ఉక్కు", "railu", "rail", "train", "పట్టా"],
  ["liquid", "liquid", "liquids", "water", "neeru", "neellu", "~నీళ్", "~నీటి", "నీరు", "వాటర్", "లిక్విడ్", "~ద్రవ"],
  ["gas", "gas", "gases", "air", "gaali", "gali", "~గాలి", "~వాయు", "ఎయిర్"],
  ["hot", "hot", "hotter", "warm", "warmer", "heat", "heated", "vedi", "~వేడి", "summer", "endakalam", "ఎండాకాలం", "temperature", "టెంపరేచర్"],
  ["cold", "cold", "colder", "chali", "challaga", "~చల్ల", "~చలి", "winter"],
  ["increase", "increase", "increases", "higher", "rise", "perugutundi", "~perig", "~perug", "~penchi", "~పెంచ", "~పెరిగ", "~పెరుగ", "~పెరిగి", "ekkuva", "~ఎక్కువ", "more", "above"],
  ["decrease", "decrease", "decreases", "lower", "less", "~tagg", "~తగ్గ", "takkuva", "~తక్కువ", "below"],
  ["calculate", "calculate", "find", "formula", "solve", "lekka", "lekkinchali", "~లెక్క", "sutram", "~సూత్ర", "problem", "numerical", "sum", "measure", "measured", "kanukk", "~కనుక్క", "~kanukk", "~కొల", "~kol", "ఫార్ములా", "ప్రాబ్లం", "example"],
  ["distance", "distance", "dooram", "duram", "~దూరం", "~దూరా", "డిస్టెన్స్"],
  ["time", "time", "samayam", "~సమయ", "టైం", "టైమ్", "seconds", "second", "~సెకన"],
  ["half", "half", "halve", "halved", "divide", "divided", "sagam", "~సగ", "bhagin", "~భాగి", "హాఫ్", "rendu", "రెండుతో", "two", "2"],
  ["light", "light", "lightning", "merupu", "~మెరుపు", "~కాంతి", "kanti", "velugu", "~వెలుగు", "లైట్", "flash"],
  ["thunder", "thunder", "urumu", "~ఉరుము", "~ఉరుమ"],
  ["see", "see", "~చూస్", "seen", "~kanip", "~కనిపి", "~చూస", "chustu", "choodu"],
  ["hall", "hall", "room", "auditorium", "empty", "khaali", "khali", "~ఖాళీ", "gadi", "~గది", "హాల్", "హాల్లో"],
  ["cliff", "cliff", "mountain", "hill", "konda", "~కొండ", "wall", "goda", "~గోడ"],
  ["echo", "echo", "echoes", "echoed", "reflect", "reflected", "reflection", "reflects", "reflecting", "~pratidhw", "~ప్రతిధ్వ", "ప్రతిధ్వని"],
  ["again", "again", "back", "twice", "malli", "మళ్లీ", "మళ్ళీ", "tirigi", "~తిరిగి", "bounce", "bounces", "repeat"],
  ["send", "send", "sends", "~pamp", "~పంప"],
  ["ship", "ship", "ships", "boat", "oda", "~ఓడ", "షిప్"],
  ["sea", "sea", "ocean", "seabed", "samudram", "~సముద్ర", "సీ"],
  ["depth", "depth", "deep", "lothu", "lotu", "~లోతు"],
  ["bat", "bat", "bats", "gabbilam", "gabbilalu", "~గబ్బిల", "బ్యాట్", "బ్యాట్స్"],
  ["dolphin", "dolphin", "dolphins", "~డాల్ఫిన"],
  ["dog", "dog", "dogs", "kukka", "kukkalu", "~కుక్క"],
  ["elephant", "elephant", "elephants", "enugu", "~ఏనుగ"],
  ["animal", "animal", "animals", "jantuvu", "jantuvulu", "~జంతు"],
  ["way", "way", "find", "daari", "dari", "~దారి", "navigate"],
  ["dark", "dark", "night", "cheekati", "cheekatlo", "~చీకటి", "~చీకట్లో", "raatri", "~రాత్రి"],
  ["human", "human", "humans", "people", "manishi", "manushulu", "~మనిషి", "~మనుషు", "manam", "మనం", "manaku", "మనకు", "mana", "మన"],
  ["loud", "loud", "louder", "volume", "gattiga", "~గట్టి", "వాల్యూమ్", "లౌడ్"],
  ["soft", "soft", "softer", "mellaga", "~మెల్లగా"],
  ["drum", "drum", "dappu", "~డప్పు", "డ్రమ్"],
  ["touch", "tagil", "~tagil", "~tagul", "~తగిల", "~తగుల"],
  ["hit", "hit", "hits", "strike", "struck", "~kott", "~కొట్ట", "~కొడ"],
  ["high", "high", "shrill", "sanna", "sannaga", "~సన్న", "keechu", "~కీచు", "హై"],
  ["low", "low", "bonguru", "~బొంగురు", "లో"],
  ["shout", "shout", "shouting", "~arist", "~arich", "~అరిస్త", "~అరిచి", "keka", "~కేక"],
  ["voice", "voice", "gonthu", "gontu", "~గొంతు", "girl", "girls", "ammayi", "~అమ్మాయి", "boys"],
  ["scan", "scan", "scanning", "~స్కాన", "image", "picture", "photo", "bomma", "~బొమ్మ", "~చిత్ర", "chitram"],
  ["body", "body", "sareeram", "shariram", "~శరీర", "organ", "organs", "~అవయవ"],
  ["baby", "baby", "pregnancy", "pregnant", "bidda", "~బిడ్డ", "garbham", "~గర్భ", "~కడుపు", "kadupu"],
  ["use", "use", "uses", "used", "application", "applications", "upayogam", "upayogalu", "~cheyach", "~చేయవచ్చు", "~చేయొచ్చు", "~ఉపయోగ", "~vada", "~వాడ", "యూజ్"],
  ["clean", "clean", "cleaning", "~శుభ్ర", "~shubhra", "jewellery", "~నగల", "nagalu"],
  ["doctor", "doctor", "doctors", "hospital", "~డాక్టర", "~వైద్య"],
  ["safe", "safe", "danger", "dangerous", "hurt", "pain", "harm", "harmful", "side", "risk", "noppi", "~నొప్పి", "~సురక్షిత", "surakshitam", "~ప్రమాద", "pramadam", "సేఫ్"],
  ["kidney", "kidney", "stones", "stone", "~కిడ్నీ", "rallu", "~రాళ్"],
  ["machine", "machine", "yantram", "~యంత్ర", "మెషిన్"],
  ["change", "change", "changes", "~marut", "~maarut", "~marp", "~మారు", "~మార్పు"],
  ["formula-unit", "unit", "units", "pramanam", "~ప్రమాణ", "యూనిట్"],
  ["fullform", "full form", "fullform", "ఫుల్ ఫామ్", "form", "expand", "abbreviation"],
];

/** Words that carry no meaning for matching. */
export const FILLER: ReadonlySet<string> = new Set(
  ("a an the is are was be do does did to of in on for and or with at from by it its this that my me i you your we our us can could will would " +
    "telugu telugulo english simple words word causes cause full pani telustundi telusukovadam undo naa deniki daaka also when hits does like examples s please tell explain about sir madam teacher anna naaku naku nenu aa ki ku lo ni tho to ga oka adi idi cheppu cheppandi kavali undi untundi avutundi " +
    "pani chestundi chestayi chestaru em emi దేని emo emavutundi untunda ayindi get when if than between two work works happens happen really so also only " +
    "తెలుగులో తెలుగు ఉదాహరణ పూర్తి పేరు దేని మీద నుండి తెలుస్తుంది కాలేదు ఎవరు ఇస్తే మధ్య సార్ పని చేస్తుంది చేస్తాయి చేస్తారు నాకు నేను ఒక అది ఇది లో ని కు కి తో గా చెప్పు చెప్పండి కావాలి ఉంది ఉంటుంది అవుతుంది సార్ మేడం టీచర్ మరి కూడా").split(" "),
);
