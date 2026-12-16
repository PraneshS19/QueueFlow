# Security policy

Please report suspected vulnerabilities directly to the [repository maintainer](https://github.com/PraneshS19) or through GitHub private vulnerability reporting if enabled. Avoid posting credentials, private ticket links, raw session data, personal information or working reproductions in public reports. Include the affected commit, the impact and the minimal information needed to reproduce the behaviour in an isolated environment.

Operator-managed secrets include PostgreSQL credentials, the session signing secret and the Flask internal key. Store production secrets through the hosting provider, use randomly generated development credentials and rotate any secret that may have been disclosed. Review the [deployment guide](docs/deployment/guide.md) and [operations runbook](docs/deployment/operations.md) for the supported single-process architecture and recovery procedures.

The local project review does not certify an operational campus deployment. The release checklist records the remaining hosted security and recovery gates.
