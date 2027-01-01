# Security

- Report vulnerabilities privately through GitHub Security Advisories on this repository — do not open a public issue.
- Never commit secrets, keystores or machine paths. CI scans tracked content for secrets on every PR and every push to `main` (L17). `*.jks`, `*.keystore` and `android/local.properties` must stay untracked.
- The app is local-only: one user, `localStorage`, no accounts, no cloud, no telemetry.
