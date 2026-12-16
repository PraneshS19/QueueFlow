# QueueFlow final machine-learning research report

The experiment is synthetic. It demonstrates reproducible training/evaluation and does not establish real-world waiting-time reduction or prediction accuracy. Operational customers continue to use the mathematical capacity baseline unless an observed-data model is independently validated and explicitly activated.

## Data, features and splits

The seeded discrete-event simulator models arrivals, counter breaks, service completion, cancellations and no-shows over 60 business days. It generated 50,166 arrivals and 48,284 called observations. Only called visitors have a waiting-time target, creating survivor bias. Captured features are ahead, active/busy counters, configured/recent durations, service category, local hour/weekday, trailing arrival rate and residual workload. Future service duration/call time are never predictors. Uniform provenance, finite values and causal target checks reject malformed input.

Chronological approximately 70/15/15 splitting purges training/validation labels crossing the next boundary. Preprocessing is fit only on training data. Retained rows: 33,247 train, 7,067 validation, 7,145 test; 169 purged. Fixed linear, random-forest and gradient-boosting candidates are compared with a capacity baseline. Validation MAE selects the model; held-out scores and baseline eligibility are then reported without test-driven hyperparameter search.

## Equations

For waiting customers ahead $a$, busy counters $b$, open counters $c$ and configured mean service duration $s$:

$$
\widehat W=\left\lceil\frac{a+0.5b}{c}s\right\rceil,\qquad c>0.
$$

For zero open counters the estimate is unavailable. This assumes pooled equal-capacity counters and average residual busy time; it is not an SLA.

For observed waits $y_i$ and predictions $p_i$ over $n$ observations:

$$
\operatorname{MAE}=\frac1n\sum_{i=1}^n|y_i-p_i|,\qquad
\operatorname{RMSE}=\sqrt{\frac1n\sum_{i=1}^n(y_i-p_i)^2}.
$$

$$
R^2=1-\frac{\sum_i(y_i-p_i)^2}{\sum_i(y_i-\bar y)^2}.
$$

Lower MAE/RMSE and higher R² are preferable. R² is undefined for a single observation or constant target; shadow reports use JSON null for those groups. Aggregate scores do not establish subgroup generalisation.

## Comparison and figures

| Model             | Validation MAE | Test MAE | Test RMSE | Test R² |
| ----------------- | -------------: | -------: | --------: | ------: |
| Capacity baseline |         8.5373 |   8.8138 |   20.1503 | 0.84547 |
| Linear regression |        11.6701 |  10.5150 |   14.7671 | 0.91701 |
| Random forest     |         5.7170 |   4.7163 |    8.1196 | 0.97491 |
| Gradient boosting |         6.5248 |   5.9119 |    9.3836 | 0.96649 |

Wait errors are minutes; every row uses the same untouched test split.

The held-out synthetic random forest MAE is 4.7163 minutes, RMSE 8.1196 and R² 0.97491; baseline MAE 8.8138. Linear regression MAE 10.5150 worsens typical absolute error despite better RMSE than baseline; gradient boosting MAE 5.9119 is behind the forest. The full comparison is in [evaluation.json](evaluation.json).

- [MAE comparison](final-figures/model-mae.png) ([SVG](final-figures/model-mae.svg))
- [RMSE comparison](final-figures/model-rmse.png) ([SVG](final-figures/model-rmse.svg))
- [R² comparison](final-figures/model-r2.png) ([SVG](final-figures/model-r2.svg))
- [Actual versus predicted](final-figures/actual-versus-predicted.png) ([SVG](final-figures/actual-versus-predicted.svg))
- [Residual distribution](final-figures/residual-distribution.png) ([SVG](final-figures/residual-distribution.svg))
- [Feature importance](final-figures/feature-importance.png) ([SVG](final-figures/feature-importance.svg))
- [Queue length versus wait](final-figures/queue-length-wait.png) ([SVG](final-figures/queue-length-wait.svg))
- [Counter availability versus wait](final-figures/counter-availability-wait.png) ([SVG](final-figures/counter-availability-wait.svg))
- [Hourly arrivals](final-figures/hourly-arrivals.png) ([SVG](final-figures/hourly-arrivals.svg))
- [Peak-hour forecast](final-figures/peak-hour-forecast.png) ([SVG](final-figures/peak-hour-forecast.svg))

The new full 24-hour activity-day forecast evaluation has MAE 8.2298 arrivals and RMSE 18.6533, R² 0.89984, on the later 20% of dates. This differs from the legacy nonzero-cell forecast evaluation (MAE 24.6894), so the numbers are not interchangeable. Full-hour zero cells change the denominator and error distribution; they do not prove a model improvement. The seasonal method is a weekday/hour historical mean, conditional on activity dates. Current incomplete local days are excluded operationally, but unknown historical opening/coverage remains a limitation.

## Reproduction and serving

Execute the entire notebook with the project interpreter: `python services/ml/notebooks/execute.py`. It creates a project-owned kernel/profile, uses memory-only IPython history and writes the executed notebook only after every cell succeeds. A loopback Jupyter kernel warning is a local runtime notice, not a public inference endpoint.

Run the documented simulation/training commands, then `python services/ml/evaluation/final_figures.py`. Dataset SHA-256 must match model metadata. All ten PNG/SVG figures are regenerated from actual held-out observations; metrics use every held-out row. The executed [notebook](../../services/ml/notebooks/queueflow-workflow.ipynb) explains simulation, features, fitting and figures in an ignored research workspace.

Joblib files are trusted executable artifacts. Flask is internal and authenticated; Express bounds responses, enforces an 800 ms deadline and accepts trained predictions only for an active observed registry version. Synthetic registry entries remain inactive. [Offline observed evaluation](retraining-guide.md) never changes customer-facing estimates.
