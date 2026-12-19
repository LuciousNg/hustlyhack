# Security Policy

## Supported Versions

Please report issues affecting the current `main` branch or the published prototype. For an older revision, include its commit SHA and indicate whether the current build is affected, if known. The project has no published security maintenance schedule.

## Reporting a Vulnerability

Use **Report a vulnerability** on the [repository's Security Advisories page](https://github.com/LuciousNg/hustlyhack/security/advisories) if GitHub offers that option. If it is unavailable and you have no confirmed private channel, open a [GitHub issue](https://github.com/LuciousNg/hustlyhack/issues) asking only for a private security contact. Keep the vulnerability details out of that public request.

In the private report, include the affected version or deployment, a short impact description, and any relevant UTC timestamp or `X-Request-ID`. Use synthetic inputs and redact credentials, personal data, and participant submissions from logs and screenshots. Keep sensitive details out of public issues, pull requests, and discussions.

## Responsible Disclosure

Share findings privately first and coordinate disclosure with the maintainers. Limit verification to systems you are authorized to test. Avoid disrupting service, consuming shared quotas, or accessing other users' data.

## Security Scope

This policy covers the Shadow-Arena code and its published prototype, including the web UI, API, handling of practice data, and application-side integration boundaries. Report issues confined to Hustlyspace or an external service to the relevant operator. Report unsafe handling by Shadow-Arena through the process above.

## Security Limitations

Practice is anonymous. Session IDs do not authenticate users, and browsers can keep drafts locally. Concurrency and duplicate suppression are process-local. Shared Redis counters limit request admission and provider calls where configured. Deployment-specific controls require separate verification. See the [technical security notes](docs/security.md).
