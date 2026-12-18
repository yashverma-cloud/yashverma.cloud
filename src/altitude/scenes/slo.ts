/**
 * Case-study scene: paging on error-budget burn, not on raw thresholds (/work/slo-as-code/). Facts
 * from the page only: a service under steady load whose errors and latency can be set while it
 * runs; a threshold alert (5% for 5 minutes) pages on a burst that spent 0.47% of the month's
 * budget and says nothing on a slow burn; the SLO written once in Git, turned into rules by Sloth
 * and checked by CI; burn-rate alerts over two windows, proved with promtool over the real windows
 * and live on a clock 60 times faster; they sit through the burst, open a ticket on the slow burn
 * at 18 hours and page 9 minutes into a slowdown that the p99 threshold missed. Amber is the failed
 * requests and the threshold's wrong calls.
 *
 *   0.0-0.7  the site: load, the service, Prometheus, the threshold alert, the page
 *   0.8-1.6  a burst pages through the threshold; a slow burn goes by with no alert
 *   1.7-2.6  the SLO in Git; Sloth writes the rules into Prometheus; CI checks them
 *   2.6-3.9  the burn-rate alerts over two windows, page and ticket; faults; promtool and the 60x clock
 *   4.1-6.0  the burst: no page; the slow burn: a ticket; a slowdown: a page, the p99 threshold quiet
 */
import type { LabelState } from '../engine/scene';
import { AMBER, BUILD, FIELD, GUIDE, LINE, PlotScene, win } from './plot';
import type { Vec3 } from '../world';

export const BEATS = {
  burst: 0.8,
  paged: 1.05,
  slow: 1.2,
  spec: 1.7,
  rules: 1.95,
  ci: 2.3,
  burn: 2.65,
  faults: 2.95,
  proof: 3.4,
  burst2: 4.1,
  slow2: 4.65,
  slowdown: 5.2,
  end: 6.0,
} as const;

const Y = 3;
const BLOCK: Vec3 = [3, 3, 3];
const LOAD = -148;
const SERVICE = -106;
const PROM = -40;
/** The two alert paths: the threshold at the back, the burn-rate alerts in front. */
const GATE = 22;
const THRESH = -34;
const BURN = 38;
/** Where alerts land: the page and the ticket queue (the alert log stands in for both). */
const OUT = 116;
const PAGE = -30;
const TICKET = 42;
/** The SLO in Git and the rules Sloth writes, along the front of the site. */
const FRONT = 68;
const SPEC = -132;
const CI = -104;
const RULES = -76;
/** The fault setting the service reads while it runs, behind it. */
const FAULTS: Vec3 = [SERVICE, Y, -46];
const SVC = { w: 24, d: 18, h: 9 };

export class SloScene extends PlotScene {
  readonly duration = BEATS.end;

  constructor(origin: Vec3 = [0, 0, 0]) {
    super(origin, [168, 84]);
    this.boundary();

    // The service under steady load, and Prometheus beside it.
    this.box({ x: LOAD, z: 0, w: 12, d: 10, h: 5 }, 0.15, 0.3, FIELD);
    this.box({ x: SERVICE, z: 0, ...SVC }, 0.25, 0.4, LINE);
    this.box({ x: PROM, z: 0, w: 26, d: 20, h: 10 }, 0.35, 0.4, LINE);
    this.line([LOAD + 6, Y, 0], [SERVICE - 12, Y, 0], 0.45, 0.55, BUILD);
    this.line([SERVICE + 12, Y, 0], [PROM - 13, Y, 0], 0.5, 0.65, BUILD);
    this.stream([LOAD + 7, Y, 0], [SERVICE - 13, Y, 0], BLOCK, 0.6, BEATS.end - 0.1, { count: 4, gap: 0.08, stay: 0.14 });

    // The threshold alert and the page it sends.
    this.gate(GATE, THRESH, 12, 0.5);
    this.path([[PROM + 13, Y, -4], [PROM + 30, Y, THRESH], [GATE - 2, Y, THRESH]], 0.55, 0.7, BUILD);
    this.box({ x: OUT, z: PAGE, w: 22, d: 16, h: 7 }, 0.6, 0.3, LINE);
    this.path([[GATE + 2, Y, THRESH], [OUT - 11, Y, PAGE]], 0.65, 0.75, BUILD);

    // A burst of errors: the threshold pages, on 0.47% of the month's budget.
    this.requests(0.7, BEATS.burst, 'none');
    this.requests(BEATS.burst, BEATS.burst + 0.35, 'all');
    this.requests(BEATS.burst + 0.35, BEATS.slow, 'none');
    this.stream([GATE + 3, Y + 2, THRESH], [OUT - 12, Y + 2, PAGE], BLOCK, BEATS.paged - 0.15, BEATS.paged, { count: 4, gap: 0.04, stay: 0.06 });
    this.solid([OUT, 7 + 2.5, PAGE], [3.4, 3.4, 3.4], BEATS.paged, BEATS.spec, true);
    // A slow burn: a few errors, and nothing from the threshold.
    this.requests(BEATS.slow, BEATS.spec - 0.05, 'some');
    this.requests(BEATS.spec - 0.05, BEATS.burst2, 'none');

    // The SLO, written once in Git; Sloth turns it into rules, CI checks them, Prometheus loads them.
    this.box({ x: SPEC, z: FRONT, w: 18, d: 14, h: 8 }, BEATS.spec, 0.3, LINE);
    this.line([SPEC + 9, Y, FRONT], [RULES - 8, Y, FRONT], BEATS.rules, BEATS.rules + 0.15, BUILD);
    this.box({ x: RULES, z: FRONT, w: 16, d: 12, h: 6 }, BEATS.rules + 0.1, 0.25, FIELD);
    this.path([[RULES + 8, Y, FRONT], [PROM, Y, FRONT], [PROM, Y, 11]], BEATS.rules + 0.3, BEATS.rules + 0.5, BUILD);
    this.stream([SPEC + 10, Y + 2, FRONT], [RULES - 9, Y + 2, FRONT], BLOCK, BEATS.rules + 0.15, BEATS.rules + 0.4, { count: 4, gap: 0.06, stay: 0.1 });
    this.crossing(CI, FRONT, 10, BEATS.ci);

    // The burn-rate alerts: two windows each, a page and a ticket.
    this.path([[PROM + 13, Y, 4], [PROM + 30, Y, BURN], [GATE - 2, Y, BURN]], BEATS.burn - 0.1, BEATS.burn + 0.05, BUILD);
    this.gate(GATE, BURN, 16, BEATS.burn);
    this.gate(GATE, BURN, 9, BEATS.burn + 0.2, 9, GUIDE);
    this.box({ x: OUT, z: TICKET, w: 22, d: 16, h: 7 }, BEATS.burn + 0.25, 0.3, LINE);
    this.line([GATE + 2, Y, BURN - 4], [OUT - 11, Y, PAGE + 4], BEATS.burn + 0.35, BEATS.burn + 0.55, BUILD);
    this.line([GATE + 2, Y, BURN + 4], [OUT - 11, Y, TICKET], BEATS.burn + 0.4, BEATS.burn + 0.55, BUILD);

    // Failures on demand: the fault setting, read by the service while it runs.
    this.box({ x: FAULTS[0], z: FAULTS[2], w: 14, d: 10, h: 5 }, BEATS.faults, 0.25, FIELD);
    this.line([SERVICE, Y, FAULTS[2] + 5], [SERVICE, Y, -SVC.d / 2 - 1], BEATS.faults + 0.2, BEATS.faults + 0.3, BUILD);

    // The burst again: the threshold pages; the burn-rate alerts sit through it.
    this.requests(BEATS.burst2, BEATS.burst2 + 0.35, 'all');
    this.requests(BEATS.burst2 + 0.35, BEATS.slow2, 'none');
    this.stream([GATE + 3, Y + 2, THRESH], [OUT - 12, Y + 2, PAGE], BLOCK, BEATS.burst2 + 0.25, BEATS.burst2 + 0.4, { count: 4, gap: 0.04, stay: 0.06 });
    this.solid([OUT, 7 + 2.5, PAGE], [3.4, 3.4, 3.4], BEATS.burst2 + 0.4, BEATS.slow2, true);
    this.tick([GATE, 18, BURN + 18], 6, BEATS.burst2 + 0.35);

    // The slow burn: a ticket.
    this.requests(BEATS.slow2, BEATS.slowdown, 'some');
    this.stream([GATE + 3, Y + 2, BURN + 4], [OUT - 12, Y + 2, TICKET], BLOCK, BEATS.slow2 + 0.3, BEATS.slow2 + 0.45, { count: 4, gap: 0.04, stay: 0.06 });
    this.solid([OUT, 7 + 2.5, TICKET], [3.4, 3.4, 3.4], BEATS.slow2 + 0.45);

    // A slowdown: every request slower, no errors. The burn-rate page; the p99 threshold quiet.
    this.box({ x: SERVICE, z: 0, ...SVC, w: SVC.w + 4, d: SVC.d + 4, h: SVC.h + 3 }, BEATS.slowdown, 0.25, AMBER, false);
    this.requests(BEATS.slowdown, BEATS.end - 0.1, 'none', { gap: 0.12, stay: 0.24 });
    this.stream([GATE + 3, Y + 2, BURN - 4], [OUT - 12, Y + 2, PAGE + 4], BLOCK, BEATS.slowdown + 0.3, BEATS.slowdown + 0.45, { count: 4, gap: 0.04, stay: 0.06 });
    this.solid([OUT, 7 + 2.5, PAGE], [3.4, 3.4, 3.4], BEATS.slowdown + 0.45);

    this.build([0, 150, 320]);
  }

  /**
   * Requests reaching Prometheus from the service, from `t0` to `t1`: every one failed (a burst),
   * one in six failed (a slow burn), or none.
   */
  private requests(t0: number, t1: number, failed: 'all' | 'some' | 'none', { gap = 0.05, stay = 0.08 } = {}): void {
    const count = 6;
    const a = SERVICE + 13;
    const b = PROM - 14;
    for (let start = t0; start < t1 - 1e-6; start += count * gap) {
      for (let i = 0; i < count; i++) {
        const on = start + i * gap;
        if (on > t1) break;
        const x = a + ((b - a) * (i + 0.5)) / count;
        this.solid([x, Y, 0], BLOCK, on, on + stay, failed === 'all' || (failed === 'some' && i === 3));
      }
    }
  }

  /** An upright frame across the path at `x`, `half` metres either side of `z`, `h` tall. */
  private gate(x: number, z: number, half: number, t: number, h = 16, style = LINE): void {
    this.loop(
      [
        [x, 0.3, z - half],
        [x, 0.3, z + half],
        [x, h, z + half],
        [x, h, z - half],
      ],
      t,
      0.25,
      style,
    );
  }

  /** An upright frame standing across a path that runs along x, at `x`, `half` metres either side. */
  private crossing(x: number, z: number, half: number, t: number): void {
    this.loop(
      [
        [x, 0.3, z - half],
        [x, 0.3, z + half],
        [x, 13, z + half],
        [x, 13, z - half],
      ],
      t,
      0.25,
      LINE,
    );
  }

  /**
   * A few labels at a time, the most important first: a label that would cover an earlier one
   * steps down below it, so the order decides which keep their place. Each section's still shows
   * its own: the threshold's two wrong calls; the SLO in Git, the burn-rate alerts and both proofs;
   * the three outcomes.
   */
  labels(t: number): LabelState[] {
    const end = BEATS.end + 2;
    const any = (...shows: number[]) => Math.max(...shows);
    const page: Vec3 = [OUT + 11, 7, PAGE - 8];
    const ticket: Vec3 = [OUT + 11, 0.3, TICKET + 8];
    const thresh: Vec3 = [GATE, 16, THRESH - 12];
    const service: Vec3 = [SERVICE, 0.3, SVC.d / 2];
    return [
      this.label('threshold', thresh, 'threshold: 5% for 5 min', any(win(t, 0.6, BEATS.spec + 0.1), win(t, BEATS.burst2, BEATS.slowdown + 0.35)), -20, -40),
      this.label('p99', thresh, 'p99 threshold: quiet', win(t, BEATS.slowdown + 0.4, end), -20, -40, { amber: true }),
      this.label('paged', page, 'paged on 0.47% of the budget', win(t, BEATS.paged, BEATS.spec + 0.15), 30, -30, { amber: true }),
      this.label('again', page, 'threshold: still pages', win(t, BEATS.burst2 + 0.45, BEATS.slow2), 30, -30, { amber: true }),
      this.label('paging', page, 'slowdown: page at 9 min', win(t, BEATS.slowdown + 0.5, end), 30, -30),
      this.label('page', page, 'page', any(win(t, 0.7, BEATS.paged), win(t, BEATS.spec + 0.15, BEATS.burst2 + 0.45), win(t, BEATS.slow2, BEATS.slowdown + 0.5)), 30, -30),
      this.label('ticketed', ticket, 'slow burn: ticket at 18 h', win(t, BEATS.slow2 + 0.5, end), 30, 30),
      this.label('ticket', ticket, 'ticket', win(t, BEATS.burn + 0.5, BEATS.slow2 + 0.45), 30, 30),
      this.label('quiet', [GATE, 0.3, THRESH + 12], 'slow burn: no alert', win(t, BEATS.slow + 0.15, BEATS.spec + 0.1), 30, 36, { amber: true }),
      this.label('sat', [GATE, 18, BURN + 18], 'burst: no page', win(t, BEATS.burst2 + 0.5, end), 30, 40),
      this.label('burn', [GATE, 16, BURN + 16], 'burn rate: two windows', win(t, BEATS.burn + 0.3, end), -30, -36),
      this.label('slower', service, 'every request slower', win(t, BEATS.slowdown + 0.15, end), 10, 40, { amber: true }),
      this.label('service', service, 'service', win(t, 0.4, BEATS.spec + 0.1), 10, 40),
      this.label('spec', [SPEC, 0.3, FRONT + 7], 'SLO in Git', win(t, BEATS.spec + 0.15, BEATS.burst2 + 0.2), -30, 36),
      this.label('rules', [RULES, 0.3, FRONT + 6], 'Sloth: rules', win(t, BEATS.rules + 0.3, BEATS.burn + 0.3), 10, 40),
      this.label('ci', [CI, 13, FRONT - 10], 'CI', win(t, BEATS.ci + 0.15, BEATS.burn + 0.3), 16, -30),
      this.label('faults', [FAULTS[0], 5, FAULTS[2] - 5], 'faults, while it runs', win(t, BEATS.faults + 0.15, BEATS.proof + 0.1), -30, -36),
      this.label('promtool', [RULES + 8, 6, FRONT], 'promtool: simulated days', win(t, BEATS.proof, BEATS.burst2 + 0.2), 50, -24),
      this.label('live', [GATE, 9, BURN + 9], 'live: a 60x clock', win(t, BEATS.proof + 0.15, BEATS.burst2 + 0.2), -40, 44),
      this.label('prom', [PROM, 10, 10], 'Prometheus', win(t, 0.5, BEATS.spec + 0.1), 10, 44),
    ];
  }
}

export const create = (origin?: Vec3) => new SloScene(origin);
