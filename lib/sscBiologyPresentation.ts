import type { QuestionData } from '@/lib/paperDataService';

type Table = { headings: string[]; rows: string[][]; rowHeading?: string };

function splitRows(headings: string[], rows: string, divider = '; '): Table {
  return { headings, rows: rows.split('|').map(row => row.split(divider)) };
}

const tables: Record<string, Table> = {
  'IX-2026/20': splitRows(['External intercostal muscles', 'Diaphragm muscles'], 'Contract; Contract|Relax; Relax|Contract; Relax|Relax; Contract'),
  'IX-2026/22': splitRows(['Lock', 'Key'], 'Protein; Smaller peptides|Trypsin; Protein|Trypsin; Smaller peptides|Protein; Trypsin'),
  'IX-2026/29': splitRows(['X', 'Y'], 'Ammonia; Urea|Urea; Ammonia|Nitrate; Ammonia|Urea; Nitrate'),
  'IX-2026/30': splitRows(['Region', 'Surface area (m²)'], 'I; 0.25|II; 0.75|III; 2.00|IV; 32.00'),
  'IX-2026/37': splitRows(['Tissue fluid', 'Lymph'], 'Lower oxygen; Higher oxygen|Fewer lymphocytes; More lymphocytes|More protein; Less protein|Fewer red cells; More red cells'),
  'IX-2026/38': splitRows(['X', 'Y', 'Z'], 'Cortex; Xylem; Phloem|Cortex; Phloem; Xylem|Phloem; Xylem; Cortex|Xylem; Phloem; Cortex'),
  'IX-2026/39': splitRows(['Tears', 'Stomach juice'], 'Acid; Antibiotics|Antibiotics; Antibodies|Antibodies; Lysozyme|Lysozyme; Acid'),
  'IX-2021/9': splitRows(['Number', 'Function'], 'Single; Transports nutrients throughout the cell|Multiple; Maintains cell shape|Multiple; Stores nutrients|Single; Synthesises enzymes'),
  'IX-2021/18': splitRows(['X', 'Y'], 'Glycolysis; Carbon dioxide|Glycolysis; Water|Alcoholic fermentation; Carbon dioxide|Alcoholic fermentation; Water'),
  'IX-2021/22': splitRows(['Pressure in thoracic cavity', 'Volume of thoracic cavity'], 'Increases; Increases|Increases; Decreases|Decreases; Increases|Decreases; Decreases'),
  'IX-2021/28': splitRows(['Enzyme I', 'Enzyme II'], 'Stomach; Mouth|Mouth; Duodenum|Duodenum; Stomach|Duodenum; Mouth'),
  'IX-2021/30': splitRows(['Identification of Y', 'Composition of fluid inside Y'], 'Hepatic vein; Glucose|Hepatic vein; Glycogen|Hepatic portal vein; Glucose|Hepatic portal vein; Glycogen'),
  'IX-2021/35': splitRows(['Rate of absorption', 'Rate of transpiration'], 'Decreases; Increases|Increases; Decreases|Decreases; Decreases|Increases; Increases'),
  'IX-2021/39': splitRows(['X', 'Y'], 'Open; Open|Closed; Open|Closed; Closed|Open; Closed'),
  'IX-2021/44': splitRows(['Identification', 'Reason'], 'I; Received light necessary for starch formation|I; Stored starch converted into maltose|II; Received carbon dioxide to form sucrose|II; Used its stored starch'),
  'IX-2017/2': splitRows(['I', 'II', 'III'], 'Oxygen; Carbon; Hydrogen|Carbon; Oxygen; Hydrogen|Hydrogen; Carbon; Oxygen|Carbon; Hydrogen; Oxygen'),
  'IX-2017/11': splitRows(['Simple tissue', 'Compound tissue'], 'Collenchyma; Xylem|Phloem; Epidermis|Epidermis; Collenchyma|Xylem; Phloem'),
  'IX-2017/15': splitRows(['Cell shrinkage', 'Chromatin condensation', 'Lysosomal leakage'], 'No; No; Yes|No; Yes; Yes|Yes; Yes; No|Yes; No; No'),
  'IX-2017/20': splitRows(['X', 'Y'], 'Glycolysis; Carbon dioxide|Glycolysis; ATP|Alcoholic fermentation; Carbon dioxide|Alcoholic fermentation; ATP'),
  'IX-2017/22': splitRows(['P', 'Q'], 'Contracted; Relaxed|Relaxed; Contracted|Contracted; Contracted|Relaxed; Relaxed'),
  'IX-2017/23': splitRows(['Rate of absorption', 'Rate of transpiration'], 'Increases; Decreases|Decreases; Increases|Decreases; Decreases|Increases; Increases'),
  'IX-2017/24': splitRows(['Nucleus', 'Pigment', 'Life span'], 'Absent; Absent; 7–8 days|Present; Absent; 120 days|Absent; Present; 7–8 days|Present; Present; 120 days'),
  'IX-2018/6': splitRows(['P', 'Q'], 'Lipid bilayer; Nucleic acid|Protein coat; Nucleic acid|Protein coat; Glycolipid|Lipid bilayer; Glycolipid'),
  'IX-2018/24': splitRows(['Blood group A', 'Blood group B', 'Blood group AB', 'Blood group O'], 'Yes; No; Yes; No|Yes; No; No; Yes|No; Yes; Yes; No|No; Yes; No; Yes'),
  'IX-2019/22': splitRows(['Dietary source', 'Function'], 'Red meat and egg yolk; Helps wounds heal|Cheese and cabbage; Helps wounds heal|Cheese and cabbage; Helps transport oxygen|Red meat and egg yolk; Helps transport oxygen'),
  'IX-2022/17': splitRows(['I', 'II', 'III'], 'Palisade mesophyll cell; Spongy mesophyll cell; Guard cell|Guard cell; Palisade mesophyll cell; Spongy mesophyll cell|Spongy mesophyll cell; Guard cell; Palisade mesophyll cell|Spongy mesophyll cell; Palisade mesophyll cell; Guard cell'),
  'IX-2022/23': splitRows(['Component of a secretion', 'Source of secretion'], 'Mucus; Stomach|Trypsinogen; Pancreas|Bicarbonates; Pancreas|Pepsinogen; Stomach'),
  'IX-2022/40': splitRows(['Nucleus', 'Pigment', 'Life span'], 'Absent; Absent; 7–8 days|Present; Absent; 120 days|Absent; Present; 7–8 days|Present; Present; 120 days'),
  'IX-2022/43': splitRows(['Salt solution', 'Initial mass (g)', 'Final mass (g)'], 'I; 12; 15|II; 12; 12|III; 12; 8|IV; 12; 6'),
  'IX-2022/48': { ...splitRows(['Colour of precipitate'], 'Green|Yellow|Brown|Red'), rowHeading: 'Test tube' },
  'IX-2024/29': splitRows(['Movement of larynx', 'Passage to trachea'], 'Up; Open|Up; Closed|Down; Open|Down; Closed'),
  'IX-2024/34': splitRows(['Trypsin', 'Pepsin'], 'Ileum; Colon|Stomach; Duodenum|Colon; Ileum|Duodenum; Stomach'),
  'IX-2024/40': splitRows(['Carbon dioxide concentration', 'Blood pressure'], 'High; High|Low; High|High; Low|Low; Low'),
  'IX-MODEL-2026/6': splitRows(['P', 'Q'], 'Lipid bilayer; Nucleic acid|Protein coat; Nucleic acid|Protein coat; Glycolipid|Lipid bilayer; Glycolipid'),
  'IX-MODEL-2026/9': splitRows(['Algae', 'Bacilli', 'Mushrooms', 'Jellyfish'], 'Fungi; Protista; Plantae; Animalia|Protista; Monera; Fungi; Animalia|Protista; Monera; Animalia; Fungi|Plantae; Protista; Fungi; Animalia'),
  'IX-MODEL-2026/31': splitRows(['R', 'S'], 'Cambium; Phloem|Xylem; Pith|Phloem; Xylem|Cambium; Pith'),
  'IX-MODEL-2026/32': splitRows(['Rate of absorption', 'Rate of transpiration'], 'Decreases; Increases|Increases; Decreases|Decreases; Decreases|Increases; Increases'),
  'IX-MODEL-2026/33': splitRows(['Nucleus', 'Pigment', 'Life span (days)'], 'Absent; Absent; 7–8|Present; Absent; 120|Absent; Present; 7–8|Present; Present; 120'),
  'IX-MODEL-2026/34': splitRows(['Blood group A', 'Blood group B', 'Blood group AB', 'Blood group O'], 'Yes; No; Yes; No|Yes; No; No; Yes|No; Yes; Yes; No|No; Yes; No; Yes'),
  'X-2017/14': splitRows(['Mother', 'Father'], 'Homozygous free; Heterozygous free|Heterozygous free; Heterozygous free|Homozygous free; Homozygous attached|Heterozygous free; Homozygous attached'),
  'X-2021/12': splitRows(['Glucagon level', 'Insulin level'], 'Decreases; Increases|Increases; Decreases|Decreases; Decreases|Increases; Increases'),
  'X-2021/31': splitRows(['Parent phenotype', 'Offspring phenotype'], 'Straight and curly hair texture; Wavy hair|Red and white Japanese four o’clock plants; Pink colour|AB and A blood group; AB blood group|Free earlobe and attached earlobe; Free earlobe'),
  'X-2021/34': splitRows(['Organism', 'Trophic level'], 'Hawk; Secondary consumer|Snake; Primary consumer|Grass; Primary consumer|Mouse; Secondary consumer'),
  'X-2021/40': splitRows(['Logo I', 'Logo II'], 'Reuse; Recycle|Recycle; Reduce|Reduce; Reuse|Recycle; Reuse'),
  'X-2022/10': splitRows(['Gland', 'Location'], 'Adrenal gland; Liver|Pituitary gland; Brain|Pancreas; Stomach|Thyroid gland; Abdomen'),
  'X-2022/18': splitRows(['X', 'Y'], 'Mitosis; Meiosis|Mitosis; Mitosis|Meiosis; Meiosis|Meiosis; Mitosis'),
  'X-2022/25': splitRows(['Genotype of red flower Y', 'Unknown phenotype of flower Z'], 'RR; Red|Rr; Red|RR; White|Rr; White'),
  'X-2022/27': splitRows(['I', 'II', 'III'], 'Gene; DNA; Chromosome|Chromatid; Gene; Chromatin|Chromosome; Chromatin; DNA|Gene; Chromosome; Chromatid'),
  'X-2022/35': splitRows(['Parasites are mostly less in number', 'Host is not killed immediately', 'Parasitism is done for food and shelter'], 'True; False; True|False; True; True|True; False; False|False; True; False'),
  'X-2023/4': splitRows(['Cytokinesis in animal cells', 'Cytokinesis in plant cells'], 'It is the last stage of cell division.; It occurs during interphase.|Daughter cells receive equal amounts of cytoplasm.; Daughter cells receive unequal amounts of cytoplasm.|Cleavage furrow forms at the equatorial plane.; Phragmoplast forms at the equatorial plane.|Contractile ring causes the division of the cell.; Spindle apparatus causes the division of the cell.'),
  'X-2023/12': splitRows(['Disorder of eyes', 'Treatment'], 'Long-sightedness; Convex lens|Long-sightedness; Concave lens|Short-sightedness; Convex lens|Short-sightedness; Concave lens'),
  'X-2023/15': splitRows(['Hormone at point X', 'Hormone at point Y'], 'Estrogen; Progesterone|Insulin; Glucagon|Glucagon; Insulin|Progesterone; Estrogen'),
  'X-2023/17': splitRows(['Number of nuclei', 'Number of cells'], '8; 6|8; 7|4; 4|3; 4'),
  'X-2023/22': splitRows(['Movement I', 'Movement II'], 'Flexion; Extension|Flexion; Flexion|Extension; Extension|Extension; Flexion'),
  'X-2023/29': splitRows(['Red-skinned apple : Yellow-skinned apple'], '1 : 1|2 : 1|3 : 1|1 : 3'),
  'X-2023/39': splitRows(['Disease', 'Causative agent'], 'Ascariasis; Roundworm|Typhoid; Bacterium|Dandruff; Fungus|Measles; Virus'),
  'X-2025/13': splitRows(['Gland', 'Adjacent organ'], 'Adrenal gland; Liver|Pituitary gland; Brain|Pancreas; Kidney|Thyroid gland; Stomach'),
  'X-2025/16': splitRows(['Diagram I', 'Diagram II'], 'Budding; Suckering|Suckering; Budding|Stem cutting; Grafting|Grafting; Stem cutting'),
  'X-MODEL-2027/7': splitRows(['I', 'II'], 'Cerebellum; Pons|Cerebrum; Pons|Cerebellum; Medulla oblongata|Cerebrum; Medulla oblongata'),
  'X-MODEL-2027/16': splitRows(['Condition of biceps during flexion', 'Condition of biceps during extension'], 'Relaxed; Relaxed|Contracted; Relaxed|Relaxed; Contracted|Contracted; Contracted'),
  'X-MODEL-2027/28': splitRows(['Genotype of seed I', 'Genotype of seed II'], 'Homozygous; Homozygous|Homozygous; Heterozygous|Heterozygous; Homozygous|Heterozygous; Heterozygous'),
};

// These repeats ask for the same task with equivalent data and answer options.
const repeats: Record<string, string[]> = {
  'wilting-recovery': ['IX-2017/23', 'IX-2021/35', 'IX-MODEL-2026/32'],
  'platelet-properties': ['IX-2017/24', 'IX-2022/40', 'IX-MODEL-2026/33'],
  'abo-donor-group-b': ['IX-2018/24', 'IX-2025/36', 'IX-MODEL-2026/34'],
  'virus-labels-p-q': ['IX-2018/6', 'IX-MODEL-2026/6'],
  'five-kingdom-organisms': ['IX-2023/5', 'IX-MODEL-2026/9'],
  'cube-surface-volume': ['IX-2023/14', 'IX-MODEL-2026/16'],
  'pepsin-trypsin-graphs': ['IX-2018/17', 'IX-MODEL-2026/22'],
  'fat-droplet-process': ['IX-2018/22', 'IX-2021/31', 'IX-MODEL-2026/30'],
  'brain-labels-cerebellum-pons': ['X-2019/7', 'X-MODEL-2027/7'],
  'iris-circular-muscles': ['X-2019/8', 'X-MODEL-2027/8'],
  'biceps-flexion-extension': ['X-2019/10', 'X-MODEL-2027/16'],
  'amoeba-asexual-offspring': ['X-2019/12', 'X-MODEL-2027/17'],
  'homologous-chromosome-alleles': ['X-2019/15', 'X-MODEL-2027/24'],
  'spinal-reflex-pathway': ['X-2017/7', 'X-2021/8', 'X-MODEL-2027/11'],
  'double-fertilisation-product': ['X-2017/12', 'X-2025/17', 'X-MODEL-2027/20'],
  'round-seed-cross': ['X-2019/16', 'X-MODEL-2027/28'],
  'independent-assortment-gametes': ['X-2019/17', 'X-MODEL-2027/29'],
  'largest-biomass-food-chain': ['X-2019/20', 'X-MODEL-2027/32'],
  'digestive-enzyme-curves': ['IX-2021/28', 'IX-2025/31'],
};

const duplicateKeys = new Map(Object.entries(repeats).flatMap(([key, questions]) =>
  questions.map(question => [question, 'akueb-ssc-biology-' + key] as const)));

const writtenRepeats: Record<string, string> = {
  'BIO-X-2018-P2/8a': 'vegetative-propagation-onion-ginger',
  'BIO-X-2024-P2/5b': 'vegetative-propagation-onion-ginger',
  'BIO-IX-2018-P2/3': 'draw-four-chromosomes-meiosis',
  'BIO-X-MODEL-2027-P2/1': 'draw-four-chromosomes-meiosis',
  'BIO-IX-2018-P2/4': 'duodenal-enzyme-classification',
  'BIO-IX-2025-P2/5': 'duodenal-enzyme-classification',
};

export function presentSscBiologyQuestion(paperCode: string, question: QuestionData): QuestionData {
  if (!/^BIO-(IX|X)-/.test(paperCode)) return question;
  const mcq = question.questionType === 'MULTIPLE_CHOICE';
  const reference = paperCode.slice(4, -3) + '/' + question.questionNumber;
  const table = mcq ? tables[reference] : undefined;
  const duplicate = mcq ? duplicateKeys.get(reference) : writtenRepeats[paperCode + '/' + question.questionNumber];
  if (!table && !duplicate) return question;

  const sourceRegion = duplicate ? { ...question.sourceRegion, reviewed_duplicate_key: duplicate } : question.sourceRegion;
  if (!table) return { ...question, sourceRegion };
  const header = [table.rowHeading ?? 'Option', ...table.headings];
  const tableRows = [header, header.map(() => '---'), ...table.rows.map((row, index) => ['ABCD'[index], ...row])];
  const questionText = question.questionText + '\n\n' + tableRows.map(row => '| ' + row.join(' | ') + ' |').join('\n');
  return { ...question, questionText, sourceRegion: { ...sourceRegion, quiz_stem: questionText } };
}
