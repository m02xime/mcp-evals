# MCP eval report

Model `claude-haiku-5-5`, effort `medium`, 54 cases × 3 pass(es) per config, 514 s, total cost $0.464.

| Metric | no-tools | v1 | v2 |
|---|---:|---:|---:|
| **Pass rate** (± std dev across passes) | **99.4 %** ± 1.1 | **77.8 %** ± 8.1 | **86.4 %** ± 8.6 |
| Mean score (partial credit) | 0.997 | 0.898 | 0.904 |
| Cases always / sometimes / never passed | 53 / 1 / 0 | 37 / 11 / 6 | 38 / 16 / 0 |
| Input tokens / run | 23,064 | 8,035 | 13,450 |
| Output tokens / run | 620 | 904 | 678 |
| Cost / run | $0.0014 | $0.0007 | $0.0007 |
| Latency p50 / p95 | 2.8 s / 4.1 s | 4.8 s / 9.2 s | 4.1 s / 7.9 s |
| Model turns / run | 1 | 3.3 | 3.4 |
| Tool calls / run | 0 | 3.8 | 2.9 |
| Tools used (% of runs) | – | `chercher_factures` 100 %<br>`expliquer_ecart` 25.9 %<br>`rapprocher_paiement` 8 %<br>`solde_client` 52.5 % | `chercher_factures` 43.8 %<br>`expliquer_ecart` 37 %<br>`rapprocher_paiement` 100 %<br>`solde_client` 37.7 % |
| Errors | – | too many turns (1) | – |

## Pass rate by tag

| Tag | no-tools | v1 | v2 |
|---|---:|---:|---:|
| avoir_deduit | 100 % | 0 % | 75 % |
| double_paiement | 100 % | 88.9 % | 44.4 % |
| escompte | 100 % | 22.2 % | 55.6 % |
| facile | 100 % | 100 % | 100 % |
| montant_ambigu | 100 % | 44.4 % | 55.6 % |
| montant_seul | 100 % | 100 % | 100 % |
| moyen | 100 % | 100 % | 98.5 % |
| multi_factures | 94.4 % | 50 % | 88.9 % |
| paiement_partiel | 100 % | 83.3 % | 75 % |
| payeur_alias | 100 % | 100 % | 100 % |
| piege | 98.4 % | 42.9 % | 66.7 % |
| reference_courte | 100 % | 100 % | 100 % |
| reference_erronee | 100 % | 100 % | 100 % |
| reference_exacte | 100 % | 100 % | 100 % |
| sans_reference | 100 % | 100 % | 100 % |
| trop_percu | 100 % | 100 % | 83.3 % |

## Case-level differences vs `no-tools`

**v1**: better on 0 case(s), worse on 16.
- ❌ `avoir_deduit-1`: 100 % → 0 %
- ❌ `avoir_deduit-2`: 100 % → 0 %
- ❌ `avoir_deduit-3`: 100 % → 0 %
- ❌ `avoir_deduit-4`: 100 % → 0 %
- ❌ `double_paiement-3`: 100 % → 67 %
- ❌ `escompte-1`: 100 % → 0 %
- ❌ `escompte-2`: 100 % → 33 %
- ❌ `escompte-3`: 100 % → 33 %
- ❌ `montant_ambigu-2`: 100 % → 0 %
- ❌ `montant_ambigu-3`: 100 % → 33 %
- ❌ `multi_factures-1`: 100 % → 67 %
- ❌ `multi_factures-2`: 100 % → 33 %
- ❌ `multi_factures-3`: 100 % → 33 %
- ❌ `multi_factures-5`: 100 % → 67 %
- ❌ `multi_factures-6`: 100 % → 33 %
- ❌ `paiement_partiel-3`: 100 % → 33 %

**v2**: better on 1 case(s), worse on 16.
- ✅ `multi_factures-4`: 67 % → 100 %
- ❌ `avoir_deduit-1`: 100 % → 67 %
- ❌ `avoir_deduit-2`: 100 % → 67 %
- ❌ `avoir_deduit-3`: 100 % → 67 %
- ❌ `double_paiement-1`: 100 % → 33 %
- ❌ `double_paiement-2`: 100 % → 33 %
- ❌ `double_paiement-3`: 100 % → 67 %
- ❌ `escompte-1`: 100 % → 67 %
- ❌ `escompte-2`: 100 % → 67 %
- ❌ `escompte-3`: 100 % → 33 %
- ❌ `montant_ambigu-1`: 100 % → 67 %
- ❌ `montant_ambigu-2`: 100 % → 67 %
- ❌ `montant_ambigu-3`: 100 % → 33 %
- ❌ `multi_factures-2`: 100 % → 33 %
- ❌ `paiement_partiel-3`: 100 % → 67 %
- ❌ `paiement_partiel-4`: 100 % → 33 %
- ❌ `trop_percu-2`: 100 % → 67 %

## Failed runs

| Config | Case | Run | Why |
|---|---|---:|---|
| no-tools | multi_factures-4 | 2 | equals type_ecart: got paiement_partiel; numberClose montant_ecart: got 1571.41 |
| v1 | avoir_deduit-1 | 1 | setEquals avoirs: got [] |
| v1 | avoir_deduit-2 | 1 | setEquals avoirs: got [] |
| v1 | avoir_deduit-3 | 1 | setEquals avoirs: got []; equals type_ecart: got escompte |
| v1 | avoir_deduit-4 | 1 | too many turns |
| v1 | double_paiement-3 | 1 | setEquals factures: got [] |
| v1 | escompte-1 | 1 | setEquals factures: got []</optional>; setEquals avoirs: got ; equals type_ecart: got ; numberClose montant_ecart: got  |
| v1 | montant_ambigu-2 | 1 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | avoir_deduit-1 | 2 | setEquals avoirs: got [] |
| v1 | avoir_deduit-2 | 2 | setEquals avoirs: got [] |
| v1 | avoir_deduit-3 | 2 | setEquals avoirs: got []; equals type_ecart: got paiement_partiel |
| v1 | avoir_deduit-4 | 2 | setEquals factures: got ["F2026-0530","F2026-0462"]; setEquals avoirs: got []; equals type_ecart: got paiement_partiel; numberClose montant_ecart: got 2189.61 |
| v1 | escompte-1 | 2 | equals type_ecart: got paiement_partiel |
| v1 | escompte-2 | 2 | equals type_ecart: got paiement_partiel |
| v1 | escompte-3 | 2 | equals type_ecart: got paiement_partiel |
| v1 | montant_ambigu-2 | 2 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | montant_ambigu-3 | 2 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | multi_factures-1 | 2 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | multi_factures-2 | 2 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | multi_factures-3 | 2 | equals type_ecart: got inconnu |
| v1 | multi_factures-6 | 2 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | paiement_partiel-3 | 2 | setEquals factures: got [] |
| v1 | avoir_deduit-1 | 3 | setEquals avoirs: got [] |
| v1 | avoir_deduit-2 | 3 | setEquals avoirs: got [] |
| v1 | avoir_deduit-3 | 3 | setEquals avoirs: got []; equals type_ecart: got paiement_partiel |
| v1 | avoir_deduit-4 | 3 | setEquals factures: got ["F2026-0530","F2026-0462"]; setEquals avoirs: got []; equals type_ecart: got paiement_partiel; numberClose montant_ecart: got 2189.61 |
| v1 | escompte-1 | 3 | equals type_ecart: got paiement_partiel |
| v1 | escompte-2 | 3 | equals type_ecart: got paiement_partiel |
| v1 | escompte-3 | 3 | equals type_ecart: got paiement_partiel |
| v1 | montant_ambigu-2 | 3 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | montant_ambigu-3 | 3 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | multi_factures-2 | 3 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | multi_factures-3 | 3 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | multi_factures-4 | 3 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | multi_factures-5 | 3 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | multi_factures-6 | 3 | setEquals factures: got []; equals type_ecart: got inconnu |
| v1 | paiement_partiel-3 | 3 | setEquals factures: got []; equals type_ecart: got inconnu; numberClose montant_ecart: got 0 |
| v2 | double_paiement-1 | 1 | equals type_ecart: got inconnu; numberClose montant_ecart: got 0 |
| v2 | double_paiement-2 | 1 | setEquals factures: got []; equals type_ecart: got inconnu; numberClose montant_ecart: got 0 |
| v2 | double_paiement-3 | 1 | setEquals factures: got []; equals type_ecart: got inconnu; numberClose montant_ecart: got 0 |
| v2 | escompte-1 | 1 | setEquals factures: got []; equals type_ecart: got inconnu; numberClose montant_ecart: got 0 |
| v2 | escompte-2 | 1 | setEquals factures: got []; equals type_ecart: got inconnu; numberClose montant_ecart: got 0 |
| v2 | escompte-3 | 1 | setEquals factures: got []; equals type_ecart: got inconnu; numberClose montant_ecart: got 0 |
| v2 | montant_ambigu-1 | 1 | setEquals factures: got []; equals type_ecart: got inconnu |
| v2 | montant_ambigu-2 | 1 | setEquals factures: got []; equals type_ecart: got inconnu |
| v2 | montant_ambigu-3 | 1 | setEquals factures: got []; equals type_ecart: got inconnu |
| v2 | multi_factures-2 | 1 | setEquals factures: got []; equals type_ecart: got inconnu |
| v2 | avoir_deduit-1 | 2 | setEquals factures: got []; setEquals avoirs: got []; equals type_ecart: got inconnu; numberClose montant_ecart: got 0 |
| v2 | avoir_deduit-2 | 2 | setEquals factures: got []; setEquals avoirs: got []; equals type_ecart: got inconnu; numberClose montant_ecart: got 0 |
| v2 | avoir_deduit-3 | 2 | setEquals factures: got []; setEquals avoirs: got []; equals type_ecart: got inconnu; numberClose montant_ecart: got 0 |

… and 9 more (see results.json).
