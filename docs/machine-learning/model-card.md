# Model card — QueueFlow waiting-time experiment

Model version: queueflow-d002d93ac503. Type: one-hot preprocessing plus random-forest regression (100 trees, depth 12, minimum leaf 5, fixed seed 42). Intended use: synthetic research and offline candidate comparison. Prohibited interpretation: measured customer benefit, staffing guarantee or operational validation. Activation state: synthetic and inactive.

Target: elapsed minutes from joining until first call. Training data: causal synthetic called observations; cancelled-before-call visits are absent. Validation/test are chronologically separated with boundary-label purging. Test sample size 7,145. Test MAE 4.7163 minutes, RMSE 8.1196, R² 0.97491 versus baseline MAE 8.8138. See dataset/configuration hashes, boundaries and full candidate scores in evaluation.json. These metrics are not real-world accuracy.

Limitations include survivor bias, simulated service categories and workload assumptions, no weekends/holidays/term shifts, unseen capacity patterns, unknown historical operating coverage, and a training/serving distinction between joining-time total wait and refreshed remaining wait. Impurity feature importance is predictive and can favour certain feature types; it is not causal attribution or fairness evidence.

Owner action before promotion: freeze the full development period, export deidentified later observed records, compare against baseline by service/load/time, check drift/cancellations, evaluate refreshed estimates separately, independently review and explicitly activate only a validated observed version. Monitor fallback and prediction error; rollback to baseline must remain available. No online retraining or public artifact upload is supported.
