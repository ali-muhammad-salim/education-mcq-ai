# SSC Islamiyat and Pakistan Studies

The four paper banks contain source URLs and digital questions for Classes IX and X. English and Urdu papers have separate source IDs. Option letters should be checked against the original version before sharing a key across languages.

- `key` without an editorial or matched source comes from the published key for that paper.
- `editorial` identifies a worked answer. `reason` explains the correct choice, and `explanations` contains separate explanations for A through D.
- `answerSource` identifies an identical question in another paper with a published key. Option order may differ. The matching script checks the complete stem and option content, skips figures and tables, and requires agreement among all source keys.
- `units` groups questions by chapter. `slo` identifies an outcome in the syllabus shown for the subject. `paperSlo` preserves an earlier code from the board key. `mapped` identifies an editorial mapping.
- `repeatGroup` joins reviewed repeats in chapter-wise practice. Full papers retain every occurrence.
- An Urdu entry with no digital questions remains linked as an original PDF. The Urdu import script extracts review candidates into the directory supplied by the reviewer. Its output needs visual checking for reading order, question boundaries, labels, verse text, diagrams and tables.

Run `node scripts/check-ssc-core.mjs` to verify the structure, numbering, answer references and image files. This validation does not establish subject accuracy or transcription fidelity.
