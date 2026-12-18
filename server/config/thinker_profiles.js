import { THINKERS } from './thinkers.js';

// Diagnostic, teaching example and counterpoint supplement the work-specific catalog.
const guides = `aristotle|Which habits serve the institution’s purpose?|The middle class in a mixed constitution|plato
plato|Who can distinguish knowledge from persuasive appearance?|The cave|aristotle
confucius|Which obligations have fallen out of step with titles?|Rectification of names|laozi
immanuel_kant|Could everyone act on this maxim?|The false promise|john_stuart_mill
friedrich_nietzsche|Which interests shaped this moral vocabulary?|The revolt in slave morality|immanuel_kant
john_stuart_mill|Whose harm would justify coercion?|The corn dealer before an excited crowd|thomas_hobbes
simone_de_beauvoir|Whose freedom depends on assigning someone else a fixed role?|Woman as Other|jean_jacques_rousseau
simone_weil|What prevents sustained attention to the afflicted?|Factory discipline|karl_marx
marcus_aurelius|Which judgment compounds a loss beyond one’s control?|The morning encounter with difficult people|friedrich_nietzsche
laozi|How might intervention intensify disorder?|Cooking a small fish|confucius
gilles_deleuze|How does continuous control replace confinement?|The electronic access card|michel_foucault
peter_sloterdijk|What shared protective environment makes participation possible?|The crystal palace|thomas_hobbes
rene_descartes|Which apparent certainty survives systematic doubt?|The wax|david_hume
baruch_spinoza|Which causes constrain an apparently free choice?|The conscious stone in Letter 58|immanuel_kant
david_hume|Which repeated experience warrants this causal expectation?|Billiard balls|rene_descartes
john_locke|When does delegated authority exceed its trust?|The magistrate exceeding the law|thomas_hobbes
karl_popper|What observation would defeat the explanation?|A black swan|edgar_morin
ludwig_wittgenstein|How does use determine the disputed term’s meaning?|The builders’ language game|plato
michel_foucault|Which conduct does routine surveillance produce?|The Panopticon|max_weber
edgar_morin|What feedback disappears when we separate the parts?|Society producing its producers|rene_descartes
niccolo_machiavelli|Which capability lets a ruler survive changed circumstances?|Cesare Borgia and fortune|confucius
thomas_hobbes|Which insecurity makes submission attractive?|The covenant without enforcement|john_locke
karl_marx|Who controls production and takes its surplus?|The working day|adam_smith
jean_jacques_rousseau|When does private dependence undermine civic freedom?|The first enclosure|john_locke
hannah_arendt|Where can people act together in public?|Revolutionary councils|thomas_hobbes
ibn_khaldun|What replenishes solidarity as power becomes secure?|Generations of a dynasty|adam_smith
john_rawls|Would people choose these rules without knowing their position?|The veil of ignorance|john_stuart_mill
frantz_fanon|How does colonial hierarchy shape self-perception?|Language and recognition in Martinique|carl_jung
max_weber|How does formal authority change personal judgment?|The bureaucratic file|james_c_scott
franz_boas|Which local history complicates a universal ranking?|Northwest Coast ethnography|claude_levi_strauss
bronislaw_malinowski|What continuing relationship does exchange sustain?|The Kula ring|marcel_mauss
claude_levi_strauss|What opposition organizes these variations?|The raw and the cooked|clifford_geertz
clifford_geertz|Which local meaning changes the visible act?|The wink and the twitch|claude_levi_strauss
margaret_mead|Which supposedly natural expectation varies with upbringing?|Adolescence in Samoa|carl_jung
rene_girard|Whose desire makes this object desirable?|Don Quixote imitating Amadis|adam_smith
augustine|How do disordered loves turn civic peace into domination or a claim of just war?|The two cities and their loves|niccolo_machiavelli
alexis_de_tocqueville|Where do citizens learn to cooperate independently?|Voluntary associations|thomas_hobbes
adam_smith|How do specialization and incentives coordinate strangers?|The pin factory|karl_marx
marshall_mcluhan|How does the medium change the scale of interaction?|Electric light|rene_girard
thomas_schelling|How do modest preferences yield stark collective patterns?|Residential segregation|john_rawls
nagarjuna|What conditions sustain the supposedly independent thing?|Fire and fuel|aristotle
soren_kierkegaard|What responsibility comes with the possibility of choosing?|Abraham’s ordeal|immanuel_kant
michel_serres|Who benefits when interference reorganizes exchange?|The country rat and the city rat|marshall_mcluhan
thomas_malthus|Which check limits expansion relative to subsistence?|Preventive and positive checks|ester_boserup
ester_boserup|When does pressure reward more intensive production?|Shorter fallows|thomas_malthus
stanley_milgram|How does proximity to authority change obedience?|The teacher and learner experiments|hannah_arendt
carl_jung|What disowned trait might be projected onto a rival?|The shadow|frantz_fanon
william_james|What practical difference follows from this belief?|The squirrel dispute|rene_descartes
daniel_kahneman|Which reference point frames this choice as a loss?|The Asian disease problem|adam_smith
jane_jacobs|Which informal relationships sustain local order?|Eyes on the street|max_weber
sun_tzu|How do changing circumstances alter relative advantage?|Water adapting to terrain|carl_von_clausewitz
carl_von_clausewitz|How does reciprocal action complicate political purpose?|Friction|sun_tzu
james_c_scott|What local knowledge disappears in the official measure?|Scientific forestry|max_weber
mary_douglas|Which boundary does a classification protect?|Dirt as matter out of place|james_c_scott
marcel_mauss|What obligation accompanies the gift?|The potlatch|adam_smith
gautama_buddha|How does craving for rank reproduce dissatisfaction?|The first discourse on suffering|rene_girard
thomas_aquinas|When does a bargain exploit another’s need?|Selling defective goods|adam_smith
al_ghazali|How can a public reward corrupt private intention?|Giving for praise|ibn_rushd
ibn_rushd|When should demonstration change legal interpretation?|Apparent conflicts with scripture|al_ghazali
maimonides|Which arrangement makes future dependence less likely?|The eight levels of giving|marcel_mauss
friedrich_hayek|Who sees a shortage before the planner?|Tin prices|john_maynard_keynes
john_maynard_keynes|When does guessing the crowd displace investment?|The newspaper beauty contest|friedrich_hayek
joseph_schumpeter|Which innovation destroys an incumbent’s advantage?|Railroads displacing coaches|karl_marx
albert_hirschman|Who loses a voice when dissatisfied members leave?|Declining railways|friedrich_hayek
erving_goffman|What does the audience never see?|Restaurant kitchens and dining rooms|marshall_mcluhan
blaise_pascal|What fear does constant activity conceal?|The king surrounded by amusements|rene_descartes
martin_luther|What happens when readers bypass an authorized interpreter?|Vernacular scripture|thomas_aquinas
fyodor_dostoevsky|When might someone choose harm to prove freedom?|The underground man and arithmetic|john_stuart_mill
leo_tolstoy|Whose habitual cooperation makes an order effective?|Napoleon in Russia|carl_von_clausewitz
isaiah_berlin|Which goods cannot be secured together?|Self-mastery and interference|jean_jacques_rousseau
vyasa|What duty survives uncertainty over rewards?|Arjuna’s dilemma|john_stuart_mill`;

const rows = new Map(guides.split('\n').map(line => {
  const [id,...fields] = line.split('|');
  return [id,fields];
}));
export function profilesFor(roster) {
  const ids = new Set(roster.map(t=>t.id));
  if (ids.size !== roster.length || ids.size !== rows.size) throw Error('Roster mismatch');
  return Object.fromEntries(roster.map(t=>{
    const [centralQuestion,example,rival] = rows.get(t.id);
    if (!ids.has(rival)) throw Error('Unknown rival for '+t.id);
    return [t.id,{
      name:t.name,centralQuestion,reasoningStyle:t.worldviewLens,
      historicalContext:[t.lifespan,t.originDetail,t.school],
      works:t.majorWorks,primaryMechanisms:t.textualMechanisms,
      canonicalExamples:[example],diagnosticQuestions:[centralQuestion,'Does the case escape this framework? '+t.blindSpotTriggers],
      commonMisreadings:t.bannedCliches,competingThinkers:[rival],
      suitableEvents:t.fallbackKeywords,counterevidence:t.blindSpotTriggers
    }];
  }));
}
export const profiles = profilesFor(THINKERS);
