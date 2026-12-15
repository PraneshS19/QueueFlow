# Independent ML review

The audited experiment uses **synthetic data only**. Its results demonstrate a reproducible modelling pipeline and do not establish real-world accuracy or justify activating the synthetic model for customers. The mathematical capacity baseline remains the operational default.

| Model             | Validation MAE | Test MAE | Test RMSE | Test R² |
| ----------------- | -------------: | -------: | --------: | ------: |
| Capacity baseline |         8.5373 |   8.8138 |   20.1503 | 0.84547 |
| Linear regression |        11.6701 |  10.5150 |   14.7671 | 0.91701 |
| Random forest     |         5.7170 |   4.7163 |    8.1196 | 0.97491 |
| Gradient boosting |         6.5248 |   5.9119 |    9.3836 | 0.96649 |

Errors are minutes. Random forest was selected by validation MAE. Its held-out MAE is about 46.5% lower than this synthetic baseline. Linear regression improves RMSE but worsens MAE; selecting it solely on R² would obscure typical waiting-time errors. All candidates retain the original fixed hyperparameters; this review did not tune them against the test set. The final test comparison is an eligibility gate, not another model-selection search.

![Held-out model comparison](figures/model-comparison.png)

![Actual versus predicted waits and residual distribution](figures/prediction-diagnostics.png)

The figures are also available as [comparison SVG](figures/model-comparison.svg) and [diagnostic SVG](figures/prediction-diagnostics.svg). The scatter uses an evenly spaced sample of at most 1,500 held-out rows for legibility; reported scores use every held-out observation. The residual histogram uses the complete held-out split.

## Data and leakage review

The simulator covers 60 **business days**, four service categories, variable arrival rates and counter capacity, a scheduled counter break, stochastic service durations, cancellations and no-shows. It generated 50,166 arrivals and 48,284 called observations. The simulator intentionally does not model weekends, holidays, academic term changes, customer heterogeneity or real service-desk disruptions. Cancellation creates survivor bias in the regression cohort: only called customers have a waiting-time target. Forecasting uses the complete arrival stream, including cancelled customers.

At each arrival the simulator captures queue length, open/busy counters, configured duration, completed historical durations, local hour/weekday, trailing arrivals and an expected residual workload. It never uses the customer’s eventual service duration or call time as a feature. The `called_at` timestamp is used only to construct/validate the target and purge labels across split boundaries. One-hot preprocessing is fitted only on training rows; unknown service categories are handled explicitly.

Rows are sorted chronologically and split approximately 70/15/15. Training labels crossing the validation boundary and validation labels crossing the test boundary are excluded. The audited split retains 33,247 training, 7,067 validation and 7,145 test rows; excluded rows are recorded in [evaluation.json](evaluation.json). Training now rejects mixed synthetic/observed provenance, nonfinite/negative values, impossible capacity/calendar features, corrupted targets and undersized purged splits. Data and model-configuration hashes identify the evaluation version.

The observed-data export includes only predictions captured no later than the call outcome, with no names, emails or private credentials. Live refreshing estimates use current queue state; the first saved estimate is used for retrospective comparisons. Real-data validation must check this training/serving distinction, cohort selection, calibration across services and temporal drift before model activation. Joblib files are trusted executable artifacts and must never be accepted from public uploads.

## Serving and forecasting

Express accepts a trained estimate only when its source is `observed` and its nonempty version resolves to an active observed registry entry. Missing/unregistered/inactive versions retain the local baseline. The internal Flask endpoint requires the shared key, validates finite input, bounds trained output and safely falls back on inference errors; zero open counters produce unavailable estimates. The timeout and stopped-service behavior are verified separately from model quality.

The peak-hour model is a weekday/hour historical mean, not another regression claim. It needs at least 28 calendar days of span and four dates per returned cell. All 24 hours are retained, including evening activity; a 90-day request fits the bounded 256 KB payload limit. Zero-hour cells are filled only within dates with recorded activity, so the forecast is conditional on observed activity days. Entire missing days are not silently assumed open. Existing synthetic future-count evaluation reports MAE 24.6894 arrivals and RMSE 32.3084; operational history remains insufficient locally.

Promotion requires separately validated real observations, a baseline comparison, subgroup/time-period review, explicit registry activation and monitored fallback. Synthetic eligibility never automatically activates an operational model.
