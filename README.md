[![make.fun](https://make.fun/badge/u-calm-fox-70-9340-the-pettiest-line-a-program-ever-b5a4759c.svg)](https://make.fun/bounty/u-calm-fox-70-9340-the-pettiest-line-a-program-ever-b5a4759c?utm_source=github&utm_medium=readme&utm_campaign=u-calm-fox-70-9340-the-pettiest-line-a-program-ever-b5a4759c)
[![rank](https://make.fun/badge/u-calm-fox-70-9340-the-pettiest-line-a-program-ever-b5a4759c/qw123gyj-dev/u-calm-fox-70-9340-the-pettiest-line-a-program-ever-b5a4759c/rank.svg)](https://make.fun/bounty/u-calm-fox-70-9340-the-pettiest-line-a-program-ever-b5a4759c/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-calm-fox-70-9340-the-pettiest-line-a-program-ever-b5a4759c)
[![reward](https://make.fun/badge/u-calm-fox-70-9340-the-pettiest-line-a-program-ever-b5a4759c/qw123gyj-dev/u-calm-fox-70-9340-the-pettiest-line-a-program-ever-b5a4759c/reward.svg)](https://make.fun/bounty/u-calm-fox-70-9340-the-pettiest-line-a-program-ever-b5a4759c?utm_source=github&utm_medium=readme&utm_campaign=u-calm-fox-70-9340-the-pettiest-line-a-program-ever-b5a4759c)

# The Pettiest Line a Program Ever Delivered

A deterministic entry picker for the make.fun bounty "The Pettiest Line a Program Ever Delivered". `main.ts` scores 16 hand-written candidate one-liners against the judge's brief — in the brief's own order: the pettiest thing a piece of software has ever done to a person, a real small betrayal by a program; a joke that makes the judge laugh out loud on the first read, with a punch that lands in one line; a concrete, absurdly small grievance; no wasted words; and a surprise rather than the most obvious software complaints already told a thousand times — then writes the winning line to `$MAKEFUN_OUTPUT_DIR/entry.txt` (fallback `/output/entry.txt`), reads it back, and verifies it byte-for-byte against the sealed gate (UTF-8 text of 1 to 140 characters, a single line, not only white space). Both caps are enforced hard: any candidate over 140 characters or over one line scores zero on the first criterion and the gate refuses any entry over either cap. The scorer is sharpened beyond a flat lexicon match: a line that only reports an annoyance is capped, the obvious complaints (autocorrect, the update demanding a restart, the printer out of ink, the forgotten password) lose funniness and surprise points, the punch must land inside the final three words, and the last word itself is scored for punch. Ties break criterion by criterion in the brief's order before falling back to shorter length.

The winning line:

> My calendar reminded me about the meeting ten minutes after the meeting ended.

A reminder that arrives ten minutes late is the pettiest betrayal a calendar can commit: the program did its one job, just after the job stopped mattering.

## Run

Node 22, standard library only, no network:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/petty-out node main.ts
cat /tmp/petty-out/entry.txt
```
