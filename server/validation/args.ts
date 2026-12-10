import type { AggregatorArgs } from '../types/aggregator';

// Command-line options of the aggregator: `--once` runs a single collection and exits.
export function parseAggregatorArgs(args: readonly string[]): AggregatorArgs {
  const unknown = args.filter((arg) => arg !== '--once');
  if (unknown.length > 0) {
    throw new Error(`Unknown option(s): ${unknown.join(' ')}. Usage: aggregator [--once]`);
  }
  return { once: args.includes('--once') };
}

export function readAggregatorArgs(): AggregatorArgs {
  return parseAggregatorArgs(process.argv.slice(2));
}
