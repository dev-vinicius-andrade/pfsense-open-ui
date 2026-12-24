export class PromptCancelled extends Error {}

export function isInteractive(input = process.stdin, output = process.stdout) {
  return Boolean(input.isTTY && output.isTTY && typeof input.setRawMode === 'function');
}

/** Asks for a value without echoing anything, not even its length. */
export function askHidden(label, input = process.stdin, output = process.stdout) {
  if (!isInteractive(input, output)) throw new Error('An interactive terminal is required.');
  return new Promise((resolve, reject) => {
    let value = '';
    const finish = (settle) => {
      input.off('data', onData);
      input.setRawMode(false);
      input.pause();
      output.write('\n');
      settle();
    };
    const onData = (chunk) => {
      const text = chunk.toString('utf8');
      // Arrow keys and friends arrive as one escape sequence; they are not part of the value.
      if (text.startsWith('\u001b')) return;
      for (const char of text) {
        if (char === '\r' || char === '\n') {
          const answer = value;
          value = '';
          finish(() => resolve(answer));
          return;
        }
        if (char === '\u0003' || char === '\u0004') {
          value = '';
          finish(() => reject(new PromptCancelled('Cancelled.')));
          return;
        }
        if (char === '\u007f' || char === '\b') value = [...value].slice(0, -1).join('');
        else if (char >= ' ') value += char;
      }
    };
    output.write(`${label} (hidden): `);
    input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}

/** Yes/no question; anything but y/yes is a no. */
export async function askYes(question, input = process.stdin, output = process.stdout) {
  if (!isInteractive(input, output)) throw new Error('An interactive terminal is required.');
  const { createInterface } = await import('node:readline/promises');
  const rl = createInterface({ input, output });
  try {
    return /^y(es)?$/i.test((await rl.question(`${question} [y/N] `)).trim());
  } finally {
    rl.close();
  }
}
