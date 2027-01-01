/** The three learner modes. Each names one learner and one barrier. */
export const MODES = [
  {
    key: "bridge",
    name: "Bridge",
    te: "చదువు",
    face: "📖",
    who: "Students who studied in a regional language",
    barrier: "Barrier: language and reading level",
    path: (id: string) => `/read/${id}`,
  },
  {
    key: "access",
    name: "Access",
    te: "విను",
    face: "👂",
    who: "Students who cannot see the page",
    barrier: "Barrier: books a screen reader cannot use",
    path: (id: string) => `/access/${id}`,
  },
  {
    key: "foundation",
    name: "Foundation",
    te: "అక్షరాలు",
    face: "🔤",
    who: "Classes 3 to 5, still learning to read",
    barrier: "Barrier: reading in their own language",
    path: (id: string) => (id === "sound" ? "/foundation" : `/foundation/from/${id}`),
  },
] as const;
