# Security policy

Ignoro stores API keys, sign-in tokens, chats, and learning records locally on your machine, and its agent reads files and fetches web content on your behalf. If you discover a security vulnerability, please report it privately before public disclosure.

## Reporting a vulnerability

**Do not open a public issue or pull request for a security vulnerability.**

Report security issues privately via GitHub's private vulnerability reporting on `https://github.com/FreshMedlar/Ignoro/security/advisories/new` (or contact the repository maintainer directly).

Use the same private route for suspected malicious community plugins or security problems in the community catalog or installer. Include the plugin ID, author repository, and version if known. For ordinary plugin bugs, contact the author; for ordinary listing problems, use the catalog’s listing report link.

Please include:

- the Ignoro version and your OS;
- what an attacker can do and what preconditions are required;
- steps to reproduce or a minimal proof of concept;
- any suggested mitigation.

## Supported versions

Only the latest release receives security fixes.

## Scope

In scope:

- the desktop app (Electron shell, window, and IPC);
- the local API server, whether started by the desktop app or run from source;
- the agent and its tools, including prompt injection from web pages, PDFs, or other content that leads to reading, changing, or sending your data;
- rendered content such as demos, figures, and markdown;
- the update and release pipeline;
- the community catalog and installer, including suspicious or malicious catalog entries.

Out of scope:

- attacks that already require running arbitrary code as your OS user;
- vulnerabilities in third-party model providers or upstream APIs.
