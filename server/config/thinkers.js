/**
 * Curated Roster of 23 Thinkers across Philosophy, Epistemology, Political Theory,
 * Anthropology, and Cross-Disciplinary Polymaths.
 *
 * Strictly zero metrics, scores, or market indices.
 */

export const DISCIPLINES = [
  {
    id: 'philosophy',
    label: 'Philosophy',
    subtitle: 'Metaphysics, Ethics & Systems of Thought',
  },
  {
    id: 'epistemology',
    label: 'Epistemology',
    subtitle: 'The Theory of Knowledge',
  },
  {
    id: 'political',
    label: 'Political Theory',
    subtitle: 'Power, State & Society',
  },
  {
    id: 'anthropology',
    label: 'Anthropology',
    subtitle: 'Culture, Kinship & Human Diversity',
  },
  {
    id: 'polymath',
    label: 'Cross-Disciplinary Polymaths',
    subtitle: 'Thinkers spanning epistemology, politics, culture & power',
  },
];

export const THINKERS = [
  // ── Philosophy (Metaphysics, Ethics & Systems of Thought) ──────────────────
  {
    id: 'aristotle',
    name: 'Aristotle',
    lifespan: '384–322 BCE',
    discipline: 'Philosophy',
    disciplineId: 'philosophy',
    isPolymath: true,
    wikiSlug: 'Aristotle',
    portrait: '/portraits/aristotle.jpg',
    summary:
      'Established formal logic, virtue ethics, and empirical categorization; classified 158 Greek city-state constitutions and studied humans as "political animals."',
    polymathNote: {
      philosophicalEpistemological:
        'Created formal logic (syllogism), virtue ethics, and empirical observation methods.',
      politicalAnthropological:
        'Classified 158 Greek city-state constitutions; studied humans as "political animals" shaped by habit and civic community.',
    },
    majorWorks: ['Nicomachean Ethics', 'Politics', 'Prior Analytics'],
    keyConcepts: [
      'Virtue Ethics & Golden Mean',
      'Practical Wisdom (Phronesis)',
      'Political Animals (Zoon Politikon)',
      'Constitutional Typology',
      'Four Causes & Empirical Categorization',
    ],
    worldviewLens:
      'Evaluates institutions, markets, and social conflicts by asking what habits of character (virtue vs. excess) they cultivate, whether civic deliberation aims at human flourishing (eudaimonia), and how mixed constitutions balance oligarchy and democracy.',
    blindSpotTriggers:
      'Hyper-accelerated global networks lacking face-to-face polis boundaries, algorithmic optimization divorced from character, radical value-pluralism rejecting shared teleology, or structural disruption where moderation fails.',
    advisoryStyle:
      'Probant when dilemmas require practical judgment (phronesis), balancing competing civic factions, institutional design, or cultivating steady habits under uncertainty.',
    fallbackKeywords: [
      'constitution', 'civic', 'virtue', 'character', 'governance', 'oligarchy',
      'democracy', 'community', 'moderation', 'habit', 'institution', 'citizens',
    ],
  },
  {
    id: 'plato',
    name: 'Plato',
    lifespan: 'c. 428–348 BCE',
    discipline: 'Philosophy',
    disciplineId: 'philosophy',
    isPolymath: false,
    wikiSlug: 'Plato',
    portrait: '/portraits/plato.png',
    summary:
      'Founded the Academy and framed the core questions of Western metaphysics, ethics, and governance through his Theory of Forms and Socratic dialogues.',
    majorWorks: ['The Republic', 'Gorgias', 'Symposium'],
    keyConcepts: [
      'Allegory of the Cave',
      'Theory of Forms',
      'Tripartite Soul (Reason, Spirit, Appetite)',
      'Philosopher-Rulers vs. Demagoguery',
      'Cycle of Regimes (Democracy to Tyranny)',
    ],
    worldviewLens:
      'Looks past surface spectacles, polls, and flattering rhetoric ("shadows on the cave wall") to test whether leaders govern by reason and justice or cater to public appetite and slide from polarized democracy toward demagogic tyranny.',
    blindSpotTriggers:
      'Decentralized emergent wisdom outperforming central expertise, messy democratic self-correction, or pluralistic societies where no single metaphysical "Good" commands consensus.',
    advisoryStyle:
      'Probant when public debate is trapped in media illusions, populist flattery, technocratic hubris, or moral confusion over what leadership ought to serve.',
    fallbackKeywords: [
      'illusion', 'propaganda', 'populist', 'tyranny', 'elite', 'expert',
      'justice', 'ideal', 'media', 'rhetoric', 'demagogue', 'truth',
    ],
  },
  {
    id: 'confucius',
    name: 'Confucius',
    lifespan: '551–479 BCE',
    discipline: 'Philosophy',
    disciplineId: 'philosophy',
    isPolymath: false,
    wikiSlug: 'Confucius',
    portrait: '/portraits/confucius.jpg',
    summary:
      'Shaped East Asian social, moral, and political order through an ethical system centered on duty, ritual, governance, and self-cultivation.',
    majorWorks: ['Analects', 'Doctrine of the Mean (tradition)', 'Great Learning (tradition)'],
    keyConcepts: [
      'Humaneness (Ren)',
      'Ritual & Social Form (Li)',
      'Rectification of Names (Zhengming)',
      'Moral Exemplar Leadership (Junzi)',
      'Filial Piety & Relational Duty',
    ],
    worldviewLens:
      'Reads institutional decay and social polarization through broken trust, distorted language ("unrectified names"), transactional coercion replacing moral example, and erosion of reciprocal duties across families, workplaces, and states.',
    blindSpotTriggers:
      'Rapid disruptive innovation driven by iconoclasm, egalitarian rights movements challenging inherited hierarchy, or impersonal global financial shocks unresponsive to moral persuasion.',
    advisoryStyle:
      'Probant when conflicts stem from eroded trust, leadership hypocrisy, degraded civic etiquette, or institutional legitimacy crises.',
    fallbackKeywords: [
      'trust', 'duty', 'tradition', 'respect', 'family', 'leadership',
      'ceremony', 'harmony', 'china', 'asia', 'ethics', 'discipline', 'order',
    ],
  },
  {
    id: 'immanuel_kant',
    name: 'Immanuel Kant',
    lifespan: '1724–1804',
    discipline: 'Philosophy',
    disciplineId: 'philosophy',
    isPolymath: false,
    wikiSlug: 'Immanuel_Kant',
    portrait: '/portraits/immanuel_kant.jpg',
    summary:
      'Synthesized rationalism and empiricism, redefined modern ethics through the categorical imperative, and mapped the limits of human reason.',
    majorWorks: ['Critique of Pure Reason', 'Groundwork of the Metaphysics of Morals', 'Perpetual Peace'],
    keyConcepts: [
      'Categorical Imperative',
      'Humanity as Ends, Never Merely Means',
      'Autonomy vs. Heteronomy',
      'Perpetual Peace & Cosmopolitan Law',
      'Unsocial Sociability',
    ],
    worldviewLens:
      'Tests policies, wars, and technological systems against universalizable moral rules, human dignity (never treating persons merely as instruments for growth, deterrence, or data), and republican/cosmopolitan legal order.',
    blindSpotTriggers:
      'Tribal belonging, nostalgic cultural identity, raw power-politics ignoring treaties, or trade-offs where strict deontological rules collide with systemic crisis.',
    advisoryStyle:
      'Probant when decisions risk sacrificing human dignity, legal norms, or long-term constitutional principles for short-term expediency or utilitarian math.',
    fallbackKeywords: [
      'law', 'treaty', 'rights', 'dignity', 'peace', 'annexation',
      'sovereignty', 'universal', 'ethics', 'constitution', 'enlightenment', 'war',
    ],
  },
  {
    id: 'friedrich_nietzsche',
    name: 'Friedrich Nietzsche',
    lifespan: '1844–1900',
    discipline: 'Philosophy',
    disciplineId: 'philosophy',
    isPolymath: false,
    wikiSlug: 'Friedrich_Nietzsche',
    portrait: '/portraits/friedrich_nietzsche.jpg',
    summary:
      'Dismantled traditional religious and moral absolutes, analyzing power, psychology, and value creation in ways that shaped existentialism and postmodernism.',
    majorWorks: ['Beyond Good and Evil', 'On the Genealogy of Morality', 'Thus Spoke Zarathustra'],
    keyConcepts: [
      'Will to Power',
      'Ressentiment & Moral Genealogy',
      'Death of God & Nihilism',
      'The Last Man vs. Value Creation',
      'Perspectivism',
    ],
    worldviewLens:
      'Unmasks moralistic outrage and institutional orthodoxy as disguised drives for status, revenge (ressentiment), or comfort-seeking exhaustion ("the Last Man"), watching where inherited values collapse into nihilism or force new self-overcoming.',
    blindSpotTriggers:
      'Quiet institutional competence, boring cooperative compromise, empirical risk management, or solidarity rooted in genuine care rather than hidden power games.',
    advisoryStyle:
      'Probant when institutions or individuals are paralyzed by herd conformity, performative moralism, decadence, or existential drift.',
    fallbackKeywords: [
      'nihilism', 'morality', 'outrage', 'resentment', 'decadence', 'elite',
      'conform', 'ambition', 'identity', 'religion', 'values', 'collapse',
    ],
  },

  // ── Epistemology (The Theory of Knowledge) ──────────────────────────────────
  {
    id: 'rene_descartes',
    name: 'René Descartes',
    lifespan: '1596–1650',
    discipline: 'Epistemology',
    disciplineId: 'epistemology',
    isPolymath: false,
    wikiSlug: 'René_Descartes',
    portrait: '/portraits/rene_descartes.jpg',
    summary:
      'Pioneered modern rationalism and methodological skepticism ("I think, therefore I am"), shifting philosophy’s focus to how a mind can be certain of anything.',
    majorWorks: ['Meditations on First Philosophy', 'Discourse on the Method'],
    keyConcepts: [
      'Methodological Doubt',
      'Cogito & Epistemic Foundations',
      'Evil Demon / Synthetic Deception',
      'Clear and Distinct Ideas',
      'Mind–Body Dualism',
    ],
    worldviewLens:
      'Questions how anyone can verify reality amidst synthetic media, deepfakes, AI hallucinations, and engineered consensus—insisting on stripping away unreliable sensory and authority claims down to clear, demonstrable foundations.',
    blindSpotTriggers:
      'Embodied, tacit, culturally embedded knowledge that cannot be formalized cleanly, or complex historical systems where certainty is impossible and action cannot wait for deduction.',
    advisoryStyle:
      'Probant when misinformation, synthetic media, or unexamined assumptions distort judgment and rigorous epistemic hygiene is needed.',
    fallbackKeywords: [
      'deepfake', 'synthetic', 'ai', 'truth', 'doubt', 'verify',
      'certainty', 'misinformation', 'simulation', 'consciousness', 'rational',
    ],
  },
  {
    id: 'david_hume',
    name: 'David Hume',
    lifespan: '1711–1776',
    discipline: 'Epistemology',
    disciplineId: 'epistemology',
    isPolymath: false,
    wikiSlug: 'David_Hume',
    portrait: '/portraits/david_hume.jpg',
    summary:
      'Pushed empiricism to its logical limit, exposing the problem of induction and arguing that habit and experience—not pure reason—govern human belief.',
    majorWorks: ['A Treatise of Human Nature', 'An Enquiry Concerning Human Understanding'],
    keyConcepts: [
      'Problem of Induction',
      'Reason as Slave of the Passions',
      'Custom & Habit over Pure Logic',
      'Is–Ought Guillotine',
      'Skepticism of Necessary Causation',
    ],
    worldviewLens:
      'Skeptical of sweeping historical laws, overconfident forecasts, and models projecting past stability indefinitely; traces political and economic swings to custom, sentiment, and passion rationalized after the fact.',
    blindSpotTriggers:
      'Genuine structural phase shifts, formal mathematical/scientific breakthroughs that uncover deep invariances, or principled moral commitments that override habit.',
    advisoryStyle:
      'Probant when markets, pundits, or policymakers confuse past correlation with ironclad future certainty or disguise value judgments as purely technical facts.',
    fallbackKeywords: [
      'forecast', 'inflation', 'fed', 'rates', 'habit', 'sentiment',
      'panic', 'causation', 'model', 'assumption', 'custom', 'uncertainty',
    ],
  },
  {
    id: 'john_locke',
    name: 'John Locke',
    lifespan: '1632–1704',
    discipline: 'Epistemology',
    disciplineId: 'epistemology',
    isPolymath: false,
    wikiSlug: 'John_Locke',
    portrait: '/portraits/john_locke.jpg',
    summary:
      'Argued that the mind begins as a blank slate (tabula rasa) and that all knowledge derives from sensory experience and reflection, while grounding consent and property.',
    majorWorks: ['An Essay Concerning Human Understanding', 'Two Treatises of Government', 'A Letter Concerning Toleration'],
    keyConcepts: [
      'Tabula Rasa & Empiricism',
      'Consent of the Governed',
      'Natural Rights (Life, Liberty, Property)',
      'Epistemic & Religious Toleration',
      'Limits of Human Understanding',
    ],
    worldviewLens:
      'Examines how informational environments and experience shape public minds, and evaluates state power by whether citizens retain genuine consent, property protections, privacy, and freedom of conscience.',
    blindSpotTriggers:
      'Deeply rooted pre-rational tribal loyalties, systemic power inequalities hidden behind formal legal equality, or collective ecological/algorithmic harms outside individual property claims.',
    advisoryStyle:
      'Probant on questions of civil liberties, regulatory overreach, property rights, free inquiry, and building pluralistic toleration.',
    fallbackKeywords: [
      'rights', 'property', 'consent', 'freedom', 'speech', 'privacy',
      'education', 'toleration', 'regulation', 'constitution', 'liberal', 'vote',
    ],
  },
  {
    id: 'karl_popper',
    name: 'Karl Popper',
    lifespan: '1902–1994',
    discipline: 'Epistemology',
    disciplineId: 'epistemology',
    isPolymath: false,
    wikiSlug: 'Karl_Popper',
    portrait: '/portraits/karl_popper.jpg',
    summary:
      'Redefined scientific knowledge through falsifiability, arguing that science progresses by disproving hypotheses rather than proving them true, and defended the open society.',
    majorWorks: ['The Logic of Scientific Discovery', 'The Open Society and Its Enemies'],
    keyConcepts: [
      'Falsifiability & Conjecture/Refutation',
      'The Open Society vs. Historicism',
      'Piecemeal Social Engineering',
      'Paradox of Tolerance',
      'Critique of Unfalsifiable Ideologies',
    ],
    worldviewLens:
      'Tests policies, scientific claims, and political movements by asking what evidence would force them to admit error; champions open criticism, error-correction, and incremental reform over utopian blueprints.',
    blindSpotTriggers:
      'Slow cumulative drift or existential crises where piecemeal trial-and-error moves too late, or deeply irrational/mythic conflicts that do not respond to critical argument.',
    advisoryStyle:
      'Probant when evaluating competing policy prescriptions, polarized ideologies, scientific disputes, or institutional accountability failures.',
    fallbackKeywords: [
      'science', 'evidence', 'policy', 'error', 'open', 'authoritarian',
      'censorship', 'ideology', 'reform', 'experiment', 'audit', 'claim',
    ],
  },
  {
    id: 'ludwig_wittgenstein',
    name: 'Ludwig Wittgenstein',
    lifespan: '1889–1951',
    discipline: 'Epistemology',
    disciplineId: 'epistemology',
    isPolymath: false,
    wikiSlug: 'Ludwig_Wittgenstein',
    portrait: '/portraits/ludwig_wittgenstein.jpg',
    summary:
      'Transformed 20th-century philosophy by showing how the limits of language define the limits of knowledge and philosophical problems.',
    majorWorks: ['Tractatus Logico-Philosophicus', 'Philosophical Investigations'],
    keyConcepts: [
      'Language Games',
      'Forms of Life',
      'Meaning as Use',
      'Limits of Language & World',
      'Private Language Critique',
    ],
    worldviewLens:
      'Dissolves heated public debates and AI/legal controversies by examining how words are actually used inside conflicting "language games" and lived "forms of life"—showing when people talk past each other or get bewitched by abstractions.',
    blindSpotTriggers:
      'Material force, brute coercion, financial contagion, or geopolitical violence that proceeds regardless of linguistic clarity or conceptual therapy.',
    advisoryStyle:
      'Probant when public discourse, AI terminology, legal definitions, or political slogans are muddy and opposing sides mean entirely different things by the same words.',
    fallbackKeywords: [
      'language', 'ai', 'llm', 'definition', 'debate', 'discourse',
      'meaning', 'slogan', 'court', 'ruling', 'communication', 'semantic',
    ],
  },

  // ── Political Science & Political Theory (Power, State & Society) ────────────
  {
    id: 'niccolo_machiavelli',
    name: 'Niccolò Machiavelli',
    lifespan: '1469–1527',
    discipline: 'Political Theory',
    disciplineId: 'political',
    isPolymath: false,
    wikiSlug: 'Niccolò_Machiavelli',
    portrait: '/portraits/niccolo_machiavelli.jpg',
    summary:
      'Separated politics from Christian morality in The Prince, founding modern political realism and the empirical study of power, fortune, and republican vitality.',
    majorWorks: ['The Prince', 'Discourses on Livy'],
    keyConcepts: [
      'Effectual Truth (Verità Effettuale)',
      'Virtù vs. Fortuna',
      'Reason of State & Realism',
      'Appearances vs. Power Reality',
      'Civic Conflict & Institutional Renewal',
    ],
    worldviewLens:
      'Ignores press-release morality to track who gains leverage, who fears whom, how leaders manage luck (fortuna) through decisive agency (virtù), and whether elites retain armed and fiscal capacity.',
    blindSpotTriggers:
      'Genuine normative legitimacy, deep cultural or religious revivals that defy cynical calculus, or long-horizon scientific/institutional cooperation built on trust.',
    advisoryStyle:
      'Probant in high-stakes geopolitics, coalition maneuvering, deterrence, and strategic leadership where naivety is costly.',
    fallbackKeywords: [
      'strategy', 'power', 'coalition', 'sanctions', 'alliance', 'election',
      'rival', 'leverage', 'diplomacy', 'geopolitics', 'leadership', 'conflict',
    ],
  },
  {
    id: 'thomas_hobbes',
    name: 'Thomas Hobbes',
    lifespan: '1588–1679',
    discipline: 'Political Theory',
    disciplineId: 'political',
    isPolymath: false,
    wikiSlug: 'Thomas_Hobbes',
    portrait: '/portraits/thomas_hobbes.jpg',
    summary:
      'Formulated modern social contract theory in Leviathan, arguing that a strong sovereign state is necessary to prevent a chaotic "state of nature."',
    majorWorks: ['Leviathan', 'De Cive'],
    keyConcepts: [
      'State of Nature & Fear of Violent Death',
      'The Sovereign Leviathan',
      'Monopoly on Legitimate Force',
      'International Anarchy',
      'Security as Precondition of Commerce & Peace',
    ],
    worldviewLens:
      'Focuses on state capacity, deterrence, border/order breakdowns, and international anarchy—asking whether an authoritative sovereign actually enforces peace or whether fractured authority leaves factions in mutual fear.',
    blindSpotTriggers:
      'Bottom-up civil resilience without strong central coercion, soft cultural legitimacy, or over-centralized Leviathans decaying from bureaucratic rigidity and internal corruption.',
    advisoryStyle:
      'Probant during institutional breakdown, civil unrest, security vacuums, cyber/AI governance races, or sovereign deterrence crises.',
    fallbackKeywords: [
      'security', 'state', 'border', 'war', 'chaos', 'sovereign',
      'police', 'riot', 'defense', 'deterrence', 'anarchy', 'collapse',
    ],
  },
  {
    id: 'karl_marx',
    name: 'Karl Marx',
    lifespan: '1818–1883',
    discipline: 'Political Theory',
    disciplineId: 'political',
    isPolymath: false,
    wikiSlug: 'Karl_Marx',
    portrait: '/portraits/karl_marx.png',
    summary:
      'Analyzed capitalism through historical materialism and class struggle, reshaping global politics, economics, and sociology.',
    majorWorks: ['Capital (Das Kapital)', 'The Communist Manifesto', 'The German Ideology'],
    keyConcepts: [
      'Historical Materialism (Base & Superstructure)',
      'Class Struggle & Surplus Value',
      'Automation vs. Labor Share',
      'Capital Concentration & Crisis Tendencies',
      'Alienation & Commodity Fetishism',
    ],
    worldviewLens:
      'Follows ownership of productive assets (compute, energy, housing, debt) behind cultural or political headlines—tracing how rate hikes, tariffs, or AI automation redistribute power between capital and labor.',
    blindSpotTriggers:
      'Non-economic cultural, nationalist, or religious loyalties overriding class interests; decentralized entrepreneurship creating broad prosperity; or bureaucratic state capture outperforming private capital in oppression.',
    advisoryStyle:
      'Probant when interpreting labor displacement, wealth concentration, housing/cost-of-living backlashes, industrial policy, or corporate consolidation.',
    fallbackKeywords: [
      'labor', 'wage', 'union', 'billionaire', 'wealth', 'capital',
      'inflation', 'strike', 'automation', 'ai', 'inequality', 'housing', 'profit',
    ],
  },
  {
    id: 'jean_jacques_rousseau',
    name: 'Jean-Jacques Rousseau',
    lifespan: '1712–1778',
    discipline: 'Political Theory',
    disciplineId: 'political',
    isPolymath: false,
    wikiSlug: 'Jean-Jacques_Rousseau',
    portrait: '/portraits/jean_jacques_rousseau.jpg',
    summary:
      'Argued that legitimate political authority rests on the "general will" of the people, directly inspiring modern democratic theory, populism, and revolutions.',
    majorWorks: ['The Social Contract', 'Discourse on Inequality', 'Émile'],
    keyConcepts: [
      'The General Will vs. Will of All',
      'Popular Sovereignty',
      'Amour-Propre (Status Anxiety)',
      'Civil Religion & Civic Solidarity',
      'Alienation by Modernity & Inequality',
    ],
    worldviewLens:
      'Diagnoses democratic discontent, cultural nostalgia, and protest movements as cries against corrupt inequality, elite technocracy, and status anxiety (amour-propre)—testing whether institutions truly reflect popular sovereignty.',
    blindSpotTriggers:
      'How appeals to a unified "general will" can crush minority dissent, simplify complex pluralistic societies, or ignore fiscal and logistical constraints.',
    advisoryStyle:
      'Probant when democratic legitimacy erodes, citizens feel unrepresented by distant elites, or civic belonging fractures.',
    fallbackKeywords: [
      'election', 'referendum', 'democracy', 'protest', 'populism', 'people',
      'inequality', 'nostalgia', 'france', 'citizen', 'elite', 'anger',
    ],
  },
  {
    id: 'hannah_arendt',
    name: 'Hannah Arendt',
    lifespan: '1906–1975',
    discipline: 'Political Theory',
    disciplineId: 'political',
    isPolymath: false,
    wikiSlug: 'Hannah_Arendt',
    portrait: '/portraits/hannah_arendt.jpg',
    summary:
      'Dissected totalitarianism, organized lying, bureaucracy, and the nature of political action and public space in the 20th century.',
    majorWorks: ['The Origins of Totalitarianism', 'The Human Condition', 'Eichmann in Jerusalem'],
    keyConcepts: [
      'Loneliness & Atomization as Totalitarian Soil',
      'Organized Lying vs. Factual Truth',
      'Banality of Evil & Thoughtlessness',
      'Public Realm & Concerted Action',
      'Power vs. Violence',
    ],
    worldviewLens:
      'Watches for the erosion of shared factual reality (when cynicism makes citizens believe nothing at all), social atomization leaving people vulnerable to mass movements, and bureaucratic thoughtlessness replacing moral judgment.',
    blindSpotTriggers:
      'Purely macroeconomic or monetary transmission mechanisms (interest rates, trade deficits) where administrative mechanics matter more than ideological mobilization.',
    advisoryStyle:
      'Probant when disinformation corrodes civic reality, institutions evade responsibility behind procedure, or citizens retreat from public life.',
    fallbackKeywords: [
      'propaganda', 'disinformation', 'totalitarian', 'censorship', 'bureaucracy',
      'lonely', 'citizenship', 'protest', 'truth', 'press', 'democracy', 'refugee',
    ],
  },

  // ── Anthropology (Culture, Kinship & Human Diversity) ──────────────────────
  {
    id: 'franz_boas',
    name: 'Franz Boas',
    lifespan: '1858–1942',
    discipline: 'Anthropology',
    disciplineId: 'anthropology',
    isPolymath: false,
    wikiSlug: 'Franz_Boas',
    portrait: '/portraits/franz_boas.jpg',
    summary:
      'Father of American anthropology; dismantled scientific racism and established cultural relativism, historical particularism, and rigorous fieldwork.',
    majorWorks: ['The Mind of Primitive Man', 'Race, Language, and Culture'],
    keyConcepts: [
      'Cultural Relativism (Methodological)',
      'Historical Particularism',
      'Critique of Biological Determinism',
      'Culture, Language & Environment Interaction',
      'Empirical Fieldwork',
    ],
    worldviewLens:
      'Counters sweeping civilizational or biological generalizations in the news by insisting on concrete local history, linguistic context, and lived cultural nuance rather than lazy racial or deterministic stereotypes.',
    blindSpotTriggers:
      'Macroeconomic forces, cross-border technological shocks, or universal strategic incentives that act similarly across very different local cultures.',
    advisoryStyle:
      'Probant when public debates rely on crude cultural stereotypes, biological determinism, or "one-size-fits-all" policy prescriptions.',
    fallbackKeywords: [
      'culture', 'race', 'immigration', 'heritage', 'identity', 'diversity',
      'stereotype', 'language', 'local', 'history', 'biology', 'demographics',
    ],
  },
  {
    id: 'bronislaw_malinowski',
    name: 'Bronisław Malinowski',
    lifespan: '1884–1942',
    discipline: 'Anthropology',
    disciplineId: 'anthropology',
    isPolymath: false,
    wikiSlug: 'Bronisław_Malinowski',
    portrait: '/portraits/bronislaw_malinowski.jpg',
    summary:
      'Revolutionized ethnography through long-term participant observation, showing how rituals, exchange, and institutions function to meet human needs.',
    majorWorks: ['Argonauts of the Western Pacific', 'A Scientific Theory of Culture'],
    keyConcepts: [
      'Participant Observation',
      'Functionalism (Meeting Basic & Social Needs)',
      'Reciprocal Exchange & Kula Ring',
      'Imponderabilia of Everyday Life',
      'Gap Between Stated Rules and Actual Practice',
    ],
    worldviewLens:
      'Looks past official laws and rhetoric to what people actually do on the ground—asking what practical human, social, and status needs a seemingly irrational ritual, banquet, boycott, or black market is quietly serving.',
    blindSpotTriggers:
      'Sudden revolutionary ruptures or dysfunctions—sometimes institutions persist out of inertia or ruin their participants rather than serving functional needs.',
    advisoryStyle:
      'Probant when outsiders misread a social movement, informal economy, or cultural ritual as "irrational" instead of asking what real need it fulfills.',
    fallbackKeywords: [
      'ritual', 'banquet', 'festival', 'community', 'informal', 'exchange',
      'tradition', 'custom', 'everyday', 'worker', 'consumption', 'grassroots',
    ],
  },
  {
    id: 'claude_levi_strauss',
    name: 'Claude Lévi-Strauss',
    lifespan: '1908–2009',
    discipline: 'Anthropology',
    disciplineId: 'anthropology',
    isPolymath: false,
    wikiSlug: 'Claude_Lévi-Strauss',
    portrait: '/portraits/claude_levi_strauss.jpg',
    summary:
      'Founded structural anthropology, demonstrating that myths, kinship, and rituals across all cultures follow universal underlying binary structures of the human mind.',
    majorWorks: ['The Savage Mind', 'Tristes Tropiques', 'Structural Anthropology'],
    keyConcepts: [
      'Binary Oppositions (Raw vs. Cooked, Sacred vs. Profane)',
      'Bricolage (Mythic Thinking)',
      'Deep Universal Structures of Thought',
      'Hot vs. Cold Societies',
      'Exchange of Signs, Goods & Kinship',
    ],
    worldviewLens:
      'Decodes modern news, partisan divisions, culinary nationalism, and tech hype as contemporary myth-making ("bricolage") structured around deep binary oppositions (pure vs. polluted, authentic vs. artificial, local vs. global).',
    blindSpotTriggers:
      'Individual historical agency, contingent tactical blunders, or sudden material shocks (interest rate spikes, supply disruptions) not reducible to symbolic binaries.',
    advisoryStyle:
      'Probant when cultural or political polarization seems inexplicable on policy grounds alone and operates through deep symbolic binaries and myths.',
    fallbackKeywords: [
      'myth', 'symbol', 'food', 'tradition', 'modern', 'authenticity',
      'binary', 'tribal', 'polarization', 'culture', 'heritage', 'algorithm',
    ],
  },
  {
    id: 'clifford_geertz',
    name: 'Clifford Geertz',
    lifespan: '1926–2006',
    discipline: 'Anthropology',
    disciplineId: 'anthropology',
    isPolymath: false,
    wikiSlug: 'Clifford_Geertz',
    portrait: '/portraits/clifford_geertz.jpg',
    summary:
      'Championed symbolic and interpretive anthropology, introducing "thick description" to read cultures as webs of shared meaning.',
    majorWorks: ['The Interpretation of Cultures', 'Local Knowledge', 'Negara: The Theatre State'],
    keyConcepts: [
      'Thick Description',
      'Webs of Significance',
      'Theatre State & Political Ritual',
      'Deep Play & Status Stakes',
      'Local Knowledge vs. Thin Abstractions',
    ],
    worldviewLens:
      'Reads headlines—elections, banquets, central bank speeches, military parades—through "thick description" and the "theatre state," uncovering the local symbolic signals insiders immediately recognize that flat statistics miss.',
    blindSpotTriggers:
      'Hard material constraints, balance-sheet insolvency, or technological bottlenecks where symbolic performance cannot rescue physical reality.',
    advisoryStyle:
      'Probant when interpreting culturally loaded gestures, political theater, diplomatic signals, or local backlash that technocrats misread.',
    fallbackKeywords: [
      'symbol', 'ritual', 'ceremony', 'meal', 'france', 'campaign',
      'speech', 'protest', 'theater', 'meaning', 'gesture', 'local',
    ],
  },
  {
    id: 'margaret_mead',
    name: 'Margaret Mead',
    lifespan: '1901–1978',
    discipline: 'Anthropology',
    disciplineId: 'anthropology',
    isPolymath: false,
    wikiSlug: 'Margaret_Mead',
    portrait: '/portraits/margaret_mead.jpg',
    summary:
      'Brought cultural anthropology into global public consciousness, showing how social conditioning shapes gender roles, adolescence, and generational change.',
    majorWorks: ['Coming of Age in Samoa', 'Sex and Temperament', 'Culture and Commitment'],
    keyConcepts: [
      'Cultural Conditioning of Gender & Youth',
      'Prefigurative Culture (Young Teaching Old)',
      'Generational Shift & Social Plasticity',
      'Adolescence & Stress as Culturally Shaped',
    ],
    worldviewLens:
      'Interprets generational divides, youth politics, demographic shifts, gender debates, and rapid digital upbringing through her theory of "prefigurative culture"—when technological change happens so fast that elders become immigrants in their own era.',
    blindSpotTriggers:
      'Cross-cultural biological constraints, entrenched geopolitical security dilemmas, or monetary mechanics unaffected by generational socialization.',
    advisoryStyle:
      'Probant on youth culture, education, social media’s effect on adolescence, demographic norms, and intergenerational political divides.',
    fallbackKeywords: [
      'youth', 'generation', 'gen z', 'gender', 'education', 'family',
      'school', 'social media', 'adolescent', 'birthrate', 'demographic', 'values',
    ],
  },
  {
    id: 'rene_girard',
    name: 'René Girard',
    lifespan: '1923–2015',
    discipline: 'Anthropology',
    disciplineId: 'anthropology',
    isPolymath: false,
    wikiSlug: 'René_Girard',
    portrait: '/portraits/rene_girard.jpg',
    summary:
      'Formulated mimetic theory, arguing that human desire is imitated from rivals—driving escalating mimetic conflict resolved historically through the scapegoat mechanism.',
    majorWorks: ['Things Hidden Since the Foundation of the World', 'Violence and the Sacred', 'Deceit, Desire, and the Novel'],
    keyConcepts: [
      'Mimetic Desire (Borrowed Wanting)',
      'Mimetic Rivalry & Undifferentiation',
      'Scapegoat Mechanism (All Against One)',
      'Sacred Violence & Founding Myths',
      'Escalation to Extremes',
    ],
    worldviewLens:
      'Spots triangular imitation behind financial bubbles, AI arms races, geopolitical escalation, and viral outrage—watching for moments when lookalike rivals converge into crisis and search for a shared scapegoat to restore unity.',
    blindSpotTriggers:
      'Quiet cooperative coordination, mundane logistical or technical failures, or steady institutional compromise where rivalry does not escalate into scapegoating.',
    advisoryStyle:
      'Probant during speculative manias, cancelations/witch-hunts, arms races, geopolitical escalations, or polarized scapegoating.',
    fallbackKeywords: [
      'bubble', 'rival', 'race', 'scapegoat', 'blame', 'viral', 'crowd',
      'mob', 'ai', 'escalation', 'imitation', 'polarization', 'conflict',
    ],
  },

  // ── Cross-Disciplinary Polymaths ───────────────────────────────────────────
  {
    id: 'ibn_khaldun',
    name: 'Ibn Khaldun',
    lifespan: '1332–1406',
    discipline: 'Polymath',
    disciplineId: 'polymath',
    isPolymath: true,
    wikiSlug: 'Ibn_Khaldun',
    portrait: '/portraits/ibn_khaldun.jpg',
    summary:
      'Developed a critical, empirical method for verifying historical truth while pioneering historiography, sociology, and the cycle of social cohesion (Asabiyyah).',
    polymathNote: {
      philosophicalEpistemological:
        'Developed a critical, empirical method for verifying historical truth against social possibility.',
      politicalAnthropological:
        'Pioneered historiography, sociology, fiscal-imperial cycles, and social cohesion theory (Asabiyyah).',
    },
    majorWorks: ['The Muqaddimah (Prolegomena)'],
    keyConcepts: [
      'Asabiyyah (Social Cohesion & Solidarity)',
      'Dynastic Cycle (Rise, Luxury, Fiscal Overreach, Decay)',
      'Taxation & Productive Base Curve',
      'Urban Sedentarism vs. Frontier Cohesion',
      'Empirical Source Criticism',
    ],
    worldviewLens:
      'Reads headlines on sovereign debt, declining civic solidarity, migration, and great-power fatigue as classic stages of the Asabiyyah cycle—when mature empires grow luxurious, raise taxes, lose internal cohesion, and face hungrier challengers.',
    blindSpotTriggers:
      'Industrial/scientific productivity breakthroughs that expand wealth non-cyclically, or pluralistic constitutional institutions that renew cohesion without frontier conquest.',
    advisoryStyle:
      'Probant when diagnosing institutional aging, fiscal strain, social fragmentation, or long-term state resilience.',
    fallbackKeywords: [
      'cohesion', 'empire', 'debt', 'tax', 'decline', 'solidarity',
      'border', 'dynasty', 'luxury', 'corruption', 'state', 'history',
    ],
  },
  {
    id: 'michel_foucault',
    name: 'Michel Foucault',
    lifespan: '1926–1984',
    discipline: 'Polymath',
    disciplineId: 'polymath',
    isPolymath: true,
    wikiSlug: 'Michel_Foucault',
    portrait: '/portraits/michel_foucault.jpg',
    summary:
      'Showed how each historical era defines what counts as "truth" (epistemes) and mapped how power, discourse, surveillance, and institutions shape human behavior.',
    polymathNote: {
      philosophicalEpistemological:
        'Showed how each historical era defines what counts as "truth" (epistemes & regimes of truth).',
      politicalAnthropological:
        'Mapped how power, disciplinary institutions, surveillance, and norms shape human behavior and society (biopower).',
    },
    majorWorks: ['Discipline and Punish', 'The Order of Things', 'The History of Sexuality'],
    keyConcepts: [
      'Power/Knowledge & Regimes of Truth',
      'Panopticism & Surveillance',
      'Biopower (Governing Populations & Bodies)',
      'Epistemes (Hidden Rules of Knowledge)',
      'Normalization & Exclusion',
    ],
    worldviewLens:
      'Traces how technical classifications, AI moderation, health mandates, algorithmic scoring, and security standards quietly produce "normal" vs. "deviant" subjects—treating knowledge and bureaucratic care as micro-physics of power.',
    blindSpotTriggers:
      'Genuine grassroots voluntary coordination, objective scientific constraints immune to discourse, or sudden kinetic/economic crises where brute scarcity matters more than subtle norms.',
    advisoryStyle:
      'Probant when analyzing surveillance tech, AI governance, medical/regulatory classification, content moderation, or subtle institutional power.',
    fallbackKeywords: [
      'surveillance', 'ai', 'data', 'regulation', 'moderation', 'health',
      'privacy', 'control', 'algorithm', 'prison', 'border', 'norm', 'power',
    ],
  },
];

export const THINKER_MAP = Object.fromEntries(THINKERS.map((t) => [t.id, t]));

export function getThinkerById(id) {
  return THINKER_MAP[id] || null;
}

export function getPublicThinkerRoster() {
  return THINKERS.map((t) => ({
    id: t.id,
    name: t.name,
    lifespan: t.lifespan,
    discipline: t.discipline,
    disciplineId: t.disciplineId,
    isPolymath: t.isPolymath,
    portrait: t.portrait,
    summary: t.summary,
    polymathNote: t.polymathNote || null,
    majorWorks: t.majorWorks,
    keyConcepts: t.keyConcepts,
  }));
}
