---
title: 'Every change through Git, and policy before review'
figure: '31s'
result: 'for a bad release to stop itself'
mechanism: 'A local GitOps platform: Argo CD for delivery, Kyverno and CI for policy, and canary releases that judge themselves'
order: 8
draft: false
---

## Problem

Clusters drift when people change them by hand, and after a while nobody can say what is
running or why. Rules such as "no latest tags" or "nothing privileged" fail the same way: if
they live in a wiki, a reviewer has to remember them, and a `kubectl apply` skips them.

Some bad releases pass every check. The manifests are valid, the pods are healthy, and the
page still returns errors. Rolled out to every pod at once, that release reaches every user
before anyone notices. Only the running release can show it, so the release has to be gradual
and the stop has to be automatic.

## What I did

I built this as a personal project on a local kind cluster, with no cloud account and no
cost, to see how far Git, policy and automatic checks can carry a change. The code and the
recorded demos are public:
[github.com/yashverma-cloud/gitops-platform](https://github.com/yashverma-cloud/gitops-platform).

Git is the only way in. Argo CD installs everything else from the repo through an app of
apps, so adding an environment is a pull request. dev follows every merged change on its own;
prod syncs only when a person asks.

Three layers say no, in order:

- **Before review.** CI runs kubeconform, Conftest, Checkov and the Kyverno test runner on
  every pull request, so a bad manifest fails in about a minute.
- **At admission.** The same five rules run as Kyverno policies. prod refuses a bad workload
  and names every rule it breaks; dev lets it through with warnings. The policies cover every
  namespace except seven system ones, and a label on the namespace picks the mode, so a new
  team's namespace is covered with no policy edit. A namespace with no label gets prod's
  rules.
- **After the pods start.** prod's app is an Argo Rollouts canary: 20%, then 50%, then 100%,
  with an automatic check of the new pods' page between steps. A good release promotes
  itself. A bad one aborts, and the old version keeps serving.

The first time I ran the canary demo, it promoted the bad release. The check held one HTTP
connection open, and the connection stayed with an old pod. Closing it after each request
fixed that, and the demo now fails unless every request reached a pod of the new version.

## Result

From an empty laptop, one command to build the cluster and one to sync prod gave both
environments, ten policies and two sample apps in about six and a half minutes (343 and 48
seconds). A hand-made drift in dev was corrected in 3 seconds.

In the canary demo a good release promoted itself 81 seconds after the change. A bad one,
whose pods passed their health checks but served a 500, was aborted after 31 seconds and its
pod was gone at 35, while the previous version kept the other four pods serving. A client
loading the page throughout saw 8 errors in 46 requests, all from the canary pod. All of this
was measured on a laptop; nothing was deployed to a cloud.

Where it stops: one kind cluster stands in for two environments, the canary weighs pods
rather than requests, and the check reads one page's status six times, where a real one reads
error rates from metrics. The Terraform module in the repo is checked, never applied.
