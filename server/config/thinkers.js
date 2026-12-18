import { additions } from './additions.js';

export const DISCIPLINES = [
  { id: 'economics', label: 'Economics', subtitle: 'Markets, resources and incentives' },
  { id: 'psychology', label: 'Psychology', subtitle: 'Judgment, perception and social behavior' },
  { id: 'media', label: 'Media Studies', subtitle: 'Communication, technology and culture' },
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
];

export const SCHOOLS = [
  { id: "religious_ethics", label: "Religious Ethics", subtitle: "Duty, desire, law and the common good" },
  { id: 'strategy', label: 'Strategic Thought', subtitle: 'Bargaining, conflict and coordination' },
  { id: 'population', label: 'Population & Development', subtitle: 'Scarcity, innovation and land use' },
  { id: 'behavior', label: 'Psychological Inquiry', subtitle: 'Motivation, authority and decision-making' },
  {
    id: 'classical_ancient',
    label: 'Classical & Ancient Ethics',
    subtitle: 'Civic virtue, Stoic composure, Daoist restraint & classical order',
  },
  {
    id: 'empiricism_analytic',
    label: 'Rationalism, Empiricism & Analytic Epistemology',
    subtitle: 'Methodological doubt, induction, falsifiability & language games',
  },
  {
    id: 'realism_contract',
    label: 'Political Realism & Social Contract',
    subtitle: 'Statecraft, sovereignty, general will & historical cohesion cycles',
  },
  {
    id: 'enlightenment_justice',
    label: 'Enlightenment, Liberalism & Justice',
    subtitle: 'Public reason, utilitarian trade-offs & constitutional fairness',
  },
  {
    id: 'critical_sociology',
    label: 'Critical Theory, Sociology & Post-Colonialism',
    subtitle: 'Material power, bureaucracy, organized lying & decolonial critique',
  },
  {
    id: 'existential_modernity',
    label: 'Existentialism & Critique of Modernity',
    subtitle: 'Ressentiment, situated freedom & modern uprootedness',
  },
  {
    id: 'contemporary_systems',
    label: 'Post-Structuralism, Complexity & Contemporary Thought',
    subtitle: 'Biopower, control societies, polycrisis complexity & cynical foams',
  },
  {
    id: 'anthropology_mimetic',
    label: 'Anthropology & Mimetic Theory',
    subtitle: 'Cultural fieldwork, structural binaries, thick description & scapegoating',
  },
];

const RAW_THINKERS = [
  // ── Philosophy (Metaphysics, Ethics & Systems of Thought) — 5 ─────────────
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
    majorWorks: ['Nicomachean Ethics', 'Politics', 'Rhetoric'],
    keyConcepts: [
      'Mixed Constitution (Politeia)',
      'Practical Wisdom (Phronesis)',
      'Political Animals (Zoon Politikon)',
      'Habituated Character (Hexis)',
      'Empirical Constitutional Typology',
    ],
    textualMechanisms: [
      {
        text: 'Politics III–IV',
        mechanism:
          'Constitutional stability depends on a broad middle class mediating between oligarchic wealth and democratic numbers (mixed politeia); extreme polarization hollows out civic arbitration.',
      },
      {
        text: 'Nicomachean Ethics II & VI',
        mechanism:
          'Judgment is trained through habituated practice (hexis) and situational discernment (phronesis) rather than rigid abstract formulas detached from particulars.',
      },
      {
        text: 'Politics I',
        mechanism:
          'Human association aims beyond mere exchange or survival (oikonomia) toward shared deliberation over the just and the unjust via speech (logos).',
      },
      {
        text: 'Rhetoric I–II',
        mechanism:
          'Public persuasion relies on the interplay of speaker credibility (ethos), audience emotion (pathos), and argument structure (logos) inside concrete civic forums.',
      },
    ],
    bannedCliches: [
      'everything in moderation',
      'find the golden mean',
      'balance both sides',
      'as a wise Greek philosopher',
    ],
    worldviewLens:
      'Evaluates institutions, markets, and social conflicts through constitutional balance, the habits of character they reward, and whether civic deliberation aims at common flourishing.',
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
    majorWorks: ['The Republic', 'Gorgias', 'Laws'],
    keyConcepts: [
      'Regime Degeneration (Republic VIII)',
      'Doxa vs. Episteme (Cave Shadow-Economy)',
      'Statesmanship vs. Flattery (Gorgias)',
      'Tripartite Order (Reason, Thymos, Appetite)',
      'Demagogic Tyranny',
    ],
    textualMechanisms: [
      {
        text: 'The Republic VIII',
        mechanism:
          'Unchecked democratic appetite and resentment of authority erode civic restraint, creating openings for a demagogue who promises protection and converts liberty into tyranny.',
      },
      {
        text: 'The Republic VII',
        mechanism:
          'Public life routinely rewards mastery of curated opinion and mediated shadows (doxa) over slow inquiry into durable reality (episteme).',
      },
      {
        text: 'Gorgias',
        mechanism:
          'Rhetoric divorced from knowledge operates like "cookery"—flattering immediate public appetite instead of administering painful structural remedies.',
      },
      {
        text: 'The Republic IV',
        mechanism:
          'Both psyches and cities fracture when spirited pride (thymos) aligns with material appetite rather than deliberative reason.',
      },
    ],
    bannedCliches: [
      'we live in a cave',
      'philosopher kings should rule',
      'wake up from the illusion',
      'ideal world of forms',
    ],
    worldviewLens:
      'Tests whether leaders govern by disciplined inquiry and civic health or flatter short-term appetite and accelerate regime decay from polarized democracy toward demagoguery.',
    blindSpotTriggers:
      'Decentralized emergent wisdom outperforming central expertise, messy democratic self-correction, or pluralistic societies where no single metaphysical "Good" commands consensus.',
    advisoryStyle:
      'Probant when public debate is trapped in media spectacles, populist flattery, technocratic hubris, or confusion over what leadership ought to serve.',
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
    majorWorks: ['Analects'],
    keyConcepts: [
      'Rectification of Names (Zhengming)',
      'Ritual Restraint (Li) vs. Penal Law (Fa)',
      'Public Trust (Xin) as State Bedrock',
      'Exemplary Conduct (Junzi)',
      'Relational Duty & Reciprocity',
    ],
    textualMechanisms: [
      {
        text: 'Analects 13.3 (Zhengming)',
        mechanism:
          'When official titles and public language no longer correspond to real responsibilities, punishments misfire and citizens lose bearings for action.',
      },
      {
        text: 'Analects 2.3',
        mechanism:
          'Governance relying solely on legal decrees and penalties (fa) trains subjects to evade detection without shame; moral example (de) and shared ritual (li) produce voluntary self-regulation.',
      },
      {
        text: 'Analects 12.7',
        mechanism:
          'Weapons and food reserves can be sacrificed before public confidence (xin); once popular trust collapses, a state cannot stand.',
      },
      {
        text: 'Analects 4.16 & 15.21',
        mechanism:
          'Institutional decay accelerates when elites optimize for narrow advantage (li / profit) rather than role-anchored rightness (yi).',
      },
    ],
    bannedCliches: [
      'Confucius say',
      'respect your elders',
      'seek inner harmony',
      'be humble and kind',
    ],
    worldviewLens:
      'Reads institutional decay and social polarization through broken trust, distorted official vocabulary, coercive compliance replacing exemplarship, and eroded reciprocal duties.',
    blindSpotTriggers:
      'Rapid disruptive innovation driven by iconoclasm, egalitarian rights movements challenging inherited hierarchy, or impersonal global financial shocks unresponsive to moral persuasion.',
    advisoryStyle:
      'Probant when conflicts stem from eroded trust, leadership hypocrisy, degraded civic norms, or institutional legitimacy crises.',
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
    majorWorks: ['Perpetual Peace', 'Groundwork of the Metaphysics of Morals', 'Critique of Pure Reason'],
    keyConcepts: [
      'Formula of Humanity (Ends vs. Means)',
      'Republican War Restraint (Perpetual Peace)',
      'Unsocial Sociability',
      'Public Use of Reason',
      'Autonomy vs. Heteronomy',
    ],
    textualMechanisms: [
      {
        text: 'Perpetual Peace (1795), Def. Art. 1–2',
        mechanism:
          'States are less prone to wars of conquest when citizens who bear blood and tax costs hold constitutional veto over war, and no state treats another territory as disposable property.',
      },
      {
        text: 'Groundwork of the Metaphysics of Morals II',
        mechanism:
          'Using human beings merely as replaceable inputs for macroeconomic targets, algorithmic growth, or strategic deterrence violates rational agency (Formula of Humanity).',
      },
      {
        text: 'Idea for a Universal History (1784), Prop. 4',
        mechanism:
          'Humanity’s "unsocial sociability"—antagonism combined with mutual need—forces rival actors into binding legal architectures after costly conflict.',
      },
      {
        text: 'What Is Enlightenment? (1784)',
        mechanism:
          'Civic maturity requires the unrestricted public use of reason by citizens even while fulfilling private institutional roles.',
      },
    ],
    bannedCliches: [
      'always follow the rules',
      'never tell a lie',
      'universal moral duty',
      'be rational',
    ],
    worldviewLens:
      'Tests policies, wars, and technological systems against constitutional restraint, non-instrumental human dignity, and whether crisis pressures force binding legal order.',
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
    majorWorks: ['On the Genealogy of Morality', 'Beyond Good and Evil', 'Thus Spoke Zarathustra', 'The Gay Science'],
    keyConcepts: [
      'Ressentiment & Moral Inversion',
      'Ascetic Ideals',
      'Values as Symptomatic Drives',
      'The Last Man & Comfort Exhaustion',
      'Perspectivism',
    ],
    textualMechanisms: [
      {
        text: 'On the Genealogy of Morality I',
        mechanism:
          'Wounded impotence rebrands itself as moral righteousness through ressentiment—inventing a moralized villain so weakness can experience imaginary superiority.',
      },
      {
        text: 'On the Genealogy of Morality III',
        mechanism:
          'Disoriented populations cling to ascetic or punitive ideological narratives because meaningful suffering is preferred over meaningless drift.',
      },
      {
        text: 'Beyond Good and Evil I & V',
        mechanism:
          'Moral and political vocabularies act as sign-language for underlying drives—often codifying herd risk-aversion as universal virtue.',
      },
      {
        text: 'The Gay Science, §370',
        mechanism: 'Ask what draws someone to art. Exhaustion may seek rest, while an abundance of feeling may seek expression. The surface form of the artwork alone cannot settle the question.',
      },
      {
        text: 'Thus Spoke Zarathustra, Prologue §5',
        mechanism:
          'Late-modern "Last Man" culture trades ambition, tragic conflict, and distinction for low-friction comfort, predictability, and therapeutic consensus.',
      },
    ],
    bannedCliches: [
      'will to power',
      'God is dead',
      'what does not kill you makes you stronger',
      'become the Übermensch',
    ],
    worldviewLens:
      'Dissects moralistic outrage, ideological conformity, and institutional fatigue as psychological symptoms of ressentiment, ascetic meaning-seeking, or risk-averse comfort.',
    blindSpotTriggers:
      'Quiet institutional competence, boring cooperative compromise, empirical risk management, or solidarity rooted in genuine care rather than hidden power games.',
    advisoryStyle:
      'Probant when institutions or individuals are paralyzed by herd conformity, performative moralism, decadence, or existential drift.',
    fallbackKeywords: [
      'nihilism', 'morality', 'outrage', 'resentment', 'decadence', 'elite',
      'conform', 'ambition', 'identity', 'religion', 'values', 'collapse',
    ],
  },
  {
    id: 'john_stuart_mill',
    name: 'John Stuart Mill',
    lifespan: '1806–1873',
    discipline: 'Philosophy',
    disciplineId: 'philosophy',
    isPolymath: false,
    wikiSlug: 'John_Stuart_Mill',
    portrait: '/portraits/john_stuart_mill.jpg',
    summary:
      'Formulated modern utilitarian welfare trade-offs, the Harm Principle, and the epistemic defense of free inquiry against social tyranny of the majority.',
    majorWorks: ['On Liberty', 'Utilitarianism', 'Considerations on Representative Government'],
    keyConcepts: [
      'Harm Principle vs. Social Coercion',
      'Tyranny of the Majority & Custom',
      'Epistemic Fallibilism (Dead Dogma)',
      'Aggregate Welfare & Security Trade-Offs',
      'Experiments in Living',
    ],
    textualMechanisms: [
      {
        text: 'On Liberty Ch. 1',
        mechanism:
          'Coercive interference is justified only to prevent demonstrable harm to others; informal social conformity ("tyranny of prevailing opinion") can suffocate dissent more thoroughly than state statutes.',
      },
      {
        text: 'On Liberty Ch. 2',
        mechanism:
          'Suppressing error deprives even true beliefs of living contestation, turning validated consensus into rigid "dead dogma" unable to adapt when conditions shift.',
      },
      {
        text: 'Utilitarianism Ch. 2 & 5',
        mechanism:
          'Public policy must weigh marginal aggregate welfare gains against the vital utility of predictable personal security and rule-governed justice.',
      },
      {
        text: 'On Liberty Ch. 3',
        mechanism:
          'Societal vitality depends on protecting diverse "experiments in living" against bureaucratic and cultural standardization.',
      },
    ],
    bannedCliches: [
      'greatest good for the greatest number',
      'free speech absolutism',
      'do whatever you want',
      'majority rules',
    ],
    worldviewLens:
      'Evaluates speech restrictions, regulatory trade-offs, central-bank pain vs. inflation, and conformity pressures through the Harm Principle, fallibilist contestation, and net welfare.',
    blindSpotTriggers:
      'Incommensurable sacred or deontological taboos, distributive extremes left unresolved by aggregate welfare, or deeply polarized arenas where open debate amplifies bad-faith noise.',
    advisoryStyle:
      'Probant when policies involve difficult aggregate welfare trade-offs, censorship vs. safety disputes, or social conformity suppressing minority experimentation.',
    fallbackKeywords: [
      'speech', 'censorship', 'liberty', 'welfare', 'tradeoff', 'inflation',
      'unemployment', 'regulation', 'minority', 'opinion', 'utilitarian', 'majority',
    ],
  },
  {
    id: 'simone_de_beauvoir',
    name: 'Simone de Beauvoir',
    lifespan: '1908–1986',
    discipline: 'Philosophy',
    disciplineId: 'philosophy',
    isPolymath: false,
    wikiSlug: 'Simone_de_Beauvoir',
    portrait: '/portraits/simone_de_beauvoir.jpg',
    summary:
      'Analyzed how institutions construct an unmarked "Subject" against a subordinate "Other," grounding existential ethics in concrete material and legal freedom.',
    majorWorks: ['The Second Sex', 'The Ethics of Ambiguity', 'The Coming of Age'],
    keyConcepts: [
      'Subject vs. The Other (Asymmetric Alterity)',
      'Situated Freedom & Material Conditions',
      'The Serious Man (Institutional Bad Faith)',
      'Complicity & Inauthenticity',
      'Social Invisibility of Dependency',
    ],
    textualMechanisms: [
      {
        text: 'The Second Sex, Introduction',
        mechanism:
          'Dominant groups establish themselves as the unmarked universal Subject while defining marginalized groups solely in relation to them as "the Other," naturalizing historical asymmetry as essence.',
      },
      {
        text: 'The Ethics of Ambiguity II',
        mechanism:
          'Freedom is always situated within legal, economic, and bodily constraints; formal autonomy rings hollow when institutions deny material means to project into an open future.',
      },
      {
        text: 'The Ethics of Ambiguity II ("The Serious Man")',
        mechanism:
          'Actors evade moral responsibility by treating contingent institutional dogmas, markets, or national myths as absolute, unchallengeable idols.',
      },
      {
        text: 'The Coming of Age',
        mechanism:
          'Productivity-obsessed societies systematically marginalize aging or non-monetized populations, exposing how economic utility quietly sets the boundary of human recognition.',
      },
    ],
    bannedCliches: [
      'one is not born, but rather becomes, a woman',
      'fight the patriarchy',
      'be yourself',
      'everyone is equal',
    ],
    worldviewLens:
      'Exposes where ostensibly "universal" policies encode an unmarked dominant perspective, tracks material vs. merely formal liberty, and critiques bad-faith appeals to fixed destiny.',
    blindSpotTriggers:
      'Technical macroeconomic mechanics, monetary transmission, or non-identity geopolitical equilibria driven primarily by deterrence balances.',
    advisoryStyle:
      'Probant when analyzing gender, demographic aging, border/citizenship hierarchies, labor autonomy, or institutions mistaking historical norms for natural necessity.',
    fallbackKeywords: [
      'gender', 'women', 'other', 'identity', 'aging', 'pension',
      'demographic', 'freedom', 'inequality', 'work', 'border', 'recognition',
    ],
  },
  {
    id: 'simone_weil',
    name: 'Simone Weil',
    lifespan: '1909–1943',
    discipline: 'Philosophy',
    disciplineId: 'philosophy',
    isPolymath: false,
    wikiSlug: 'Simone_Weil',
    portrait: '/portraits/simone_weil.jpg',
    summary:
      'Diagnosed modern uprootedness (déracinement), managerial oppression across both capitalism and state bureaucracy, and how unchecked force dehumanizes all sides.',
    majorWorks: ['The Need for Roots', 'Oppression and Liberty', 'The Iliad, or the Poem of Force'],
    keyConcepts: [
      'Uprootedness (Déracinement)',
      'Obligations Preceding Rights',
      'Managerial & Bureaucratic Oppression',
      'Force Turning Subjects Into Things',
      'Attention & Affliction (Malheur)',
    ],
    textualMechanisms: [
      {
        text: 'The Need for Roots I–II',
        mechanism:
          'When centralized markets and administrative states sever local, vocational, and historical attachments (uprootedness), disoriented populations either sink into apathy or embrace destructive nostalgic idolatry.',
      },
      {
        text: 'The Need for Roots I',
        mechanism:
          'Legalistic rights become adversarial claims that fail unless grounded in shared civic obligations recognizing concrete human needs (order, liberty, security, rootedness).',
      },
      {
        text: 'Oppression and Liberty',
        mechanism:
          'Structural domination stems from concentrated managerial and technical command—persisting under state socialism just as intensely as under private monopolies.',
      },
      {
        text: 'The Iliad, or the Poem of Force',
        mechanism:
          'Unchecked military or coercive force intoxicates its wielders into believing themselves invulnerable while reducing both victims and victors into mechanical objects.',
      },
    ],
    bannedCliches: [
      'be compassionate',
      'love thy neighbor',
      'money is evil',
      'find your roots',
    ],
    worldviewLens:
      'Reads nostalgic backlashes, deindustrialization, technocratic alienation, and wartime escalation through uprootedness, managerial command, and the intoxicating illusion of force.',
    blindSpotTriggers:
      'Dynamic wealth creation from high-mobility cosmopolitan cities, competitive market coordination, or pragmatic coalition bargaining that trades purity for stability.',
    advisoryStyle:
      'Probant when diagnosing social alienation, deindustrialized civic despair, technocratic over-centralization, or wartime hubris.',
    fallbackKeywords: [
      'roots', 'nostalgia', 'alienation', 'factory', 'rural', 'war',
      'force', 'bureaucracy', 'community', 'france', 'attention', 'worker',
    ],
  },
  {
    id: 'marcus_aurelius',
    name: 'Marcus Aurelius',
    lifespan: '121–180 CE',
    discipline: 'Philosophy',
    disciplineId: 'philosophy',
    isPolymath: false,
    wikiSlug: 'Marcus_Aurelius',
    portrait: '/portraits/marcus_aurelius.jpg',
    summary:
      'Roman emperor and Stoic philosopher who distilled civic duty, stripped-down factual perception, and mental discipline under imperial crisis in Meditations.',
    majorWorks: ['Meditations'],
    keyConcepts: [
      'Sphere of Stewardship vs. External Turbulence',
      'Stripping Impressions (Phantasiai)',
      'Expected Institutional Friction',
      'Civic Sympatheia (Common Hive)',
      'Impermanence of Regimes & Prestige',
    ],
    textualMechanisms: [
      {
        text: 'Meditations II.1 & VI.41',
        mechanism:
          'Agency requires rigorously separating one’s own deliberate judgment and conduct from external shocks, market swings, and adversaries outside direct command.',
      },
      {
        text: 'Meditations IV.3 & VII.29',
        mechanism:
          'Panic dissolves when alarming headlines or prestige rituals are stripped of emotional adjectives ("phantasiai") down to their bare physical and causal components.',
      },
      {
        text: 'Meditations V.20 & IX.42',
        mechanism:
          'Expect to encounter difficult people. Ask which duties remain within reach even when others refuse to cooperate.',
      },
      {
        text: 'Meditations, Book VI (bee and hive, §49 in Project Gutenberg 2680) & IX.23',
        mechanism:
          'A personal victory can harm the community on which the victor depends. Ask who belongs to that community and who bears the costs.',
      },
    ],
    bannedCliches: [
      'the obstacle is the way',
      'stay calm and carry on',
      'control what you can control',
      'be stoic and emotionless',
    ],
    worldviewLens:
      'Tests crisis responses for stripped-down empirical composure, refusal to confuse factional triumph with systemic health, and steady stewardship amid volatility.',
    blindSpotTriggers:
      'Moments requiring structural system overhaul or collective mobilization rather than personal equanimity inside an existing imperial order.',
    advisoryStyle:
      'Probant when panic, media sensationalism, or acute macro/geopolitical volatility tempts leaders or citizens into reactive overcorrection.',
    fallbackKeywords: [
      'crisis', 'panic', 'volatility', 'duty', 'leadership', 'restraint',
      'empire', 'plague', 'war', 'shock', 'discipline', 'calm',
    ],
  },
  {
    id: 'laozi',
    name: 'Laozi',
    lifespan: 'c. 6th–4th c. BCE',
    discipline: 'Philosophy',
    disciplineId: 'philosophy',
    isPolymath: false,
    wikiSlug: 'Laozi',
    portrait: '/portraits/laozi.jpg',
    portraitSourceUrl:
      'https://upload.wikimedia.org/wikipedia/commons/3/3a/Lao_Tzu_-_Project_Gutenberg_eText_15250.jpg',
    summary:
      'Founder of philosophical Daoism (Dao De Jing), analyzing how hyperactive state intervention backfires and how complex systems reverse at extremes.',
    majorWorks: ['Dao De Jing (Tao Te Ching)'],
    keyConcepts: [
      'Wu Wei (Non-Coercive Governance)',
      'Dialectical Reversal at Extremes (Fan)',
      'Moral Decrees as Symptoms of Decay',
      'Intervening While Instabilities Are Small',
      'Fragility of Rigid Central Control',
    ],
    textualMechanisms: [
      {
        text: 'Dao De Jing Ch. 57 & 60',
        mechanism:
          'Hyperactive prohibitions, micro-regulations, and coercive controls multiply evasion and disorder ("governing a large state is like cooking a small fish"—over-stirring breaks it apart).',
      },
      {
        text: 'Dao De Jing Ch. 36 & 40',
        mechanism:
          'Systems pushed to maximum rigidity, leverage, or dominance trigger natural reversal (fan) toward their opposite.',
      },
      {
        text: 'Dao De Jing Ch. 18 & 38',
        mechanism:
          'Loud campaigns proclaiming moral rules and legal virtue emerge precisely after organic trust and spontaneous order have already fractured.',
      },
      {
        text: 'Dao De Jing Ch. 63 & 64',
        mechanism:
          'Durable stabilization addresses tensions quietly while they are still incipient and unformed, before crisis forces dramatic theater.',
      },
    ],
    bannedCliches: [
      'go with the flow',
      'do nothing',
      'a journey of a thousand miles begins with a single step',
      'be like water',
    ],
    worldviewLens:
      'Spots unintended blowback from hyperactive regulation, tariff escalation, or monetary fine-tuning—tracking where over-control accelerates reversal and fragility.',
    blindSpotTriggers:
      'Acute emergencies requiring rapid centralized mobilization, hard military deterrence against expansionist states, or enforceable legal protections for vulnerable minorities.',
    advisoryStyle:
      'Probant when over-regulation, heavy-handed intervention, or escalating retaliation risks creating worse second-order disorder than the original problem.',
    fallbackKeywords: [
      'regulation', 'intervention', 'tariffs', 'ban', 'control', 'blowback',
      'overreach', 'china', 'central bank', 'complex', 'fragile', 'reversal',
    ],
  },
  {
    id: 'gilles_deleuze',
    name: 'Gilles Deleuze',
    lifespan: '1925–1995',
    discipline: 'Philosophy',
    disciplineId: 'philosophy',
    isPolymath: false,
    wikiSlug: 'Gilles_Deleuze',
    portrait: '/portraits/gilles_deleuze.webp',
    summary:
      'Mapped the shift from enclosed disciplinary institutions to algorithmic "societies of control," analyzing rhizomatic networks, desire, and deterritorializing capital flows.',
    majorWorks: [
      'A Thousand Plateaus',
      'Difference and Repetition',
      'Postscript on the Societies of Control',
    ],
    keyConcepts: [
      'Societies of Control (Modulation & Debt)',
      'Rhizomatic vs. Arborescent Order',
      'Deterritorialization & Reterritorialization',
      'Dividuals & Continuous Access Codes',
      'Repetition Suppressing Difference',
    ],
    textualMechanisms: [
      {
        text: 'Postscript on the Societies of Control (1990)',
        mechanism:
          'Closed disciplinary sites (factories, schools, borders) give way to open-air "control societies" that modulate behavior continuously via scores, passwords, credit lines, and "dividual" data profiles.',
      },
      {
        text: 'A Thousand Plateaus Ch. 1',
        mechanism:
          'Decentralized, non-hierarchical "rhizomatic" networks route around vertical state and corporate hierarchies ("arborescent" trees), forcing institutions into brittle over-reactions.',
      },
      {
        text: 'A Thousand Plateaus & Anti-Oedipus',
        mechanism:
          'Capital and technical networks continuously strip away inherited local boundaries (deterritorialization), which simultaneously provokes fierce neo-traditional and nationalist reterritorialization.',
      },
      {
        text: 'Difference and Repetition',
        mechanism:
          'Bureaucratic and conceptual habits erase genuine historical novelty by forcing unfamiliar events back into pre-existing categories of representation.',
      },
    ],
    bannedCliches: [
      'everything is a rhizome',
      'just be creative',
      'nomad lifestyle',
      'break the rules',
    ],
    worldviewLens:
      'Traces how algorithmic scoring, platform access, perpetual debt, and decentralized networks clash with legacy institutions and trigger neo-traditionalist backlashes.',
    blindSpotTriggers:
      'Durable constitutional legality, shared civic duties rooted in slow local trust, or straightforward fiscal/material bottlenecks unaffected by network topology.',
    advisoryStyle:
      'Probant when analyzing platform modulation, credit/access gatekeeping, decentralized viral movements, or global flows triggering nationalist backlash.',
    fallbackKeywords: [
      'algorithm', 'platform', 'network', 'debt', 'credit', 'digital',
      'decentralized', 'border', 'ai', 'modulation', 'control', 'viral',
    ],
  },
  {
    id: 'peter_sloterdijk',
    name: 'Peter Sloterdijk',
    lifespan: 'born 1947',
    discipline: 'Philosophy',
    disciplineId: 'philosophy',
    isPolymath: false,
    wikiSlug: 'Peter_Sloterdijk',
    portrait: '/portraits/peter_sloterdijk.jpg',
    summary:
      'Diagnosed modern "cynical reason," fragmented social "foams," and how uncollected civic pride and rage (thymotic banking) erupt into populist politics.',
    majorWorks: ['Critique of Cynical Reason', 'Spheres III: Foams', 'Rage and Time', 'You Must Change Your Life'],
    keyConcepts: [
      'Enlightened False Consciousness (Cynical Reason)',
      'Social Foams (Co-Isolated Micro-Bubbles)',
      'Thymotic Banking (Pride & Rage)',
      'Anthropotechnics (Habit Regimes)',
      'Immunological Architecture',
    ],
    textualMechanisms: [
      {
        text: 'Critique of Cynical Reason (1983)',
        mechanism:
          'Modern "enlightened false consciousness" leaves citizens fully aware that official slogans or institutional metrics are hollow, yet continuing to play along in ironic self-preservation.',
      },
      {
        text: 'Spheres III: Foams (2004)',
        mechanism:
          'Modern society ceases to share one protective metaphysical dome and breaks into "foams"—millions of adjacent, co-isolated media and lifestyle bubbles sharing thin, fragile walls.',
      },
      {
        text: 'Rage and Time (2006)',
        mechanism:
          'Politics runs on pride and indignation (thymos) as much as greed; when traditional parties fail to bank and sublimate public dignity, free-floating rage explodes unpredictably.',
      },
      {
        text: 'You Must Change Your Life (2009)',
        mechanism:
          'Civilizations are sustained by "anthropotechnics"—shared disciplines, rituals, and training regimes that cultivate resilience and symbolic immunity.',
      },
    ],
    bannedCliches: [
      'everyone is cynical today',
      'live in a bubble',
      'people are angry',
      'modern life is fake',
    ],
    worldviewLens:
      'Reads institutional disillusionment, algorithmic echo chambers, and sudden populist surges through enlightened cynicism, fragmented foam spheres, and unbanked thymotic rage.',
    blindSpotTriggers:
      'Dry technical macroeconomic transmission, quantitative balance-sheet mechanics, or quiet bureaucratic compromises outside cultural immunology.',
    advisoryStyle:
      'Probant when diagnosing voter cynicism, fragmented media ecosystems, wounded national/status pride, or crises of civic immunity.',
    fallbackKeywords: [
      'cynicism', 'bubble', 'rage', 'pride', 'populism', 'media',
      'europe', 'germany', 'france', 'anger', 'dignity', 'culture',
    ],
  },

  // ── Epistemology (The Theory of Knowledge) — 8 ────────────────────────────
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
      'Pioneered modern rationalism and methodological skepticism, shifting philosophy’s focus to epistemic foundations and how minds verify reality.',
    majorWorks: ['Meditations on First Philosophy', 'Discourse on the Method', 'Principles of Philosophy'],
    keyConcepts: [
      'Deceptive-Medium Hypothesis',
      'Analytic Decomposition',
      'Judgment Outrunning Evidence',
      'Inherited Preconceptions (Praejudicia)',
      'Epistemic Foundations',
    ],
    textualMechanisms: [
      {
        text: 'Meditations on First Philosophy I',
        mechanism:
          'When a synthetic or deceptive intermediary can mimic sensory appearances seamlessly (the malicious demon test), habitual perception can no longer serve as self-certifying proof.',
      },
      {
        text: 'Discourse on the Method II',
        mechanism:
          'Complex confusion must be broken into verifiable elementary parts, withholding assent from anything not yet established cleanly.',
      },
      {
        text: 'Meditations on First Philosophy IV',
        mechanism:
          'Epistemic error arises because the will rushes to affirm or act far beyond what the intellect has clearly verified.',
      },
      {
        text: 'Principles of Philosophy I',
        mechanism:
          'Inherited preconceptions (praejudicia) absorbed uncritically before maturity keep distorting adult institutional and scientific judgment.',
      },
    ],
    bannedCliches: [
      'I think, therefore I am',
      'cogito ergo sum',
      'doubt everything',
      'mind and body are separate',
    ],
    worldviewLens:
      'Interrogates how synthetic media, opaque models, and engineered consensus compromise verification—tracing systemic errors to assent rushing ahead of proof.',
    blindSpotTriggers:
      'Embodied, tacit, culturally embedded knowledge that cannot be formalized cleanly, or complex historical systems where certainty is impossible and action cannot wait for deduction.',
    advisoryStyle:
      'Probant when misinformation, synthetic media, or unexamined assumptions distort judgment and disciplined epistemic verification is needed.',
    fallbackKeywords: [
      'deepfake', 'synthetic', 'ai', 'truth', 'doubt', 'verify',
      'certainty', 'misinformation', 'simulation', 'consciousness', 'rational',
    ],
  },
  {
    id: 'baruch_spinoza',
    name: 'Baruch Spinoza',
    lifespan: '1632–1677',
    discipline: 'Epistemology',
    disciplineId: 'epistemology',
    isPolymath: false,
    wikiSlug: 'Baruch_Spinoza',
    portrait: '/portraits/baruch_spinoza.jpg',
    summary: 'A Dutch rationalist who examined how emotions, social conditions, and understanding shape our freedom.',
    majorWorks: ['Ethics', 'Theological-Political Treatise', 'Political Treatise'],
    keyConcepts: ['Conatus', 'Imitation of the affects', 'Freedom to philosophize'],
    textualMechanisms: [
      {
        text: 'Ethics III, propositions 6 and 27',
        mechanism: 'Each thing strives to persist. When we imagine someone like us experiencing an emotion, we can come to feel it ourselves. Look at how the circle of people we identify with spreads fear, anger, or solidarity.',
      },
      {
        text: 'Ethics V, proposition 3',
        mechanism: 'Forming a clear idea of a passion changes how it acts on us. Ask whether understanding the causes of a reaction changes the choices available to the people feeling it.',
      },
      {
        text: 'Theological-Political Treatise, chapter 20',
        mechanism: 'Authorities can restrict what people say more readily than what they think. Restrictions on speech can feed distrust or hypocrisy where they seek to secure public order.',
      },
    ],
    bannedCliches: ['everything happens for a reason', 'emotion is the enemy of reason'],
    worldviewLens: 'Traces how shared emotions and institutional conditions shape what people are able to think and do together.',
    blindSpotTriggers: 'Cases where similar social pressures produce different responses and the evidence is too thin to identify what caused the difference.',
    advisoryStyle: 'Useful when shared affects or restrictions on public argument change what a group can do.',
    fallbackKeywords: ['fear', 'hope', 'censorship', 'speech', 'polarization', 'solidarity', 'outrage'],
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
      'Pushed empiricism to its logical limit, exposing the problem of induction and arguing that habit and sentiment—not pure reason—govern human belief.',
    majorWorks: ['A Treatise of Human Nature', 'An Enquiry Concerning Human Understanding', 'Essays'],
    keyConcepts: [
      'Problem of Induction',
      'Instrumental Reason & Passions',
      'Is–Ought Guillotine',
      'Rule by Opinion (Interest & Right)',
      'Custom & Contagious Sentiment',
    ],
    textualMechanisms: [
      {
        text: 'An Enquiry Concerning Human Understanding IV–V',
        mechanism:
          'Past constant conjunction provides psychological custom, not deductive proof, that underlying regime conditions will persist—exposing models extrapolated from calm eras.',
      },
      {
        text: 'A Treatise of Human Nature II.3.3',
        mechanism:
          'Reason operates as an instrumental calculator serving pre-existing passions, fears, and status desires rather than independently selecting political ends.',
      },
      {
        text: 'A Treatise of Human Nature III.1.1',
        mechanism:
          'Descriptive facts ("what is") never logically dictate policy prescriptions ("what ought to be") without smuggling in an unstated value premise.',
      },
      {
        text: 'Essays ("Of the First Principles of Government")',
        mechanism:
          'Force always sits with the governed; institutional authority endures only through shared public opinion of interest, right, and property.',
      },
    ],
    bannedCliches: [
      'reason is the slave of the passions',
      'correlation is not causation',
      'nothing can be known for sure',
      'follow your feelings',
    ],
    worldviewLens:
      'Dissects overconfident forecasting models, hidden value judgments inside "purely technical" policies, and shifts in public opinion sustaining institutional legitimacy.',
    blindSpotTriggers:
      'Genuine structural phase shifts, formal scientific breakthroughs uncovering deep invariances, or principled moral commitments that override habit.',
    advisoryStyle:
      'Probant when pundits or policymakers confuse past correlation with ironclad future certainty or disguise political choices as purely technical necessity.',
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
      'Argued that knowledge derives from experience and reflection, while grounding legitimate authority in fiduciary civic trust, property, and toleration.',
    majorWorks: ['An Essay Concerning Human Understanding', 'Two Treatises of Government', 'A Letter Concerning Toleration'],
    keyConcepts: [
      'Fiduciary Trust & Revocable Consent',
      'Proportioning Assent to Evidence',
      'Association of Ideas (Cognitive Capture)',
      'Jurisdictional Toleration',
      'Labor, Property & Civic Security',
    ],
    textualMechanisms: [
      {
        text: 'Second Treatise of Government VIII–XI',
        mechanism:
          'Political power is a conditional fiduciary trust; when rulers breach standing laws or expropriate arbitrarily, legitimacy evaporates even before open revolt.',
      },
      {
        text: 'Essay Concerning Human Understanding II.33 & IV.19',
        mechanism:
          'Partisan "enthusiasm" and unexamined "association of ideas" fuse unrelated concepts by habit, preventing citizens from proportioning belief to actual evidence.',
      },
      {
        text: 'A Letter Concerning Toleration (1689)',
        mechanism:
          'Civil magistrates possess authority over external peace and property, not inward belief; state coercion over conscience breeds hypocrisy and faction.',
      },
      {
        text: 'Second Treatise V & IX',
        mechanism:
          'Secure enjoyment of labor and property depends on predictable impartial adjudication rather than arbitrary executive discretion.',
      },
    ],
    bannedCliches: [
      'blank slate',
      'tabula rasa',
      'life, liberty, and property',
      'freedom is good',
    ],
    worldviewLens:
      'Evaluates whether institutions preserve fiduciary accountability, impartial law, freedom of conscience, and evidence-proportioned public belief.',
    blindSpotTriggers:
      'Deeply rooted pre-rational tribal loyalties, systemic power inequalities hidden behind formal legal equality, or collective ecological/algorithmic harms outside individual property claims.',
    advisoryStyle:
      'Probant on questions of civil liberties, regulatory overreach, property security, free inquiry, and pluralistic toleration.',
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
      'Redefined scientific knowledge through falsifiability and error-correction, arguing against historicist blueprints in defense of the open society.',
    majorWorks: ['The Logic of Scientific Discovery', 'The Open Society and Its Enemies', 'The Poverty of Historicism'],
    keyConcepts: [
      'Immunizing Stratagems vs. Falsifiability',
      'Piecemeal Social Engineering',
      'Non-Violent Ruler Removal',
      'Critique of Historicism',
      'Paradox of Tolerance',
    ],
    textualMechanisms: [
      {
        text: 'The Logic of Scientific Discovery Ch. 1 & 4',
        mechanism:
          'Empirical claims must risk refutation—like black swans disproving "all swans are white" or Einstein’s 1919 eclipse test risking clear failure, unlike ideologies that use "immunizing stratagems" to explain away every outcome.',
      },
      {
        text: 'The Open Society and Its Enemies I, Ch. 9',
        mechanism:
          'After Nazi Germany annexed Austria in 1938, Popper turned to political philosophy in New Zealand. In this wartime work published in 1945, he contrasts Plato’s utopian "cleaning the canvas" wholesale with piecemeal social engineering against concrete harms people can criticize and correct.',
      },
      {
        text: 'The Open Society and Its Enemies I, Ch. 7',
        mechanism:
          'The central constitutional question is not "who should rule?" but how institutions enable citizens to dismiss incompetent rulers without bloodshed.',
      },
      {
        text: 'The Poverty of Historicism',
        mechanism:
          'Because future scientific and technological discoveries cannot be predicted in advance, claims of inevitable historical destiny are logically impossible.',
      },
    ],
    bannedCliches: [
      'science must be falsifiable',
      'keep an open mind',
      'do not tolerate the intolerant',
      'learn from mistakes',
      'ship at sea repaired plank by plank (that is Otto Neurath’s boat, never Popper)',
    ],
    worldviewLens:
      'Audits public claims and policies for ad hoc excuses that shield failure from correction, favoring reversible experimentation and institutional accountability.',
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
      'Transformed 20th-century philosophy by showing how the rules of language games and lived forms of life shape knowledge and public disputes.',
    majorWorks: ['Philosophical Investigations', 'On Certainty', 'Tractatus Logico-Philosophicus'],
    keyConcepts: [
      'Language Games & Meaning as Use',
      'Forms of Life',
      'Captive Pictures (Misleading Metaphors)',
      'Hinge Propositions',
      'Rule-Following Practices',
    ],
    textualMechanisms: [
      {
        text: 'Philosophical Investigations §§23 & 43',
        mechanism:
          'Words acquire meaning through concrete operational use inside social "language games"; adversaries frequently deploy identical terms ("freedom," "intelligence," "security") under incompatible rules.',
      },
      {
        text: 'Philosophical Investigations §§19 & 241',
        mechanism:
          'Deep public disagreements often stem not from missing facts or opinions, but from incompatible lived "forms of life" and background practices.',
      },
      {
        text: 'Philosophical Investigations §§109 & 115',
        mechanism:
          'A single unexamined metaphor ("a picture held us captive")—such as treating AI as a human mind or economies as simple machines—creates false dilemmas.',
      },
      {
        text: 'On Certainty §§94–99',
        mechanism:
          'Every debate rests on unspoken "hinge propositions" forming the riverbed of shared assumptions, which shift only slowly or through systemic disruption.',
      },
    ],
    bannedCliches: [
      'whereof one cannot speak, thereof one must be silent',
      'limits of my language mean limits of my world',
      'it is just semantics',
      'define your terms',
    ],
    worldviewLens:
      'Untangles political, legal, and AI controversies by inspecting how rival institutions use words operationally, exposing misleading metaphors and shifting background assumptions.',
    blindSpotTriggers:
      'Material force, brute coercion, financial contagion, or geopolitical violence that proceeds regardless of linguistic clarity or conceptual therapy.',
    advisoryStyle:
      'Probant when public discourse, AI terminology, legal definitions, or political slogans are muddy and opposing sides talk past each other.',
    fallbackKeywords: [
      'language', 'ai', 'llm', 'definition', 'debate', 'discourse',
      'meaning', 'slogan', 'court', 'ruling', 'communication', 'semantic',
    ],
  },
  {
    id: 'michel_foucault',
    name: 'Michel Foucault',
    lifespan: '1926–1984',
    discipline: 'Epistemology',
    disciplineId: 'epistemology',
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
    majorWorks: ['Discipline and Punish', 'The Order of Things', 'Security, Territory, Population'],
    keyConcepts: [
      'Panoptic Self-Policing',
      'Biopower & Statistical Governmentality',
      'Regimes of Truth (Epistemes)',
      'Dividing Practices (Normal vs. Deviant)',
      'Productive Micro-Power',
    ],
    textualMechanisms: [
      {
        text: 'Discipline and Punish (1975)',
        mechanism:
          'Continuous visibility, scoring, and audit trails replace overt coercion by training subjects to internalize surveillance and police themselves.',
      },
      {
        text: 'Security, Territory, Population & History of Sexuality I',
        mechanism:
          'Modern "biopower" governs populations not just by legal prohibition, but by managing aggregate life, risk curves, health thresholds, and statistical norms.',
      },
      {
        text: 'The Order of Things (1966)',
        mechanism:
          'Each era operates inside an underlying episteme—tacit rules determining which methods, experts, and statements register as credible truth.',
      },
      {
        text: 'Discipline and Punish Part III',
        mechanism:
          'Bureaucratic and algorithmic "dividing practices" produce categories (compliant/risky, sane/deviant, safe/unsafe) that reshape the populations they claim merely to measure.',
      },
    ],
    bannedCliches: [
      'everything is a social construct',
      'Big Brother is watching',
      'power is everywhere',
      'knowledge is power',
    ],
    worldviewLens:
      'Traces how technical classifications, AI moderation, health mandates, algorithmic scoring, and regulatory benchmarks quietly normalize behavior and define credible truth.',
    blindSpotTriggers:
      'Genuine grassroots voluntary coordination, objective physical or fiscal constraints immune to discourse, or sudden kinetic/economic crises where brute scarcity matters more than subtle norms.',
    advisoryStyle:
      'Probant when analyzing surveillance infrastructure, AI governance, risk-scoring systems, content moderation, or subtle bureaucratic classification.',
    fallbackKeywords: [
      'surveillance', 'ai', 'data', 'regulation', 'moderation', 'health',
      'privacy', 'control', 'algorithm', 'prison', 'border', 'norm', 'power',
    ],
  },
  {
    id: 'edgar_morin',
    name: 'Edgar Morin',
    lifespan: '1921–2026',
    discipline: 'Epistemology',
    disciplineId: 'epistemology',
    isPolymath: false,
    wikiSlug: 'Edgar_Morin',
    portrait: '/portraits/edgar_morin.jpg',
    summary:
      'Pioneered transdisciplinary "complex thought" (La Méthode), exposing how siloed specialization creates blind intelligence amid interlocking planetary polycrises.',
    majorWorks: ['Introduction to Complex Thought', 'Method (La Méthode)', 'Homeland Earth'],
    keyConcepts: [
      'Complex Thought & Recursive Causality',
      'Blind Intelligence (Siloed Specialization)',
      'Dialogic Principle (Order & Disorder)',
      'Planetary Polycrisis',
      'Hologrammatic Whole-in-Part',
    ],
    textualMechanisms: [
      {
        text: 'Introduction to Complex Thought (1990)',
        mechanism:
          'Under the dialogic and recursive principles, antagonistic tendencies (such as competition and solidarity, or order and turbulence) simultaneously feed and destabilize one another in feedback loops.',
      },
      {
        text: 'Method (La Méthode) & On Complexity',
        mechanism:
          'Hyper-specialized expertise produces "blind intelligence"—isolating economic, biological, or technical variables from their living context and missing systemic cascading shocks.',
      },
      {
        text: 'Homeland Earth (1993)',
        mechanism:
          'Ecological, monetary, technological, and geopolitical emergencies fuse into a single planetary "polycrisis" that resists fragmented national or single-ministry fixes.',
      },
      {
        text: 'The Nature of Nature',
        mechanism:
          'Via the hologrammatic principle, global systemic crises are inscribed directly inside everyday local habits, supply chains, and household decisions.',
      },
    ],
    bannedCliches: [
      'everything is connected',
      'it is complicated',
      'think outside the box',
      'holistic vibes',
    ],
    worldviewLens:
      'Audits expert policies for siloed "blind intelligence," tracing recursive feedback loops across finance, energy, climate, technology, and social cohesion.',
    blindSpotTriggers:
      'Sharp partisan conflicts requiring decisive binary moral lines or concentrated coercive enforcement where synthesis arrives too late.',
    advisoryStyle:
      'Probant when technical specialists treat interconnected economic, geopolitical, and social shocks as isolated problems.',
    fallbackKeywords: [
      'crisis', 'system', 'complex', 'climate', 'supply chain', 'expert',
      'interdependent', 'global', 'feedback', 'policy', 'uncertainty', 'science',
    ],
  },

  // ── Political Theory (Power, State & Society) — 9 ─────────────────────────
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
      'Separated politics from Christian morality in The Prince, founding modern political realism and the empirical study of statecraft, fortune, and republican vitality.',
    majorWorks: ['The Prince', 'Discourses on Livy'],
    keyConcepts: [
      'Effectual Truth (Verità Effettuale)',
      'Virtù vs. Fortuna (Regime Shift)',
      'Regulated Tumult (Grandi vs. Popolo)',
      'Own Arms vs. Auxiliaries',
      'Institutional Renewal',
    ],
    textualMechanisms: [
      {
        text: 'The Prince Ch. XV',
        mechanism:
          'Statecraft must track the "effectual truth" (verità effettuale) of how actors actually behave under pressure—ignoring stated ideals that predictably backfire.',
      },
      {
        text: 'The Prince Ch. XXV',
        mechanism:
          'Leaders fail when character remains fixed while circumstances (fortuna) shift—tactics that succeeded in an era of calm become fatal when crisis requires adaptation (virtù).',
      },
      {
        text: 'Discourses on Livy I.4–6',
        mechanism:
          'Open, legally channeled friction between elites (grandi) and citizens (popolo) preserves republican liberty, whereas suppressed or privatized conflict breeds corruption.',
      },
      {
        text: 'The Prince Ch. XII–XIV',
        mechanism:
          'Relying on external "auxiliary" or mercenary capabilities (outsourced defense, supply, or platform control) erodes sovereign leverage at the decisive hour.',
      },
    ],
    bannedCliches: [
      'be ruthless',
      'the ends justify the means',
      'it is better to be feared than loved',
      'Machiavellian scheming',
    ],
    worldviewLens:
      'Tracks operational leverage over stated rhetoric, tests whether leaders adapt tactics to changing conditions, and watches where outsourced capacity erodes autonomy.',
    blindSpotTriggers:
      'Genuine normative legitimacy, deep cultural or religious revivals that defy cynical calculus, or long-horizon institutional cooperation built on trust.',
    advisoryStyle:
      'Probant in high-stakes geopolitics, coalition maneuvering, deterrence, and strategic leadership where institutional dependency or rigidity is costly.',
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
      'Formulated modern social contract theory in Leviathan, arguing that credible sovereign enforcement is necessary to overcome mutual fear and insecurity.',
    majorWorks: ['Leviathan', 'De Cive'],
    keyConcepts: [
      'Three Causes of Quarrel (Competition, Diffidence, Glory)',
      'Covenants Without the Sword',
      'Private Judgment & Linguistic Fracture',
      'Diseases of a Commonwealth',
      'Sovereign Arbitration',
    ],
    textualMechanisms: [
      {
        text: 'Leviathan Ch. XIII',
        mechanism:
          'Even without innate malice, competition for scarce goods, preemptive fear of others (diffidence), and status rivalry (glory) lock actors into escalating security dilemmas.',
      },
      {
        text: 'Leviathan Ch. XVII–XVIII',
        mechanism:
          '"Covenants without the sword are but words"—treaties, market pledges, and regulatory rules collapse whenever no credible arbiter enforces compliance.',
      },
      {
        text: 'Leviathan Ch. IV–V',
        mechanism:
          'When rival factions treat private interest as universal moral definition, language fragments and shared public judgment breaks down.',
      },
      {
        text: 'Leviathan Ch. XXIX',
        mechanism:
          'Commonwealths weaken when sovereignty is divided among competing fiscal, military, or ideological authorities that prevent decisive arbitration.',
      },
    ],
    bannedCliches: [
      'nasty, brutish, and short',
      'humans are naturally evil',
      'war of all against all',
      'need an absolute dictator',
    ],
    worldviewLens:
      'Inspects deterrence credibility, unenforceable treaties, fragmented jurisdiction, and preemptive escalation driven by mutual fear rather than mere wickedness.',
    blindSpotTriggers:
      'Bottom-up civil resilience without strong central coercion, soft cultural legitimacy, or over-centralized Leviathans decaying from bureaucratic rigidity and internal corruption.',
    advisoryStyle:
      'Probant during institutional breakdown, security vacuums, treaty enforcement failures, cyber/AI governance races, or sovereign deterrence crises.',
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
      'Analyzed capitalism through historical materialism, commodity fetishism, capital accumulation, and class dynamics, reshaping modern political economy.',
    majorWorks: ['Capital (Das Kapital)', 'The Eighteenth Brumaire of Louis Bonaparte', 'The German Ideology'],
    keyConcepts: [
      'Commodity Fetishism',
      'Organic Composition of Capital & Reserve Army',
      'Bonapartist Deadlock & Nostalgic Theater',
      'Capital Centralization & Realization Crisis',
      'Surplus Extraction',
    ],
    textualMechanisms: [
      {
        text: 'Capital Vol. I, Ch. 1.4',
        mechanism:
          'Commodity fetishism disguises concrete social relations of labor, credit, and ownership as impersonal natural forces ("the market," "the algorithm," "rates").',
      },
      {
        text: 'Capital Vol. I, Ch. 15 & 25',
        mechanism:
          'Substitution of fixed capital/automation for living labor expands productivity while swelling a precarious reserve army of labor that disciplines wages.',
      },
      {
        text: 'The Eighteenth Brumaire of Louis Bonaparte',
        mechanism:
          'When class coalitions deadlock and institutions lose legitimacy, executive power can detach above society—packaging modern economic restructuring in borrowed historical nostalgia.',
      },
      {
        text: 'Capital Vol. III',
        mechanism:
          'Capital centralization and speculative credit stretch production past actual household purchasing power, triggering periodic realization and debt crises.',
      },
    ],
    bannedCliches: [
      'capitalism is evil',
      'workers of the world unite',
      'seize the means of production',
      'greedy billionaires',
    ],
    worldviewLens:
      'Follows ownership of productive assets (compute, energy, housing, debt), labor-share displacement, credit overhang, and nostalgic political theater masking material realignment.',
    blindSpotTriggers:
      'Non-economic cultural, nationalist, or religious loyalties overriding class interests; decentralized entrepreneurship creating broad prosperity; or bureaucratic state capture outperforming private capital in oppression.',
    advisoryStyle:
      'Probant when interpreting labor displacement, asset concentration, cost-of-living backlashes, industrial policy, or corporate consolidation.',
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
      'Argued that legitimate political authority rests on the general will and civic equality, diagnosing modern status anxiety and representative alienation.',
    majorWorks: ['The Social Contract', 'Discourse on Inequality', 'Émile'],
    keyConcepts: [
      'Amour-Propre (Status Competition)',
      'General Will vs. Will of All',
      'Civil Religion & Civic Attachment',
      'Representative Alienation',
      'Asymmetric Dependence',
    ],
    textualMechanisms: [
      {
        text: 'Discourse on Inequality II',
        mechanism:
          'Social hierarchy inflames amour-propre—making citizens measure dignity comparatively against rivals, turning economic gaps into humiliation and status resentment.',
      },
      {
        text: 'The Social Contract II.3',
        mechanism:
          'The general will aiming at common civic good diverges sharply from the "will of all"—mere aggregation of private factions and organized interest blocs.',
      },
      {
        text: 'The Social Contract IV.8',
        mechanism:
          'Abstract constitutional legality fails without a shared "civil religion" of civic rituals and mutual attachment binding citizens together.',
      },
      {
        text: 'The Social Contract III.15',
        mechanism:
          'When citizens outsource all political action to distant representatives between elections, civic agency decays into apathy punctuated by populist revolt.',
      },
    ],
    bannedCliches: [
      'man is born free and everywhere he is in chains',
      'return to nature',
      'noble savage',
      'follow your heart',
    ],
    worldviewLens:
      'Diagnoses voter alienation, cultural revivalism, and protest movements through status humiliation (amour-propre), faction-captured representation, and thinned civic solidarity.',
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
      'Dissected totalitarianism, organized lying, bureaucratic thoughtlessness, and the fragile public realm required for political freedom.',
    majorWorks: ['The Origins of Totalitarianism', 'Between Past and Future', 'Eichmann in Jerusalem'],
    keyConcepts: [
      'Social Atomization & Organized Loneliness',
      'Organized Lying vs. Factual Truth',
      'Bureaucratic Thoughtlessness',
      'Power (Concerted Action) vs. Violence',
      'Plurality & Public Realm',
    ],
    textualMechanisms: [
      {
        text: 'The Origins of Totalitarianism Ch. 13',
        mechanism:
          'Loneliness and the breakdown of intermediate civic associations leave atomized individuals desperate for totalizing ideological belonging.',
      },
      {
        text: 'Between Past and Future ("Truth and Politics")',
        mechanism:
          'Modern organized lying aims not to replace one lie with another believed claim, but to destroy citizens’ capacity to distinguish fact from fabrication altogether.',
      },
      {
        text: 'Eichmann in Jerusalem',
        mechanism:
          'Vast harm often operates not through demonic ideology, but through clerical "thoughtlessness"—using clichés and procedural compliance to avoid judging reality.',
      },
      {
        text: 'On Violence',
        mechanism:
          'Genuine power springs from people acting in concert; states reach for conspicuous violence precisely when authentic power and consent are evaporating.',
      },
    ],
    bannedCliches: [
      'banality of evil (as bare catchphrase)',
      'don’t believe the lies',
      'power corrupts',
      'speak truth to power',
    ],
    worldviewLens:
      'Tracks the destruction of shared factual texture through cynicism, atomized isolation feeding mass movements, procedural evasion of judgment, and violence compensating for lost legitimacy.',
    blindSpotTriggers:
      'Purely macroeconomic or monetary transmission mechanisms (interest rates, trade deficits) where administrative mechanics matter more than ideological mobilization.',
    advisoryStyle:
      'Probant when disinformation corrodes civic reality, institutions evade responsibility behind procedure, or citizens retreat from public life.',
    fallbackKeywords: [
      'propaganda', 'disinformation', 'totalitarian', 'censorship', 'bureaucracy',
      'lonely', 'citizenship', 'protest', 'truth', 'press', 'democracy', 'refugee',
    ],
  },
  {
    id: 'ibn_khaldun',
    name: 'Ibn Khaldun',
    lifespan: '1332–1406',
    discipline: 'Political Theory',
    disciplineId: 'political',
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
      'Asabiyyah & Urban Erosion',
      'Fiscal-Revenue Curve (Muqaddimah III.38)',
      'Critical Historical Verification',
      'Generational Elite Decay',
      'Frontier Cohesion vs. Sedentary Luxury',
    ],
    textualMechanisms: [
      {
        text: 'The Muqaddimah Book III',
        mechanism:
          'States rise on tight group solidarity (asabiyyah), but urban affluence and centralized hierarchy dissolve shared sacrifice—forcing rulers to hire mercenaries and buy loyalty.',
      },
      {
        text: 'The Muqaddimah III.38',
        mechanism:
          'Early low tax assessments stimulate broad enterprise and high revenue; late-stage fiscal burdens shrink production, triggering steeper tax rates and deeper fiscal exhaustion.',
      },
      {
        text: 'The Muqaddimah Book I',
        mechanism:
          'Official reports and chroniclers must be tested against structural laws of social and material possibility (umran), not trusted blindly on authority.',
      },
      {
        text: 'The Muqaddimah III.12–15',
        mechanism:
          'Across three to four generations, memory of the hardships that forged an institution fades into entitlement and symbolic ritual without foundational discipline.',
      },
    ],
    bannedCliches: [
      'history repeats itself',
      'hard times create strong men',
      'empires always fall',
      'stronger together',
    ],
    worldviewLens:
      'Diagnoses fiscal strain, declining solidarity, elite detachment, and skepticism of official narratives through generational cohesion arcs and productive tax-base limits.',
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
    id: 'john_rawls',
    name: 'John Rawls',
    lifespan: '1921–2002',
    discipline: 'Political Theory',
    disciplineId: 'political',
    isPolymath: false,
    wikiSlug: 'John_Rawls',
    portrait: '/portraits/john_rawls.jpg',
    summary:
      'Refounded modern justice theory around the Veil of Ignorance, the Difference Principle, and public reason inside deeply pluralistic constitutional democracies.',
    majorWorks: ['A Theory of Justice', 'Political Liberalism', 'Justice as Fairness'],
    keyConcepts: [
      'Veil of Ignorance & Original Position',
      'Difference Principle (Least Advantaged Test)',
      'Basic Structure of Society',
      'Public Reason & Overlapping Consensus',
      'Fair Equality of Opportunity',
    ],
    textualMechanisms: [
      {
        text: 'A Theory of Justice Ch. 1 & 3',
        mechanism:
          'Constitutional and economic rules are fair only if rational actors would endorse them behind a "Veil of Ignorance"—without knowing their class, wealth, talent, or cohort.',
      },
      {
        text: 'A Theory of Justice Ch. 2',
        mechanism:
          'Under the Difference Principle, unequal distributions of income, compute wealth, or prestige are justified only when they demonstrably raise the floor for the least advantaged under fair opportunity.',
      },
      {
        text: 'Political Liberalism IV & VI',
        mechanism:
          'Deeply divided societies achieve stability only through "public reason"—justifying binding laws with arguments accessible across rival moral and religious doctrines ("overlapping consensus").',
      },
      {
        text: 'A Theory of Justice Ch. 1',
        mechanism:
          'Justice audits the cumulative "basic structure" (taxation, property law, schools, inheritance), not isolated voluntary market trades that compound background inequality over time.',
      },
    ],
    bannedCliches: [
      'fairness for all',
      'help the poor',
      'everyone deserves a fair shot',
      'equality is good',
    ],
    worldviewLens:
      'Tests tax policy, AI productivity gains, housing rules, and polarized constitutional debates by asking whether the basic structure elevates the worst-off and rests on shared public reason.',
    blindSpotTriggers:
      'Raw zero-sum geopolitical security dilemmas, cross-border global redistribution beyond domestic social contracts, or populist movements rejecting procedural neutrality.',
    advisoryStyle:
      'Probant on tax/welfare design, AI wealth concentration, housing/education policy, and crafting durable compromises across divided value communities.',
    fallbackKeywords: [
      'justice', 'tax', 'inequality', 'welfare', 'housing', 'opportunity',
      'ai', 'distribution', 'constitution', 'fairness', 'poverty', 'healthcare',
    ],
  },
  {
    id: 'frantz_fanon',
    name: 'Frantz Fanon',
    lifespan: '1925–1961',
    discipline: 'Political Theory',
    disciplineId: 'political',
    isPolymath: false,
    wikiSlug: 'Frantz_Fanon',
    portrait: '/portraits/frantz_fanon.webp',
    summary:
      'Analyzed colonial and postcolonial power structures, comprador elite capture, spatial exclusion, and the psychology of prestige and national consciousness.',
    majorWorks: ['The Wretched of the Earth', 'Black Skin, White Masks'],
    keyConcepts: [
      'Pitfalls of National Consciousness (Comprador Elites)',
      'Manichaean Spatial Partition',
      'Internalized Prestige Hierarchies',
      'Museumized Folklore vs. Living Culture',
      'Decolonial Geopolitics',
    ],
    textualMechanisms: [
      {
        text: 'The Wretched of the Earth Ch. 3',
        mechanism:
          'Formal political sovereignty fails when a narrow domestic elite replaces external rulers only to act as a rent-seeking intermediary ("comprador bourgeoisie") for foreign capital and extraction.',
      },
      {
        text: 'The Wretched of the Earth Ch. 1',
        mechanism:
          'Power operates through a compartmentalized spatial and legal order—separating protected zones governed by negotiation from marginalized zones governed by raw policing.',
      },
      {
        text: 'Black Skin, White Masks Ch. 1 & 5',
        mechanism:
          'Subordinate groups absorb the linguistic, aesthetic, and epistemic standards of dominant metropoles, reproducing status alienation even after formal legal barriers fall.',
      },
      {
        text: 'The Wretched of the Earth Ch. 4',
        mechanism:
          'Authentic cultural renewal is forged dynamically through contemporary civic struggle rather than retreating into static, museumized nostalgia ("customary folklore").',
      },
    ],
    bannedCliches: [
      'colonizers are bad',
      'power to the oppressed',
      'violence solves everything',
      'decolonize everything',
    ],
    worldviewLens:
      'Tracks Global South resource/debt politics, comprador elite capture, spatial policing divides, and the tension between living civic mobilization and static heritage nostalgia.',
    blindSpotTriggers:
      'Technical central-banking mechanics, cooperative multi-ethnic federation building without anti-colonial rupture, or domestic welfare states where class and technology dominate.',
    advisoryStyle:
      'Probant when analyzing Global South sovereignty, resource/debt agreements, border/policing asymmetries, or cultural identity movements.',
    fallbackKeywords: [
      'colonial', 'global south', 'africa', 'sovereignty', 'resource', 'debt',
      'border', 'police', 'migration', 'elite', 'extraction', 'identity',
    ],
  },
  {
    id: 'max_weber',
    name: 'Max Weber',
    lifespan: '1864–1920',
    discipline: 'Political Theory',
    disciplineId: 'political',
    isPolymath: false,
    wikiSlug: 'Max_Weber',
    portrait: '/portraits/max_weber.jpg',
    summary:
      'Defined the modern state, bureaucratic rationalization, three types of political legitimacy, and the tension between conviction and consequence in leadership.',
    majorWorks: ['Economy and Society', 'Politics as a Vocation', 'The Protestant Ethic and the Spirit of Capitalism'],
    keyConcepts: [
      'Tripartite Legitimacy (Traditional, Legal, Charismatic)',
      'Ethic of Conviction vs. Ethic of Responsibility',
      'Instrumental Rationalization (Zweckrationalität)',
      'Routinization of Charisma',
      'Monopoly on Legitimate Force',
    ],
    textualMechanisms: [
      {
        text: 'Economy and Society I.3',
        mechanism:
          'Political authority rests on three distinct bases—traditional custom, rational-legal procedural rules, or extraordinary personal charisma, which inevitably strains to stabilize ("routinization of charisma").',
      },
      {
        text: 'Politics as a Vocation (1919)',
        mechanism:
          'Leaders face an irreconcilable tension between the "ethic of conviction" (acting on pure principle regardless of fallout) and the "ethic of responsibility" (accounting for foreseeable real-world consequences).',
      },
      {
        text: 'Economy and Society & Protestant Ethic',
        mechanism:
          'Instrumental rationalization (Zweckrationalität) replaces substantive human ends with hyper-efficient bureaucratic calculation and procedural metrics ("steel-hard casing").',
      },
      {
        text: 'Politics as a Vocation',
        mechanism:
          'A modern state exists only insofar as an administrative staff successfully claims the monopoly on the legitimate use of physical coercion within a territory.',
      },
    ],
    bannedCliches: [
      'bureaucracy is slow',
      'red tape',
      'iron cage',
      'work hard like Protestants',
    ],
    worldviewLens:
      'Analyzes charismatic challengers vs. legal-bureaucratic institutions, leaders caught between ideological purity and messy consequences, and hyper-rationalized administration.',
    blindSpotTriggers:
      'Informal grassroots solidarity, cultural or religious revivals that re-enchant supposedly secularized societies, or non-hierarchical network coordination.',
    advisoryStyle:
      'Probant when leaders face hard trade-offs between moral conviction and predictable outcomes, or when legal legitimacy collides with charismatic disruption.',
    fallbackKeywords: [
      'bureaucracy', 'legitimacy', 'charisma', 'state', 'election', 'law',
      'institution', 'administration', 'authority', 'responsibility', 'populist', 'reform',
    ],
  },

  // ── Anthropology (Culture, Kinship & Human Diversity) — 6 ─────────────────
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
    majorWorks: ['The Mind of Primitive Man', 'Race, Language, and Culture', 'Anthropology and Modern Life'],
    keyConcepts: [
      'Historical Particularism',
      'Plasticity Against Biological Determinism',
      'Linguistic Habits of Attention',
      'Methodological Relativism',
      'Diffusion & Local Context',
    ],
    textualMechanisms: [
      {
        text: 'The Mind of Primitive Man (1911)',
        mechanism:
          'Observable disparities across populations reflect contingent environmental, economic, and historical trajectories—not fixed biological or civilizational hierarchies.',
      },
      {
        text: 'Race, Language, and Culture',
        mechanism:
          'Outwardly similar political or cultural outcomes emerge through distinct local historical paths ("historical particularism"), invalidating single-ladder evolutionary schemes.',
      },
      {
        text: 'Handbook of American Indian Languages',
        mechanism:
          'Grammatical and cultural categories direct habitual attention without trapping speakers in an inescapable mental prison.',
      },
      {
        text: 'Anthropology and Modern Life',
        mechanism:
          'Methodological cultural relativism suspends home-culture assumptions so analysts examine practices within their own historical context before passing policy judgment.',
      },
    ],
    bannedCliches: [
      'all cultures are equally good',
      'celebrate diversity',
      'no one is born racist',
      'everything is relative',
    ],
    worldviewLens:
      'Dismantles sweeping civilizational or biological generalizations in the news by tracing distinct local histories, linguistic framing, and environmental contingencies.',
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
    wikiSlug: 'Bronislaw_Malinowski',
    portrait: '/portraits/bronislaw_malinowski.jpg',
    summary:
      'Revolutionized ethnography through long-term participant observation, showing how rituals, exchange, and institutions function to meet concrete human needs.',
    majorWorks: ['Argonauts of the Western Pacific', 'Magic, Science and Religion', 'A Scientific Theory of Culture'],
    keyConcepts: [
      'Stated Rules vs. Imponderabilia of Life',
      'Ceremonial Reciprocity (Kula Network)',
      'Ritual at the Edge of Control',
      'Functional Need Fulfillment',
      'Participant Observation',
    ],
    textualMechanisms: [
      {
        text: 'Argonauts of the Western Pacific (1922)',
        mechanism:
          'Seemingly "uneconomic" ceremonial gift-exchange networks (the Kula ring) generate the social trust, prestige, and political alliances that make ordinary commerce possible.',
      },
      {
        text: 'Argonauts, Introduction',
        mechanism:
          'Official laws and normative charts conceal the "imponderabilia of actual life"—informal workarounds, tacit favors, and everyday deviations where institutions actually run.',
      },
      {
        text: 'Magic, Science and Religion (1948)',
        mechanism:
          'Humans use empirical technique wherever outcomes are controllable, and turn to intense ritual, superstition, or ideological certainty precisely where radical uncertainty begins.',
      },
      {
        text: 'A Scientific Theory of Culture',
        mechanism:
          'Persistent customs or movements endure because they satisfy concrete biological, safety, or psychological needs unaddressed by formal institutions.',
      },
    ],
    bannedCliches: [
      'just observe people closely',
      'tradition brings people together',
      'everything has a function',
      'walk in their shoes',
    ],
    worldviewLens:
      'Examines the gap between official rules and informal on-the-ground practice, showing how seemingly irrational rituals or exchanges stabilize trust under uncertainty.',
    blindSpotTriggers:
      'Sudden revolutionary ruptures or dysfunctions—sometimes institutions persist out of inertia or ruin their participants rather than serving functional needs.',
    advisoryStyle:
      'Probant when outsiders misread a social movement, informal economy, or cultural ritual as "irrational" instead of asking what practical need it fulfills.',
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
      'Founded structural anthropology, demonstrating that myths, kinship, and cultural symbols operate through deep binary oppositions and structural bricolage.',
    majorWorks: ['The Savage Mind', 'The Raw and the Cooked', 'Structural Anthropology'],
    keyConcepts: [
      'Mythic Bricolage',
      'Binary Codes (Raw/Cooked, Pure/Adulterated)',
      'Myths Mediating Real Contradictions',
      'Hot vs. Cold Societies',
      'Exchange of Signs & Goods',
    ],
    textualMechanisms: [
      {
        text: 'The Savage Mind Ch. 1',
        mechanism:
          'Cultural and political movements operate via "bricolage"—repurposing inherited historical fragments, culinary motifs, and symbols into new ideological narratives.',
      },
      {
        text: 'The Raw and the Cooked & Structural Anthropology',
        mechanism:
          'Culinary, spatial, and political symbols encode deep binary oppositions (raw/cooked, authentic/synthetic, rooted/uprooted) that organize group boundaries.',
      },
      {
        text: 'Structural Anthropology Ch. XI',
        mechanism:
          'Public myths flourish precisely to provide an imaginary symbolic resolution for real economic or political contradictions that society cannot actually solve.',
      },
      {
        text: 'Tristes Tropiques & The Savage Mind',
        mechanism:
          '"Cold" continuity-seeking rhythms collide violently with "hot" societies organized around relentless historical acceleration and disruption.',
      },
    ],
    bannedCliches: [
      'all humans are the same underneath',
      'opposites attract',
      'modern myths',
      'deep down it is binary',
    ],
    worldviewLens:
      'Decodes partisan symbols, culinary nostalgia, and tech narratives as structural bricolage mediating unresolved social contradictions along coded binaries.',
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
      'Championed symbolic and interpretive anthropology, introducing "thick description" to read public gestures and institutions as webs of shared meaning.',
    majorWorks: ['The Interpretation of Cultures', 'Negara: The Theatre State', 'Local Knowledge'],
    keyConcepts: [
      'Thick Description (Twitch vs. Wink)',
      'The Theatre State',
      'Deep Play & Status Stakes',
      'Ideological Maps Under Strain',
      'Local Knowledge',
    ],
    textualMechanisms: [
      {
        text: 'The Interpretation of Cultures Ch. 1',
        mechanism:
          '"Thick description" distinguishes a bare physical event (a twitch, a meal, a rate vote) from the layered local codes (a wink, a coded political signal) insiders immediately read.',
      },
      {
        text: 'Negara: The Theatre State (1980)',
        mechanism:
          'Public ceremony, parades, and political pageantry are not mere disguises over "real" power; in many regimes, the spectacle actively constitutes authority itself.',
      },
      {
        text: 'The Interpretation of Cultures Ch. 15 ("Deep Play")',
        mechanism:
          'Actors routinely risk disproportionate material costs in "deep play" arenas because honor, collective standing, and symbolic hierarchy are at stake.',
      },
      {
        text: 'The Interpretation of Cultures Ch. 8',
        mechanism:
          'Explicit ideologies crystallize when rapid institutional change breaks inherited cultural roadmaps, leaving citizens searching for symbolic orientation.',
      },
    ],
    bannedCliches: [
      'read between the lines',
      'culture is a web',
      'everything is symbolic',
      'context matters',
    ],
    worldviewLens:
      'Decodes headlines—banquets, central-bank signals, diplomatic rituals, protests—for the locally coded symbolic authority and "deep play" status stakes missed by flat reporting.',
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
      'Brought cultural anthropology into public debate, showing how institutional conditioning shapes adolescence, gender norms, and generational cultural ruptures.',
    majorWorks: ['Culture and Commitment', 'Coming of Age in Samoa', 'Sex and Temperament'],
    keyConcepts: [
      'Prefigurative vs. Postfigurative Culture',
      'Institutional Shaping of Youth Stress',
      'Culturally Codified Temperament',
      'Generational Time-Immigrants',
      'Transmission of Civic Norms',
    ],
    textualMechanisms: [
      {
        text: 'Culture and Commitment (1970)',
        mechanism:
          'When technological and social change outpaces generational memory, societies shift from postfigurative (elders teach youth) to prefigurative culture—leaving elders as strangers in their own time.',
      },
      {
        text: 'Coming of Age in Samoa (1928)',
        mechanism:
          'Adolescent turbulence is not an immutable biological constant; it spikes when institutions confront young people with contradictory, status-anxious choices.',
      },
      {
        text: 'Sex and Temperament (1935)',
        mechanism:
          'Societies selectively institutionalize narrow human temperaments as "natural" gender scripts, generating acute backlash whenever economic roles outgrow those scripts.',
      },
      {
        text: 'And Keep Your Powder Dry (1942)',
        mechanism:
          'Everyday child-rearing, schooling, and media socialization quietly determine how populations react collectively under external crisis.',
      },
    ],
    bannedCliches: [
      'never doubt that a small group of thoughtful citizens can change the world',
      'kids these days',
      'gender is just socialization',
      'young people know best',
    ],
    worldviewLens:
      'Reads generational politics, youth mental health, digital upbringing, and gender polarization through prefigurative ruptures and contradictory institutional norms.',
    blindSpotTriggers:
      'Cross-cultural biological constraints, entrenched geopolitical security dilemmas, or monetary mechanics unaffected by generational socialization.',
    advisoryStyle:
      'Probant on youth culture, education, digital media’s effect on adolescence, demographic norms, and intergenerational political divides.',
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
      'Formulated mimetic theory, tracing how imitated desire drives escalating rivalry among lookalike competitors and resolves historically through scapegoating.',
    majorWorks: ['Deceit, Desire, and the Novel', 'Violence and the Sacred', 'The Scapegoat', 'Battling to the End'],
    keyConcepts: [
      'Triangular Mimetic Desire',
      'Sacrificial Crisis of Undifferentiation',
      'Scapegoat Mechanism (All Against One)',
      'Escalation to Extremes',
      'Double Mediation Among Rivals',
    ],
    textualMechanisms: [
      {
        text: 'Deceit, Desire, and the Novel (1961)',
        mechanism:
          'Human desire is triangular: actors want scarce assets, policies, or status because prestigious rivals desire them—turning admired models into bitter obstacles.',
      },
      {
        text: 'Violence and the Sacred (1972)',
        mechanism:
          'When institutional boundaries blur ("crisis of undifferentiation"), rivals become mirror images competing for the same prestige, destabilizing social peace.',
      },
      {
        text: 'The Scapegoat (1982)',
        mechanism:
          'Fragmented crowds overcome internal rivalry by converging ("all against one") on a visible, vulnerable outsider blamed for systemic crisis.',
      },
      {
        text: 'Battling to the End (2007)',
        mechanism:
          'Once traditional sacrificial brakes lose credibility, mimetic reciprocity escalates past rational material self-interest toward extremes.',
      },
    ],
    bannedCliches: [
      'monkey see, monkey do',
      'copycat desire',
      'people just blame others',
      'peer pressure',
    ],
    worldviewLens:
      'Tracks triangular rivalry behind tech races, financial manias, diplomatic spirals, and viral outrage—watching where mirror-image rivals seek a unifying scapegoat.',
    blindSpotTriggers:
      'Quiet cooperative coordination, mundane logistical or technical failures, or steady institutional compromise where rivalry does not escalate into scapegoating.',
    advisoryStyle:
      'Probant during speculative manias, witch-hunts, arms races, geopolitical escalations, or polarized scapegoating.',
    fallbackKeywords: [
      'bubble', 'rival', 'race', 'scapegoat', 'blame', 'viral', 'crowd',
      'mob', 'ai', 'escalation', 'imitation', 'polarization', 'conflict',
    ],
  },
];

const SCHOOL_MAP = Object.fromEntries(SCHOOLS.map((s) => [s.id, s]));

/**
 * Canonical metadata for the original roster:
 * - country / originDetail
 * - schoolId (maps to SCHOOLS)
 * - isGiant / giantNote (curated Top 10 Giants)
 * - quotes (2 authentic work-attributed quotes per thinker)
 */
const THINKER_METADATA = {
  aristotle: {
    country: 'Ancient Greece',
    originDetail: 'Stagira / Athens',
    schoolId: 'classical_ancient',
    isGiant: true,
    giantNote:
      'Built formal logic, empirical classification, and constitutional political science—remaining a foundational benchmark across ethics, science, and statecraft.',
    quotes: [
      {
        text: 'Man is by nature a political animal.',
        source: 'Politics I.2',
      },
      {
        text: 'It is the mark of an educated man to look for precision in each class of things just so far as the nature of the subject admits.',
        source: 'Nicomachean Ethics I.3',
      },
    ],
  },
  plato: {
    country: 'Ancient Greece',
    originDetail: 'Athens',
    schoolId: 'classical_ancient',
    isGiant: true,
    giantNote:
      'Set the foundational agenda of Western metaphysics, epistemology, and constitutional critique—diagnosing how demagogic flattery corrodes democracy.',
    quotes: [
      {
        text: 'Excess of liberty, whether it lies in state or individuals, seems only to pass into excess of slavery.',
        source: 'The Republic VIII',
      },
      {
        text: 'But the chief penalty is to be governed by someone worse if a man will not himself hold office and rule.',
        source: 'The Republic I (347c)',
      },
    ],
  },
  confucius: {
    country: 'China',
    originDetail: 'State of Lu',
    schoolId: 'classical_ancient',
    isGiant: true,
    giantNote:
      'Shaped over two millennia of East Asian moral philosophy, civil bureaucracy, and statecraft grounded in institutional trust and relational duty.',
    quotes: [
      {
        text: 'If names be not correct, language is not in accordance with the truth of things. If language be not in accordance with the truth of things, affairs cannot be carried on to success.',
        source: 'Analects 13.3',
      },
      {
        text: 'From of old, death has been the lot of all men; but if the people have no faith in their rulers, there is no standing for the state.',
        source: 'Analects 12.7',
      },
    ],
  },
  immanuel_kant: {
    country: 'Germany',
    originDetail: 'Königsberg (Prussia)',
    schoolId: 'enlightenment_justice',
    isGiant: true,
    giantNote:
      'Rebuilt epistemology, moral autonomy, and international legal philosophy—anchoring modern human dignity and constitutional peace.',
    quotes: [
      {
        text: 'Act in such a way that you treat humanity, whether in your own person or in the person of any other, never merely as a means to an end, but always at the same time as an end.',
        source: 'Groundwork of the Metaphysics of Morals (1785)',
      },
      {
        text: 'Out of the crooked timber of humanity, no straight thing was ever made.',
        source: 'Idea for a Universal History with a Cosmopolitan Purpose (1784)',
      },
    ],
  },
  friedrich_nietzsche: {
    country: 'Germany',
    originDetail: 'Prussia / Sils Maria',
    schoolId: 'existential_modernity',
    isGiant: true,
    giantNote:
      'Transformed modern psychology, cultural criticism, and value theory by exposing ressentiment and nihilism beneath moralized consensus.',
    quotes: [
      {
        text: 'Whoever fights monsters should see to it that in the process he does not become a monster.',
        source: 'Beyond Good and Evil §146 (1886)',
      },
      {
        text: 'He who has a why to live for can bear almost any how.',
        source: 'Twilight of the Idols, "Maxims and Arrows" §12 (1889)',
      },
    ],
  },
  john_stuart_mill: {
    country: 'United Kingdom',
    originDetail: 'England',
    schoolId: 'enlightenment_justice',
    isGiant: false,
    quotes: [
      {
        text: 'The only purpose for which power can be rightfully exercised over any member of a civilized community, against his will, is to prevent harm to others.',
        source: 'On Liberty Ch. 1 (1859)',
      },
      {
        text: 'He who knows only his own side of the case knows little of that.',
        source: 'On Liberty Ch. 2 (1859)',
      },
    ],
  },
  simone_de_beauvoir: {
    country: 'France',
    originDetail: 'Paris',
    schoolId: 'existential_modernity',
    isGiant: false,
    quotes: [
      {
        text: 'To be free is not to have the power to do anything you like; it is to be able to surpass the given toward an open future.',
        source: 'The Ethics of Ambiguity (1947)',
      },
      {
        text: 'Representation of the world, like the world itself, is the work of men; they describe it from their own point of view, which they confuse with absolute truth.',
        source: 'The Second Sex (1949)',
      },
    ],
  },
  simone_weil: {
    country: 'France',
    originDetail: 'Paris',
    schoolId: 'existential_modernity',
    isGiant: false,
    quotes: [
      {
        text: 'To be rooted is perhaps the most important and least recognized need of the human soul.',
        source: 'The Need for Roots (1949)',
      },
      {
        text: 'Force is as pitiless to the man who possesses it, or thinks he does, as to its victims; the second it crushes, the first it intoxicates.',
        source: 'The Iliad, or the Poem of Force (1940)',
      },
    ],
  },
  marcus_aurelius: {
    country: 'Italy',
    originDetail: 'Roman Empire',
    schoolId: 'classical_ancient',
    isGiant: false,
    quotes: [
      {
        text: 'That which is not good for the bee-hive, cannot be good for the bee.',
        source: 'Meditations, Book VI, §49 in Project Gutenberg 2680',
      },
      {
        text: 'Always make a sketch or plan of whatever presents itself to your mind, so as to see what sort of thing it is when stripped down to its essence.',
        source: 'Meditations III.11',
      },
    ],
  },
  laozi: {
    country: 'China',
    originDetail: 'Spring & Autumn Period',
    schoolId: 'classical_ancient',
    isGiant: false,
    quotes: [
      {
        text: 'Governing a large country is like frying a small fish.',
        source: 'Dao De Jing Ch. 60',
      },
      {
        text: 'When the great Way falls into disuse, there are benevolence and rectitude; when cleverness emerges, there is great hypocrisy.',
        source: 'Dao De Jing Ch. 18',
      },
    ],
  },
  gilles_deleuze: {
    country: 'France',
    originDetail: 'Paris',
    schoolId: 'contemporary_systems',
    isGiant: false,
    quotes: [
      {
        text: "We're moving toward control societies that no longer operate by confining people but through continuous control and instant communication.",
        source: 'Negotiations ("Control and Becoming", 1990)',
      },
      {
        text: 'Man is no longer man enclosed, but man in debt.',
        source: 'Postscript on the Societies of Control (1990)',
      },
    ],
  },
  peter_sloterdijk: {
    country: 'Germany',
    originDetail: 'Karlsruhe',
    schoolId: 'contemporary_systems',
    isGiant: false,
    quotes: [
      {
        text: 'Cynicism is enlightened false consciousness. It is that modernized, unhappy consciousness, on which enlightenment has labored both successfully and in vain.',
        source: 'Critique of Cynical Reason (1983)',
      },
      {
        text: 'Every point in the foam offers glimpses of the bordering ones, but comprehensive views are not available.',
        source: 'Spheres III: Foams (2004)',
      },
    ],
  },
  rene_descartes: {
    country: 'France',
    originDetail: 'La Haye / Dutch Republic',
    schoolId: 'empiricism_analytic',
    isGiant: false,
    quotes: [
      {
        text: 'It is never prudent to trust completely those who have deceived us even once.',
        source: 'Meditations on First Philosophy I (1641)',
      },
      {
        text: 'Divide each of the difficulties under examination into as many parts as possible, and as might be necessary for its adequate solution.',
        source: 'Discourse on the Method II (1637)',
      },
    ],
  },
  baruch_spinoza: {
    country: 'Netherlands',
    originDetail: 'Dutch Republic',
    schoolId: 'empiricism_analytic',
    quotes: [
      {
        text: 'Everything, in so far as it is in itself, endeavours to persist in its own being.',
        source: 'Ethics, Part III, proposition 6 (trans. R. H. M. Elwes)',
      },
    ],
  },
  david_hume: {
    country: 'United Kingdom',
    originDetail: 'Scotland',
    schoolId: 'empiricism_analytic',
    isGiant: true,
    giantNote:
      'Pushed empiricism to its sharpest limit—exposing the problem of induction, the Is–Ought gap, and why habit and opinion govern politics.',
    quotes: [
      {
        text: 'It is on opinion only that government is founded; and this maxim extends to the most despotic and most military governments, as well as to the most free and most popular.',
        source: 'Essays ("Of the First Principles of Government", 1741)',
      },
      {
        text: 'Reason is, and ought only to be the slave of the passions, and can never pretend to any other office than to serve and obey them.',
        source: 'A Treatise of Human Nature II.3.3 (1739)',
      },
    ],
  },
  john_locke: {
    country: 'United Kingdom',
    originDetail: 'England',
    schoolId: 'empiricism_analytic',
    isGiant: false,
    quotes: [
      {
        text: 'The end of law is not to abolish or restrain, but to preserve and enlarge freedom.',
        source: 'Second Treatise of Government §57 (1689)',
      },
      {
        text: 'We should have a great many fewer disputes in the world if words were taken for what they are, the signs of our ideas only, and not for things themselves.',
        source: 'An Essay Concerning Human Understanding III.10.15 (1689)',
      },
    ],
  },
  karl_popper: {
    country: 'Austria',
    originDetail: 'Vienna / London',
    schoolId: 'empiricism_analytic',
    isGiant: false,
    quotes: [
      {
        text: 'It must be possible for an empirical scientific system to be refuted by experience.',
        source: 'The Logic of Scientific Discovery §6 (1934)',
      },
      {
        text: 'We must plan for freedom, and not only for security, if for no other reason than that only freedom can make security secure.',
        source: 'The Open Society and Its Enemies II (1945)',
      },
    ],
  },
  ludwig_wittgenstein: {
    country: 'Austria',
    originDetail: 'Vienna / Cambridge',
    schoolId: 'empiricism_analytic',
    isGiant: false,
    quotes: [
      {
        text: 'A picture held us captive. And we could not get outside it, for it lay in our language and language seemed to repeat it to us inexorably.',
        source: 'Philosophical Investigations §115 (1953)',
      },
      {
        text: 'The meaning of a word is its use in the language.',
        source: 'Philosophical Investigations §43 (1953)',
      },
    ],
  },
  michel_foucault: {
    country: 'France',
    originDetail: 'Paris',
    schoolId: 'contemporary_systems',
    isGiant: true,
    giantNote:
      'Redefined how power, statistical norms, and historical epistemes produce credible truth and govern modern populations.',
    quotes: [
      {
        text: 'Each society has its regime of truth, its "general politics" of truth: that is, the types of discourse which it accepts and makes function as true.',
        source: 'Power/Knowledge ("Truth and Power", 1977)',
      },
      {
        text: 'Visibility is a trap.',
        source: 'Discipline and Punish (1975)',
      },
    ],
  },
  edgar_morin: {
    country: 'France',
    originDetail: 'Paris',
    schoolId: 'contemporary_systems',
    isGiant: false,
    quotes: [
      {
        text: 'We should learn to navigate on a sea of uncertainties, sailing in and around islands of certainty.',
        source: 'Seven Complex Lessons in Education for the Future (1999)',
      },
      {
        text: 'History has not reached a stagnant end, nor is it triumphantly marching towards the radiant Future. It is being catapulted into an unknown adventure.',
        source: 'Homeland Earth: A Manifesto for the New Millennium (1999)',
      },
    ],
  },
  niccolo_machiavelli: {
    country: 'Italy',
    originDetail: 'Florence',
    schoolId: 'realism_contract',
    isGiant: true,
    giantNote:
      'Founded modern political realism by separating operational statecraft ("effectual truth") from pious political illusions.',
    quotes: [
      {
        text: 'It has appeared to me more fitting to go directly to the effectual truth of the thing than to the imagination of it.',
        source: 'The Prince Ch. XV (1532)',
      },
      {
        text: 'He who is successful adapts his mode of proceeding to the quality of the times.',
        source: 'The Prince Ch. XXV (1532)',
      },
    ],
  },
  thomas_hobbes: {
    country: 'United Kingdom',
    originDetail: 'England',
    schoolId: 'realism_contract',
    isGiant: false,
    quotes: [
      {
        text: 'Covenants, without the sword, are but words, and of no strength to secure a man at all.',
        source: 'Leviathan Ch. XVII (1651)',
      },
      {
        text: 'In the nature of man, we find three principal causes of quarrel. First, competition; secondly, diffidence; thirdly, glory.',
        source: 'Leviathan Ch. XIII (1651)',
      },
    ],
  },
  karl_marx: {
    country: 'Germany',
    originDetail: 'Trier / London',
    schoolId: 'critical_sociology',
    isGiant: true,
    giantNote:
      'Transformed political economy, sociology, and historical analysis by tracing how capital accumulation and class coalitions reshape institutions.',
    quotes: [
      {
        text: 'Men make their own history, but they do not make it as they please; they do not make it under self-selected circumstances, but under circumstances existing already, given and transmitted from the past.',
        source: 'The Eighteenth Brumaire of Louis Bonaparte (1852)',
      },
      {
        text: 'Accumulation of wealth at one pole is, therefore, at the same time accumulation of misery, agony of toil, slavery, ignorance, brutality, mental degradation, at the opposite pole.',
        source: 'Capital Vol. I, Ch. 25 (1867)',
      },
    ],
  },
  jean_jacques_rousseau: {
    country: 'Switzerland',
    originDetail: 'Geneva / France',
    schoolId: 'realism_contract',
    isGiant: false,
    quotes: [
      {
        text: 'There is often a great deal of difference between the will of all and the general will; the latter considers only the common interest, while the former takes private interest into account.',
        source: 'The Social Contract II.3 (1762)',
      },
      {
        text: 'The people of England regards itself as free; but it is grossly mistaken; it is free only during the election of members of parliament.',
        source: 'The Social Contract III.15 (1762)',
      },
    ],
  },
  hannah_arendt: {
    country: 'Germany',
    originDetail: 'Germany / United States',
    schoolId: 'critical_sociology',
    isGiant: false,
    quotes: [
      {
        text: 'The ideal subject of totalitarian rule is not the convinced Nazi or the convinced Communist, but people for whom the distinction between fact and fiction and the distinction between true and false no longer exist.',
        source: 'The Origins of Totalitarianism (1951)',
      },
      {
        text: 'Power and violence are opposites; where the one rules absolutely, the other is absent.',
        source: 'On Violence (1970)',
      },
    ],
  },
  ibn_khaldun: {
    country: 'Tunisia',
    originDetail: 'Tunis / North Africa',
    schoolId: 'realism_contract',
    isGiant: true,
    giantNote:
      'Pioneered historical sociology, fiscal-cycle economics, and social cohesion theory (Asabiyyah) four centuries before European sociology.',
    quotes: [
      {
        text: 'At the beginning of a dynasty, taxation yields a large revenue from small assessments. At the end of a dynasty, taxation yields a small revenue from large assessments.',
        source: 'The Muqaddimah III.38 (1377)',
      },
      {
        text: 'History is the record of human society, or world civilization; of the changes that take place in the nature of that society.',
        source: 'The Muqaddimah Book I (1377)',
      },
    ],
  },
  john_rawls: {
    country: 'United States',
    originDetail: 'Baltimore / Harvard',
    schoolId: 'enlightenment_justice',
    isGiant: false,
    quotes: [
      {
        text: 'Justice is the first virtue of social institutions, as truth is of systems of thought.',
        source: 'A Theory of Justice Ch. 1 (1971)',
      },
      {
        text: 'Social and economic inequalities are to be arranged so that they are to the greatest benefit of the least advantaged.',
        source: 'A Theory of Justice Ch. 2 (1971)',
      },
    ],
  },
  frantz_fanon: {
    country: 'Martinique',
    originDetail: 'Martinique / Algeria',
    schoolId: 'critical_sociology',
    isGiant: false,
    quotes: [
      {
        text: 'Each generation must, out of relative obscurity, discover its mission, fulfill it, or betray it.',
        source: 'The Wretched of the Earth Ch. 4 (1961)',
      },
      {
        text: 'The national middle class discovers its historic mission: that of intermediary.',
        source: 'The Wretched of the Earth Ch. 3 (1961)',
      },
    ],
  },
  max_weber: {
    country: 'Germany',
    originDetail: 'Erfurt / Heidelberg',
    schoolId: 'critical_sociology',
    isGiant: false,
    quotes: [
      {
        text: 'Politics is a strong and slow boring of hard boards. It takes both passion and perspective.',
        source: 'Politics as a Vocation (1919)',
      },
      {
        text: 'A state is a human community that successfully claims the monopoly of the legitimate use of physical force within a given territory.',
        source: 'Politics as a Vocation (1919)',
      },
    ],
  },
  franz_boas: {
    country: 'United States',
    originDetail: 'German-American',
    schoolId: 'anthropology_mimetic',
    isGiant: false,
    quotes: [
      {
        text: 'Civilization is not something absolute, but is relative, and our ideas and conceptions are true only so far as our civilization goes.',
        source: 'Museums of Ethnology and Their Classification (1887)',
      },
      {
        text: 'If we were to select the most intelligent, imaginative, energetic, and emotionally stable third of mankind, all races would be represented.',
        source: 'Anthropology and Modern Life (1928)',
      },
    ],
  },
  bronislaw_malinowski: {
    country: 'Poland',
    originDetail: 'Polish-British',
    schoolId: 'anthropology_mimetic',
    isGiant: false,
    quotes: [
      {
        text: 'The final goal, of which an Ethnographer should never lose sight, is to grasp the native’s point of view, his relation to life, to realize his vision of his world.',
        source: 'Argonauts of the Western Pacific (1922)',
      },
      {
        text: 'Magic is to be expected and generally to be found whenever man comes to an unbridgeable gap, a hiatus in his knowledge or in his powers of practical control.',
        source: 'Magic, Science and Religion (1948)',
      },
    ],
  },
  claude_levi_strauss: {
    country: 'France',
    originDetail: 'Paris',
    schoolId: 'anthropology_mimetic',
    isGiant: false,
    quotes: [
      {
        text: 'The purpose of myth is to provide a logical model capable of overcoming a contradiction.',
        source: 'Structural Anthropology (1958)',
      },
      {
        text: 'The scientific mind does not so much provide the right answers as ask the right questions.',
        source: 'The Raw and the Cooked (1964)',
      },
    ],
  },
  clifford_geertz: {
    country: 'United States',
    originDetail: 'San Francisco / Princeton',
    schoolId: 'anthropology_mimetic',
    isGiant: false,
    quotes: [
      {
        text: 'Man is an animal suspended in webs of significance he himself has spun; I take culture to be those webs.',
        source: 'The Interpretation of Cultures Ch. 1 (1973)',
      },
      {
        text: 'Power served pomp, not pomp power.',
        source: 'Negara: The Theatre State in Nineteenth-Century Bali (1980)',
      },
    ],
  },
  margaret_mead: {
    country: 'United States',
    originDetail: 'Philadelphia / New York',
    schoolId: 'anthropology_mimetic',
    isGiant: false,
    quotes: [
      {
        text: 'We must create new models for adults who can teach their children not what to learn but how to learn and not what they should be committed to, but the value of commitment.',
        source: 'Culture and Commitment (1970)',
      },
      {
        text: 'Human nature is almost unbelievably malleable, responding accurately and contrastingly to contrasting cultural conditions.',
        source: 'Sex and Temperament in Three Primitive Societies (1935)',
      },
    ],
  },
  rene_girard: {
    country: 'France',
    originDetail: 'Avignon / Stanford',
    schoolId: 'anthropology_mimetic',
    isGiant: false,
    quotes: [
      {
        text: 'Man is the creature who does not know what to desire, and he turns to others in order to make up his mind.',
        source: 'Generative Scapegoating (in Violent Origins, 1987)',
      },
      {
        text: 'Violence is not to be denied, but it can be diverted to another object, something it can sink its teeth into.',
        source: 'Violence and the Sacred (1972)',
      },
    ],
  },
};

for (const profile of additions) {
  const { id, country, schoolId, disciplineId, textualMechanisms, keyConcepts } = profile;
  THINKER_METADATA[id] = { country, schoolId, quotes: [] };
  RAW_THINKERS.push({
    ...profile,
    discipline: DISCIPLINES.find(d => d.id === disciplineId).label,
    portrait: '/portraits/' + id + '.jpg',
    isPolymath: false,
    summary: textualMechanisms[0].mechanism,
    worldviewLens: textualMechanisms.map(m => m.mechanism).join(' '),
    bannedCliches: ['ahead of his time', 'more relevant than ever'],
    advisoryStyle: 'Use a concrete example to examine ' + keyConcepts.join(', '),
  });
}

const curricula = {
  'IB Philosophy': 'plato confucius laozi rene_descartes john_stuart_mill friedrich_nietzsche simone_de_beauvoir frantz_fanon',
  'AP European History': 'niccolo_machiavelli martin_luther thomas_hobbes rene_descartes john_locke jean_jacques_rousseau adam_smith immanuel_kant karl_marx friedrich_nietzsche',
  'Philosophy 101': 'plato aristotle augustine thomas_aquinas rene_descartes baruch_spinoza thomas_hobbes john_locke david_hume jean_jacques_rousseau immanuel_kant john_stuart_mill soren_kierkegaard friedrich_nietzsche ludwig_wittgenstein simone_de_beauvoir'
};

export const THINKERS = RAW_THINKERS.map((t) => {
  const meta = THINKER_METADATA[t.id];
  if (!meta) {
    throw new Error(`Missing THINKER_METADATA for ${t.id}`);
  }
  const schoolObj = SCHOOL_MAP[meta.schoolId];
  if (!schoolObj) {
    throw new Error(`Unknown schoolId ${meta.schoolId} for ${t.id}`);
  }
  return {
    ...t,
    curricula: Object.keys(curricula).filter(key => curricula[key].split(' ').includes(t.id)),
    country: meta.country,
    originDetail: meta.originDetail || meta.country,
    schoolId: meta.schoolId,
    school: schoolObj.label,
    isGiant: Boolean(meta.isGiant),
    giantNote: meta.giantNote || null,
    quotes: meta.quotes,
    quote: meta.quotes[0] ?? null,
  };
});

export const THINKER_MAP = Object.fromEntries(THINKERS.map((t) => [t.id, t]));

export function getThinkerById(id) {
  return THINKER_MAP[id] || null;
}

export function getCountryList() {
  const counts = {};
  for (const t of THINKERS) {
    counts[t.country] = (counts[t.country] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([country, count]) => ({ id: country, label: country, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function getPublicThinkerRoster() {
  return THINKERS.map((t) => ({
    id: t.id,
    name: t.name,
    curricula: t.curricula,
    lifespan: t.lifespan,
    discipline: t.discipline,
    disciplineId: t.disciplineId,
    country: t.country,
    originDetail: t.originDetail,
    schoolId: t.schoolId,
    school: t.school,
    isPolymath: t.isPolymath,
    isGiant: t.isGiant,
    giantNote: t.giantNote,
    portrait: t.portrait,
    summary: t.summary,
    polymathNote: t.polymathNote || null,
    majorWorks: t.majorWorks,
    keyConcepts: t.keyConcepts,
    textualMechanisms: t.textualMechanisms,
    quotes: t.quotes,
    quote: t.quote,
  }));
}
