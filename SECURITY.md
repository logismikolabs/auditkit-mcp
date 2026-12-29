# Security Policy

## Supported versions

Only the latest release receives security fixes.

| Version | Supported |
| --- | --- |
| 0.1.0 | Yes |
| < 0.1.0 | No |

## Reporting a vulnerability

Please **do not** open a public issue for security problems. Use
[GitHub private vulnerability reporting](https://github.com/logismikolabs/auditkit-mcp/security/advisories/new),
or email logismikolabs@gmail.com if you cannot use GitHub reporting.
You get an acknowledgement, and fixes are coordinated before any
public disclosure.

## Scope notes

`auditkit-mcp` serves JSON-RPC over stdio and fetches only the URL passed to
`check_headers`. Reports are welcome for issues such as malformed messages
causing crashes or unbounded memory, and URL handling that reaches unintended
hosts.

Out of scope: vulnerabilities in the wrapped libraries, and the sites you
choose to audit.
