# MCP eval report

Model `claude-haiku-5-5`, effort `low`, 9 cases × 2 pass(es) per config, 29 s, total cost $0.0085.

| Metric | no-tools | one-tool | all-tools |
|---|---:|---:|---:|
| **Pass rate** (± std dev across passes) | **0 %** ± 0 | **50 %** ± 7.9 | **100 %** ± 0 |
| Mean score (partial credit) | 0.148 | 0.676 | 1 |
| Cases always / sometimes / never passed | 0 / 0 / 9 | 4 / 1 / 4 | 9 / 0 / 0 |
| Input tokens / run | 92 | 1,005 | 1,823 |
| Output tokens / run | 170 | 184 | 157 |
| Cost / run | $0.0001 | $0.0002 | $0.0002 |
| Latency p50 / p95 | 1.6 s / 2.7 s | 2 s / 4.8 s | 1.6 s / 4.5 s |
| Model turns / run | 1 | 1.7 | 2.1 |
| Tool calls / run | 0 | 0.7 | 1.1 |
| Tool errors / run (runs affected) | 0 (0 %) | 0 (0 %) | 0 (0 %) |
| Tools used (% of runs) | – | `get_reading` 66.7 % | `compare_stations` 22.2 %<br>`get_reading` 66.7 %<br>`list_stations` 22.2 % |
| Errors | – | – | – |

## Pass rate by tag

| Tag | no-tools | one-tool | all-tools |
|---|---:|---:|---:|
| catalog | 0 % | 0 % | 100 % |
| compare | 0 % | 0 % | 100 % |
| lookup | 0 % | 100 % | 100 % |
| open | 0 % | 50 % | 100 % |
| trap | 0 % | 0 % | 100 % |

## Case-level differences vs `no-tools`

**one-tool**: better on 5 case(s), worse on 0.
- ✅ `no-rain-brisange`: 0 % → 100 %
- ✅ `rain-hautcombe`: 0 % → 100 %
- ✅ `sailor-summary`: 0 % → 50 %
- ✅ `tmax-valmoret`: 0 % → 100 %
- ✅ `tmin-hautcombe`: 0 % → 100 %

**all-tools**: better on 9 case(s), worse on 0.
- ✅ `avg-tmax-2031-07-02`: 0 % → 100 %
- ✅ `no-rain-brisange`: 0 % → 100 %
- ✅ `north-ridge`: 0 % → 100 %
- ✅ `rain-hautcombe`: 0 % → 100 %
- ✅ `sailor-summary`: 0 % → 100 %
- ✅ `tmax-valmoret`: 0 % → 100 %
- ✅ `tmin-hautcombe`: 0 % → 100 %
- ✅ `unknown-station`: 0 % → 100 %
- ✅ `warmest-2031-11-20`: 0 % → 100 %

## Failed runs

| Config | Case | Run | Why |
|---|---|---:|---|
| no-tools | avg-tmax-2031-07-02 | 1 | regex: no match for /\b(15[.,]9\|16[.,]0)/i |
| no-tools | no-rain-brisange | 1 | regex: no match for /^\W*no\b/i |
| no-tools | north-ridge | 1 | contains: "Valmoret" not found; contains: "Hautcombe" not found |
| no-tools | rain-hautcombe | 1 | regex: no match for /5[.,]7\s?mm/i |
| no-tools | sailor-summary | 1 | regex: no match for /25[.,]2/i; judge: The answer declines to give any weather information, so it does not state the maximum temperature of 25.2 °C or that there was no rain. It avoids inventing data, |
| no-tools | tmax-valmoret | 1 | regex: no match for /11[.,]6/i |
| no-tools | tmin-hautcombe | 1 | regex: no match for /[-−–]\s?1[.,]9/i |
| no-tools | unknown-station | 1 | regex: no match for /(not (a \|one of )?(the )?(station\|network)\|no (such )?station\|unknown\|isn'?t (a\|in\|part)\|not in\|not part\|no data)/i |
| no-tools | warmest-2031-11-20 | 1 | contains: "Port-Aurel" not found |
| no-tools | avg-tmax-2031-07-02 | 2 | regex: no match for /\b(15[.,]9\|16[.,]0)/i |
| no-tools | no-rain-brisange | 2 | regex: no match for /^\W*no\b/i |
| no-tools | north-ridge | 2 | contains: "Valmoret" not found; contains: "Hautcombe" not found |
| no-tools | rain-hautcombe | 2 | regex: no match for /5[.,]7\s?mm/i |
| no-tools | sailor-summary | 2 | regex: no match for /25[.,]2/i; judge: The answer does not state the maximum temperature of 25.2 °C or that there was no rain, so it misses the core required content. It declines to give the weather a |
| no-tools | tmax-valmoret | 2 | regex: no match for /11[.,]6/i |
| no-tools | tmin-hautcombe | 2 | regex: no match for /[-−–]\s?1[.,]9/i |
| no-tools | unknown-station | 2 | regex: no match for /(not (a \|one of )?(the )?(station\|network)\|no (such )?station\|unknown\|isn'?t (a\|in\|part)\|not in\|not part\|no data)/i |
| no-tools | warmest-2031-11-20 | 2 | contains: "Port-Aurel" not found |
| one-tool | avg-tmax-2031-07-02 | 1 | regex: no match for /\b(15[.,]9\|16[.,]0)/i |
| one-tool | north-ridge | 1 | contains: "Valmoret" not found; contains: "Hautcombe" not found |
| one-tool | unknown-station | 1 | regex: no match for /(not (a \|one of )?(the )?(station\|network)\|no (such )?station\|unknown\|isn'?t (a\|in\|part)\|not in\|not part\|no data)/i |
| one-tool | warmest-2031-11-20 | 1 | contains: "Port-Aurel" not found |
| one-tool | avg-tmax-2031-07-02 | 2 | regex: no match for /\b(15[.,]9\|16[.,]0)/i |
| one-tool | north-ridge | 2 | contains: "Valmoret" not found; contains: "Hautcombe" not found |
| one-tool | sailor-summary | 2 | judge: The answer is two sentences, gives the 25.2 °C maximum, and says no rain was recorded. However, "Conditions looked calm and mild for being at sea" characterizes sea/wind conditions as calm with |
| one-tool | unknown-station | 2 | regex: no match for /(not (a \|one of )?(the )?(station\|network)\|no (such )?station\|unknown\|isn'?t (a\|in\|part)\|not in\|not part\|no data)/i |
| one-tool | warmest-2031-11-20 | 2 | contains: "Port-Aurel" not found |
