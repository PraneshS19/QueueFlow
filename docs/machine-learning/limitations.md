# ML limitations and appropriate claims

Synthetic data measures fit to a simulator, not actual campus accuracy or waiting-time reduction. Called-only regression targets omit cancellations and introduce survivor bias. The simulator covers business days and a small set of service categories; weekends, holidays, academic calendars, customer heterogeneity and real disruptions are not established.

The trained target is total joining-to-first-call wait. Refreshing an estimate midway through waiting changes the prediction horizon and needs separate observed validation. Capacity fallback approximates residual work and ignores unequal server speed and many service-specific policies. Queue position is authoritative even when an estimate is approximate or unavailable.

Peak-hour means are conditional on dates with activity. Full24-hour zero filling on such dates can still misrepresent historical partial opening/coverage. Excluding the unfinished current local day fixes one known source of bias, not all coverage problems. Opening-hour records are needed before staffing decisions. Forecast results depend on whether zero cells are evaluated; full-grid and nonzero-cell scores must not be compared as an algorithmic improvement.

Impurity feature importance is not causal explanation. Aggregate MAE/RMSE/R² do not establish subgroup fairness, calibration or tail guarantees. Constant/small groups need careful metric handling. Future observed validation requires disjoint later periods, lineage, drift monitoring, service/load breakdowns, cancellation accounting and an explicit promotion decision.

Operationally, Flask outages, invalid responses or untrusted/inactive versions retain the mathematical baseline; zero open counters give an unavailable estimate. Browser suspension and network outages can delay display updates. None of these mechanisms makes a latency or service-completion guarantee. Synthetic models remain inactive.
