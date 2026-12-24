/** Imported first: with these set, Playwright writes its calls, typed values included, to the terminal. */
for (const name of ['DEBUG', 'DEBUG_FILE', 'PWDEBUG', 'NODE_DEBUG']) delete process.env[name];
