# Diagnose

Identify what the user expected, what happened instead, and under what conditions. Treat the user's report as evidence. Use existing logs and configuration rather than requiring a fresh reproduction. Keep secrets out of logs and quoted excerpts.

Separate observations from hypotheses. An error location tells you where a problem surfaced, not necessarily where it began. Consider whether several factors had to coincide. Choose the cheapest permitted local observation that distinguishes plausible causes. Before looking, state what each cause predicts. If a probe requires varying a condition, change only that condition. Diagnosis alone does not authorize edits, network access, or production experiments.

If different fixes encounter the same failure and share an assumption, identify that assumption. Before trying another fix that relies on it, use the smallest permitted observation whose result would differ if the assumption were false. Use existing evidence if it answers the question.

For a slowdown, compare like workloads under comparable conditions. For an intermittent failure, use repeated comparable observations; one passing run does not rule out a cause.

Stop when the evidence explains how the observed conditions produced the symptom. If it does not, say what remains unknown and which observation would distinguish the remaining explanations. If a fix is authorized, verify it in the original user-visible scenario and, when appropriate, add a regression test at the boundary where the failure actually occurred.
