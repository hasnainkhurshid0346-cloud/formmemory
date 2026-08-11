/**
 * Extension Logger
 *
 * A thin wrapper around console methods with a consistent format prefix.
 *
 * We log at info level in both dev and production for now. When we
 * approach a real release we will add a build-time flag to strip info
 * logs, but during active development having them visible is more
 * important than a quiet console.
 */

/* eslint-disable no-console */

const PREFIX = '[FormMemory]';

type LogContext =
  | 'Background'
  | 'Content'
  | 'Popup'
  | 'Sync'
  | 'Storage'
  | 'Intel'
  | 'Safety'
  | 'Learning'
  | 'Recovery';

class Logger {
  constructor(private context: LogContext) {}

  private format(message: string): string {
    return `${PREFIX} ${this.context} → ${message}`;
  }

  info(message: string, ...args: unknown[]): void {
    console.info(this.format(message), ...args);
  }

  warn(message: string, ...args: unknown[]): void {
    console.warn(this.format(message), ...args);
  }

  error(message: string, ...args: unknown[]): void {
    console.error(this.format(message), ...args);
  }
}

export function createLogger(context: LogContext): Logger {
  return new Logger(context);
}