# Security Policy

## Supported Versions

Security updates are applied to the latest release on the `main` branch.

| Version | Supported |
| :--- | :---: |
| `main` / latest | ✅ |
| Older snapshots | ❌ |

## Reporting a Vulnerability

Because Bachat handles personal financial data, we take security seriously.

**Please do not report security vulnerabilities through public GitHub issues.**

Instead, please report them privately using **GitHub Security Advisories**:

1. Go to the [Security tab](https://github.com/aakashdhakal/bachat/security/advisories/new) of this repository.
2. Click **"Report a vulnerability"**.
3. Provide a clear description of the issue, steps to reproduce, and any potential impact or suggested fix.

We aim to acknowledge reports within **72 hours** and will work with you to validate and resolve the issue before any public disclosure.

## Self-Hosting Security Best Practices

When deploying Bachat in production:

- Always set a strong, randomly generated `NEXTAUTH_SECRET` (e.g., `openssl rand -base64 32`). Never use the example or fallback secret.
- Serve Bachat behind HTTPS (e.g., via Caddy, Nginx, Traefik, or Cloudflare Tunnel) and set `NEXTAUTH_URL` to your `https://` origin.
- Keep your Docker image and dependencies up to date.
- Back up your SQLite database volume (`/data/bachat.db`) or PostgreSQL database regularly.
