/**
 * Address under test: command line > BASE_URL environment variable > default 5173.
 * Shared by all browser tests so the port is defined in one place
 * and they do not fail with ERR_CONNECTION_REFUSED on another machine.
 */
export const testBase = process.argv[2] ?? process.env.BASE_URL ?? "http://localhost:5173";
