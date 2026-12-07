/**
 * Case-study scene: every change through Git, and policy before review (/work/gitops-platform/).
 * Facts from the page only: a hand change drifts a cluster and skips the rules; Argo CD installs
 * everything from Git and puts dev back; three layers say no (CI before review, Kyverno at
 * admission, the canary's check after the pods start); dev syncs on its own, prod when a person
 * asks; a bad release whose pod is healthy but serves a 500 is aborted at 31 seconds while the
 * previous version keeps the other four pods serving. Amber is the drift, the failed manifest
 * and the bad release.
 *
 *   0.0-0.7  the site, Git, Argo CD, the cluster with dev and prod
 *   0.8-1.6  a hand change skips Git and the rules; a dev pod drifts
 *   1.7-2.1  Argo CD puts dev back
 *   2.1-2.7  the three checks: CI, admission, the canary's check
 *   2.8-3.5  a bad manifest fails at CI
 *   3.3-4.1  a good change: dev syncs on its own; prod waits for a person, then syncs
 *   4.2-6.0  the canary: one new pod, healthy, serving errors; aborted, the old version serving
 */
import type { LabelState } from '../engine/scene';
import { AMBER, BUILD, FIELD, GUIDE, LINE, PlotScene, win } from './plot';
import type { Vec3 } from '../world';

export const BEATS = {
  hand: 0.8,
  drift: 1.2,
  synced: 1.75,
  checks: 2.1,
  refused: 2.8,
  change: 3.3,
  sync: 3.75,
  canary: 4.2,
  healthy: 4.5,
  errors: 4.75,
  aborted: 5.2,
  end: 6.0,
} as const;

const Y = 3;
const GIT = -142;
const CI = -112;
const ARGO = -80;
const GATE = -40;
/** The two environments, as lanes across the cluster. */
const DEV = -32;
const PROD = 32;
const DEV_PODS = [10, 46];
const PROD_PODS = [10, 40, 70, 100, 130];
const POD = { w: 18, d: 12, h: 7 };
/** The drifted dev pod, and the prod pod that takes the canary. */
const DRIFT = DEV_PODS[1];
const CANARY = PROD_PODS[0];
/** Where the hand change comes from: outside Git, at the back of the site. */
const HAND: Vec3 = [-120, Y, -66];

export class GitopsScene extends PlotScene {
  readonly duration = BEATS.end;

  constructor(origin: Vec3 = [0, 0, 0]) {
    super(origin, [172, 80]);
    this.boundary();

    // Git, the only way in, and Argo CD beside it.
    this.box({ x: GIT, z: 0, w: 22, d: 20, h: 10 }, 0.15, 0.4, LINE);
    this.box({ x: ARGO, z: 0, w: 22, d: 18, h: 8 }, 0.3, 0.4, LINE);
    this.line([GIT + 11, Y, 0], [ARGO - 11, Y, 0], 0.55, 0.7, BUILD);

    // The cluster: dev and prod as two lanes, with their pods.
    this.rect([-30, -60], [158, 60], 0.3, 0.4, FIELD);
    this.rect([-24, DEV - 18], [152, DEV + 18], 0.45, 0.3, GUIDE);
    this.rect([-24, PROD - 18], [152, PROD + 18], 0.5, 0.3, GUIDE);
    DEV_PODS.forEach((x, i) => {
      const out: [number, number] | undefined = x === DRIFT ? [BEATS.drift, BEATS.drift + 0.15] : undefined;
      this.box({ x, z: DEV, ...POD }, 0.5 + i * 0.06, 0.3, { ...FIELD, out });
    });
    PROD_PODS.forEach((x, i) => {
      const out: [number, number] | undefined = x === CANARY ? [BEATS.canary, BEATS.canary + 0.15] : undefined;
      this.box({ x, z: PROD, ...POD }, 0.55 + i * 0.05, 0.3, { ...FIELD, out });
    });
    // Argo CD to each environment: dev drawn in; prod dashed until a person syncs it.
    this.path([[ARGO + 11, Y, -4], [GATE + 8, Y, DEV], [-2, Y, DEV]], 0.6, 0.75, BUILD);
    this.path([[ARGO + 11, Y, 4], [GATE + 8, Y, PROD], [-2, Y, PROD]], 0.65, 0.8, { ...GUIDE, out: [BEATS.sync, BEATS.sync + 0.15] });

    // A hand change: straight at a dev pod, past Git and every rule. The pod drifts.
    this.box({ x: HAND[0], z: HAND[2], w: 14, d: 10, h: 5 }, BEATS.hand, 0.25, BUILD, false);
    this.path([[HAND[0] + 7, Y, HAND[2]], [DRIFT, Y, HAND[2]], [DRIFT, Y, DEV - POD.d / 2 - 1]], BEATS.hand + 0.2, BEATS.drift, {
      ...AMBER,
      out: [BEATS.synced, BEATS.synced + 0.15],
    });
    this.box({ x: DRIFT, z: DEV, ...POD, h: POD.h + 3 }, BEATS.drift, 0.25, { ...AMBER, out: [BEATS.synced, BEATS.synced + 0.15] });
    // Argo CD puts it back as Git has it.
    this.box({ x: DRIFT, z: DEV, ...POD }, BEATS.synced, 0.3, FIELD);

    // The three layers that say no: CI before review, Kyverno at admission, the canary's check.
    this.gate(CI, 10, BEATS.checks);
    this.gate(GATE, 54, BEATS.checks + 0.2);
    this.rect([CANARY - 13, PROD - 10], [CANARY + 13, PROD + 10], BEATS.checks + 0.4, 0.25, GUIDE, POD.h + 4);

    // A bad manifest: it fails at CI, in amber.
    this.stream([GIT + 12, Y + 2, 0], [CI - 3, Y + 2, 0], [3, 3, 3], BEATS.refused, BEATS.refused + 0.3, { count: 4, gap: 0.07, stay: 0.1 });
    this.solid([CI - 4, Y + 2, 0], [3.4, 3.4, 3.4], BEATS.refused + 0.3, BEATS.change + 0.2, true);

    // A good change: through CI and Argo CD to dev on its own; prod once a person syncs.
    this.stream([GIT + 12, Y + 2, 0], [ARGO - 12, Y + 2, 0], [3, 3, 3], BEATS.change, BEATS.change + 0.3, { count: 6, gap: 0.05, stay: 0.08 });
    this.stream([GATE + 10, Y + 2, DEV], [-4, Y + 2, DEV], [3, 3, 3], BEATS.change + 0.3, BEATS.change + 0.55, { count: 4, gap: 0.06, stay: 0.1 });
    this.tick([ARGO + 24, Y + 4, 18], 6, BEATS.sync - 0.2);
    this.path([[ARGO + 11, Y, 4], [GATE + 8, Y, PROD], [-2, Y, PROD]], BEATS.sync, BEATS.sync + 0.15, BUILD);
    this.stream([GATE + 10, Y + 2, PROD], [-4, Y + 2, PROD], [3, 3, 3], BEATS.sync + 0.15, BEATS.sync + 0.4, { count: 4, gap: 0.06, stay: 0.1 });

    // The canary: one new pod, dashed while it starts, healthy, then serving errors.
    this.box({ x: CANARY, z: PROD, ...POD }, BEATS.canary, 0.3, { ...GUIDE, out: [BEATS.healthy, BEATS.healthy + 0.15] }, false);
    this.box({ x: CANARY, z: PROD, ...POD }, BEATS.healthy, 0.25, { ...FIELD, out: [BEATS.aborted, BEATS.aborted + 0.15] });
    this.solid([CANARY, POD.h + 2.5, PROD], [3.4, 3.4, 3.4], BEATS.errors, BEATS.aborted, true);
    // Aborted: the old version is back in its place.
    this.box({ x: CANARY, z: PROD, ...POD }, BEATS.aborted + 0.15, 0.3, FIELD);

    // A client loading the page throughout, along the front of prod.
    this.stream([0, Y, PROD + 24], [140, Y, PROD + 24], [3, 2.2, 3], BEATS.canary, BEATS.end - 0.2, { count: 6, gap: 0.08, stay: 0.14 });

    this.build([0, 150, 320]);
  }

  /** A flat outline on the ground, or at height `y`. */
  private rect([x0, z0]: [number, number], [x1, z1]: [number, number], t: number, dur: number, style = FIELD, y = 0.25): void {
    this.loop(
      [
        [x0, y, z0],
        [x1, y, z0],
        [x1, y, z1],
        [x0, y, z1],
      ],
      t,
      dur,
      style,
    );
  }

  /** An upright gate across the path at `x`, `half` metres either side. */
  private gate(x: number, half: number, t: number): void {
    this.loop(
      [
        [x, 0.3, -half],
        [x, 0.3, half],
        [x, 14, half],
        [x, 14, -half],
      ],
      t,
      0.25,
      LINE,
    );
  }

  labels(t: number): LabelState[] {
    const top = (x: number, z: number, h = POD.h): Vec3 => [x, h, z - POD.d / 2];
    const front: Vec3 = [CANARY, 0.3, PROD + POD.d / 2];
    return [
      this.label('git', [GIT, 10, -10], 'Git', win(t, 0.4, BEATS.end + 2), -30, -36),
      this.label('argo', [ARGO, 0.3, 9], 'Argo CD', win(t, 0.55, BEATS.end + 2), 10, 44),
      this.label('dev', [152, 0.25, DEV - 18], 'dev', win(t, 0.6, BEATS.end + 2), 24, -24),
      this.label('prod', [152, 0.25, PROD + 18], 'prod', win(t, 0.65, BEATS.end + 2), 24, 24),
      this.label('hand', [HAND[0], 5, HAND[2] - 5], 'kubectl apply', win(t, BEATS.hand + 0.15, BEATS.synced), -40, -36, { amber: true }),
      this.label('drift', top(DRIFT, DEV, POD.h + 3), 'drift', win(t, BEATS.drift + 0.2, BEATS.synced), 24, -40, { amber: true }),
      this.label('synced', top(DRIFT, DEV), 'back in sync: 3 s', win(t, BEATS.synced + 0.2, BEATS.checks + 0.4), 24, -40),
      this.label('ci', [CI, 14, -10], 'CI', win(t, BEATS.checks + 0.2, BEATS.end + 2), 4, -60),
      this.label('kyverno', [GATE, 14, -54], 'Kyverno', win(t, BEATS.checks + 0.4, BEATS.end + 2), -20, -40),
      this.label('check', [CANARY + 13, POD.h + 4, PROD + 10], 'check', win(t, BEATS.checks + 0.6, BEATS.canary), 30, 40),
      this.label('fails', [CI - 4, Y + 4, 0], 'fails', win(t, BEATS.refused + 0.3, BEATS.change + 0.2), -60, 34, { amber: true }),
      this.label('sync', [ARGO + 24, Y + 8, 18], 'sync', win(t, BEATS.sync - 0.05, BEATS.canary), -20, 36),
      this.label('canary', front, 'canary: 20%', win(t, BEATS.canary + 0.2, BEATS.errors), -30, 46),
      this.label('errors', front, 'healthy, serving 500', win(t, BEATS.errors + 0.1, BEATS.aborted), -30, 46, { amber: true }),
      this.label('aborted', front, 'aborted: 31 s', win(t, BEATS.aborted + 0.1, BEATS.end + 2), -30, 46),
      this.label('serving', [130, POD.h, PROD + 6], 'old version serving', win(t, BEATS.aborted + 0.3, BEATS.end + 2), 20, 36),
    ];
  }
}

export const create = (origin?: Vec3) => new GitopsScene(origin);
