# Red tests: a5-docs-depcruise

None. This node changes only Markdown (`.docs/ARCHITECTURE.md`, `README.md`) and adds no test.

What stands in for a test: each claim the new Enforcement text makes about dependency-cruiser was
checked against `.dependency-cruiser.mjs` and against a run of a3's probes (`prove-all.log`, 69/69
pass, each rule failing by name; `oidc-in-service-probe.log` for the services scope).
