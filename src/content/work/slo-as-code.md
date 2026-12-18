---
title: 'Paging on error-budget burn, not on raw thresholds'
figure: '9 min'
result: 'to page on a slowdown a p99 threshold alert missed'
mechanism: 'SLOs written once as code with Sloth, burn-rate alerts tested over their real windows with promtool, and failures induced live to prove them'
order: 9
draft: false
---

## Problem

A threshold alert such as "more than 5% of requests failing for 5 minutes" or "p99 above 500 ms"
answers the wrong question. It pages for a short blip that costs users almost nothing, and stays
quiet through a slow leak that spends a month's error budget in days. Whether to wake someone
should depend on how fast the error budget is being spent.

That needs the SLO written once and turned into rules by a tool, and each alert seen to fire for
the failure it is meant to catch and to stay quiet for the rest.

## What I did

I built this as a personal project on a local kind cluster, with no cloud account and no
cost, to see whether alerts written from SLOs page for the failures that matter and only those.
The code and the recorded runs are public:
[github.com/yashverma-cloud/slo-as-code](https://github.com/yashverma-cloud/slo-as-code).

A small Python service, instrumented with OpenTelemetry, runs under steady load with the
OpenTelemetry Collector, Prometheus, Alertmanager and Grafana, and its error rate and latency
can be set while it runs. A baseline with no faults, 12,014 requests without an error and a p99
of 24.3 ms, set the two SLOs: 99.5% of requests succeed, and 99% are answered within 100 ms,
over 30 days.

I wrote the SLOs once, in Sloth's format. Sloth turns them into recording rules and
multi-window, multi-burn-rate alerts, and CI fails if the committed rules differ from what it
generates. A page means 2% of the month's budget gone in an hour, or 5% in six hours; a ticket,
10% in a day or in three days.

The longest windows run to three days, so the proof comes in two halves:

- **Over the real windows.** promtool unit tests replay days of synthetic traffic through the
  generated rules: when each alert fires, when it resolves, and which failures it sits through.
- **Live.** I ran a copy of the SLOs on a clock 60 times faster and induced four failures: a
  one-minute outage, a 10% error burst, a slow 2% burn and a slowdown of every request. The
  copy's timings are real seconds on that faster clock, not production timings.

A rule test passed on one run and failed on the next: promtool evaluates rule groups in a random
order unless a test lists them, and Sloth puts an SLO's recordings and its alerts in separate
groups, so an alert could run before the numbers it reads. Every test now fixes the order, and
CI fails a test that leaves a group out. A self-test plants 25 known errors and fails unless
each one is caught.

## Result

In the live run, a threshold alert on a 5% error rate paged on a 10-minute burst that spent
0.47% of the month's error budget, and never fired on a slow 2% burn that, kept up, would spend
the budget four times over. Its p99 twin stayed quiet through a slowdown that made 99.99% of
requests slower than the SLO's 100 ms: the p99 rose to 248 ms, under its 500 ms line.

Over the real windows, the burn-rate alerts sit through that burst unless it lasts 44 minutes,
open a ticket on the slow burn at 18 hours and never page for it, and page 9 minutes into the
slowdown. Live, the availability page on the real windows stayed quiet through the burst and
the outage, and the faster copy ticketed the slow burn and paged on the slowdown.

From a fresh clone, with Docker's image cache kept, two commands installed the pinned tools and
built the whole stack in under ten minutes (55 and 522 seconds), and every check passed. All of
this ran on one laptop; nothing was deployed to a cloud.

Where it stops: one node, an alert log instead of a pager, and one run per failure. The times
over the real windows come from promtool's synthetic series, which have no scrape or notification
delay, so a real page would arrive up to about a minute after them. On a new cluster the longest
windows read high, so tickets fire early until it has run for three days.
