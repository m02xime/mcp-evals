# mcp-lettrage: no tools vs tools v1 vs tools v2

Model `claude-haiku-5-5`, effort `medium`, 54 cases × 3 pass(es) per config, no-tools from the first run (it does not call the server), v1/v2 from the run at concurrency 1; total cost $0.510.

| Metric | no-tools | v1 | v2 |
|---|---:|---:|---:|
| **Pass rate** (± std dev across passes) | **99.4 %** ± 1.1 | **86.4 %** ± 1.1 | **99.4 %** ± 1.1 |
| Mean score (partial credit) | 0.997 | 0.946 | 0.995 |
| Cases always / sometimes / never passed | 53 / 1 / 0 | 46 / 1 / 7 | 53 / 1 / 0 |
| Input tokens / run | 23,064 | 6,891 | 10,820 |
| Output tokens / run | 620 | 879 | 570 |
| Cost / run | $0.0014 | $0.0008 | $0.0009 |
| Latency p50 / p95 | 2.8 s / 4.1 s | 4.9 s / 7.7 s | 3.7 s / 5.2 s |
| Model turns / run | 1 | 2.9 | 2.7 |
| Tool calls / run | 0 | 3.4 | 2.2 |
| Tool errors / run (runs affected) | 0 (0 %) | 0 (0 %) | 0 (0 %) |
| Tools used (% of runs) | – | `chercher_factures` 100 %<br>`expliquer_ecart` 30.2 %<br>`rapprocher_paiement` 12.3 %<br>`solde_client` 41.4 % | `chercher_factures` 23.5 %<br>`expliquer_ecart` 48.1 %<br>`rapprocher_paiement` 100 %<br>`solde_client` 40.1 % |
| Errors | – | – | – |

## Pass rate by tag

| Tag | no-tools | v1 | v2 |
|---|---:|---:|---:|
| avoir_deduit | 100 % | 0 % | 100 % |
| double_paiement | 100 % | 100 % | 100 % |
| escompte | 100 % | 0 % | 100 % |
| facile | 100 % | 97 % | 100 % |
| montant_ambigu | 100 % | 100 % | 100 % |
| montant_seul | 100 % | 100 % | 100 % |
| moyen | 100 % | 100 % | 100 % |
| multi_factures | 94.4 % | 100 % | 100 % |
| paiement_partiel | 100 % | 100 % | 91.7 % |
| payeur_alias | 100 % | 100 % | 100 % |
| piege | 98.4 % | 66.7 % | 98.4 % |
| reference_courte | 100 % | 100 % | 100 % |
| reference_erronee | 100 % | 100 % | 100 % |
| reference_exacte | 100 % | 94.4 % | 100 % |
| sans_reference | 100 % | 100 % | 100 % |
| trop_percu | 100 % | 100 % | 100 % |

## Case-level differences vs `no-tools`

**v1**: better on 1 case(s), worse on 8.
- ✅ `multi_factures-4`: 67 % → 100 %
- ❌ `avoir_deduit-1`: 100 % → 0 %
- ❌ `avoir_deduit-2`: 100 % → 0 %
- ❌ `avoir_deduit-3`: 100 % → 0 %
- ❌ `avoir_deduit-4`: 100 % → 0 %
- ❌ `escompte-1`: 100 % → 0 %
- ❌ `escompte-2`: 100 % → 0 %
- ❌ `escompte-3`: 100 % → 0 %
- ❌ `reference_exacte-1`: 100 % → 67 %

**v2**: better on 1 case(s), worse on 1.
- ✅ `multi_factures-4`: 67 % → 100 %
- ❌ `paiement_partiel-4`: 100 % → 67 %

## Failed runs

| Config | Case | Run | Why |
|---|---|---:|---|
| no-tools | multi_factures-4 | 2 | equals type_ecart: got paiement_partiel; numberClose montant_ecart: got 1571.41 |
| v1 | avoir_deduit-1 | 1 | setEquals avoirs: got [] |
| v1 | avoir_deduit-2 | 1 | setEquals avoirs: got [] |
| v1 | avoir_deduit-3 | 1 | setEquals avoirs: got []; equals type_ecart: got paiement_partiel |
| v1 | avoir_deduit-4 | 1 | setEquals factures: got ["F2026-0462","F2026-0530"]; setEquals avoirs: got []; equals type_ecart: got paiement_partiel; numberClose montant_ecart: got 2189.61 |
| v1 | escompte-1 | 1 | equals type_ecart: got paiement_partiel |
| v1 | escompte-2 | 1 | equals type_ecart: got paiement_partiel |
| v1 | escompte-3 | 1 | equals type_ecart: got paiement_partiel |
| v1 | reference_exacte-1 | 1 | setEquals factures: got ["F2026-0412"] |
| v1 | avoir_deduit-1 | 2 | setEquals avoirs: got [] |
| v1 | avoir_deduit-2 | 2 | setEquals avoirs: got [] |
| v1 | avoir_deduit-3 | 2 | setEquals avoirs: got []; equals type_ecart: got paiement_partiel |
| v1 | avoir_deduit-4 | 2 | setEquals factures: got ["F2026-0462","F2026-0530"]; setEquals avoirs: got []; equals type_ecart: got paiement_partiel; numberClose montant_ecart: got 2189.61 |
| v1 | escompte-1 | 2 | equals type_ecart: got paiement_partiel |
| v1 | escompte-2 | 2 | equals type_ecart: got paiement_partiel |
| v1 | escompte-3 | 2 | equals type_ecart: got paiement_partiel |
| v1 | avoir_deduit-1 | 3 | setEquals avoirs: got [] |
| v1 | avoir_deduit-2 | 3 | setEquals avoirs: got []; equals type_ecart: got paiement_partiel |
| v1 | avoir_deduit-3 | 3 | setEquals avoirs: got []; equals type_ecart: got paiement_partiel |
| v1 | avoir_deduit-4 | 3 | setEquals factures: got ["F2026-0462","F2026-0530"]; setEquals avoirs: got []; equals type_ecart: got paiement_partiel; numberClose montant_ecart: got 2189.61 |
| v1 | escompte-1 | 3 | equals type_ecart: got paiement_partiel |
| v1 | escompte-2 | 3 | equals type_ecart: got paiement_partiel |
| v1 | escompte-3 | 3 | equals type_ecart: got paiement_partiel |
| v2 | paiement_partiel-4 | 2 | setEquals factures: got []; equals type_ecart: got inconnu; numberClose montant_ecart: got 0 |
