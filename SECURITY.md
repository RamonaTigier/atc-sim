# Security Policy

## Supported versions

Only the latest version of Final Vector receives security fixes. Older versions, including older ZIP builds, are not patched. The version number is shown in the main menu, and changes are listed in the [CHANGELOG](CHANGELOG.md) (German).

This policy covers this fork only. Please report problems in the original project to its own maintainer.

## Reporting a vulnerability

Please do not open a public issue, pull request or discussion for a vulnerability.

Report it privately on GitHub: open the **Security** tab of this repository and choose [**Report a vulnerability**](../../security/advisories/new). Only you and the maintainers can see the report.

Helpful details:

- version of the game, browser and operating system
- what an attacker could achieve
- steps to reproduce, with an example file if one is needed
- whether the problem is already public

If you find a key or password, say where it is, but do not paste it into the report.

Reports are handled as time permits. There are no guaranteed response times and no bug bounty. Please keep the details private until a fix is released.

## In scope

- a crafted saved game file that runs foreign code or changes data outside the game's own browser storage
- foreign code running through map data, airfield data or player input
- keys, passwords or personal data committed to the repository by accident
- the airfield tools or the start script writing outside their folders or running foreign code
- the development server exposing files to other computers
- a vulnerable dependency that can actually be exploited in the game or its tools

## Out of scope

- **Cheating in your own saved game.** The game runs entirely in the browser, so the key that scrambles saved game files can be read from the shipped game. It prevents accidental edits, not deliberate ones.
- The public test key in the source code. It is public on purpose.
- Losing saved games because browser data was cleared
- Outages or vulnerabilities of third-party services such as the OpenStreetMap servers, the weather services, GitHub or itch.io
- Scanner reports without a way to exploit the finding

Bugs without a security impact belong in the public issues.
