// src/engine/commandParser.ts
// Command parser & lexer for simulated offensive bash environment

export interface ParsedCommand {
  raw: string;
  binary: string;
  args: string[];
  flags: Record<string, string | boolean>;
  pipeTo?: string;
  redirectToFile?: string;
}

export class CommandParser {
  /**
   * Parses a raw command string into structured tokens, flags, and arguments
   */
  public static parse(input: string): ParsedCommand {
    const raw = input.trim();
    if (!raw) {
      return { raw: '', binary: '', args: [], flags: {} };
    }

    // Check for redirection
    let commandPart = raw;
    let redirectToFile: string | undefined;

    if (raw.includes('>')) {
      const parts = raw.split('>');
      commandPart = parts[0].trim();
      redirectToFile = parts[1].trim();
    }

    // Tokenize preserving quotes
    const regex = /[^\s"']+|"([^"]*)"|'([^']*)'/g;
    const tokens: string[] = [];
    let match;

    while ((match = regex.exec(commandPart)) !== null) {
      tokens.push(match[1] || match[2] || match[0]);
    }

    if (tokens.length === 0) {
      return { raw, binary: '', args: [], flags: {} };
    }

    const binary = tokens[0].toLowerCase();
    const args: string[] = [];
    const flags: Record<string, string | boolean> = {};

    for (let i = 1; i < tokens.length; i++) {
      const token = tokens[i];
      args.push(token);

      if (token.startsWith('--')) {
        const flagName = token.slice(2);
        if (flagName.includes('=')) {
          const [k, v] = flagName.split('=');
          flags[k] = v;
        } else {
          flags[flagName] = true;
        }
      } else if (token.startsWith('-')) {
        const flagName = token.slice(1);
        flags[flagName] = true;
      }
    }

    return {
      raw,
      binary,
      args,
      flags,
      redirectToFile,
    };
  }

  /**
   * Provides auto-completion candidates for input line
   */
  public static getCompletions(partial: string, knownBinaries: string[], knownFiles: string[]): string[] {
    const trimmed = partial.trimStart();
    if (!trimmed.includes(' ')) {
      // Completing binary command
      return knownBinaries.filter(b => b.startsWith(trimmed.toLowerCase()));
    } else {
      // Completing file or path argument
      const parts = trimmed.split(' ');
      const lastToken = parts[parts.length - 1];
      return knownFiles.filter(f => f.toLowerCase().includes(lastToken.toLowerCase()));
    }
  }
}
