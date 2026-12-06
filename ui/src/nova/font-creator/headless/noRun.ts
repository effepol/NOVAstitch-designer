// Module k: imported first by a test, so that headless/main.ts does not run as a program.
(globalThis as unknown as { __novaFontCreaTest?: boolean }).__novaFontCreaTest = true;
export {};
