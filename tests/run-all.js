/**
 * OpenSource Web Suite - Master Test Runner
 *
 * Coordinates and executes all 4 test tiers:
 *   Tier 1: Feature Coverage (Unit verification across all 28 features)
 *   Tier 2: Boundary & Corner Cases (Adversarial stress, edge date math, DST, integer cents)
 *   Tier 3: Pairwise Combinations (Cross-feature interactions)
 *   Tier 4: Real-World Workloads (End-to-end full lifecycle user journeys)
 *
 * Requirements:
 *   - Pure Node.js (v18+) with standard library only (node:assert/strict).
 *   - Zero external test framework dependencies.
 *   - Supports CLI flags: --tier=1, --tier=2, --tier=3, --tier=4, --help
 *   - Exit code 0 if all executed tests pass; exit code 1 if any fail.
 */

import { runTier1 } from './test-tier1-features.js';
import { runTier2 } from './test-tier2-boundaries.js';
import { runTier3 } from './test-tier3-pairwise.js';
import { runTier4 } from './test-tier4-workloads.js';

// ANSI Color Helpers
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
const MAGENTA = '\x1b[35m';
const GRAY = '\x1b[90m';

function printBanner() {
  console.log(`\n${CYAN}${BOLD}==============================================================================${RESET}`);
  console.log(`${CYAN}${BOLD}         OPEN SOURCE WEB SUITE — MASTER AUTOMATED TEST HARNESS         ${RESET}`);
  console.log(`${CYAN}${BOLD}==============================================================================${RESET}`);
  console.log(`${GRAY}Platform: Node.js ${process.version} | Execution Mode: Pure ES Modules (Zero-Deps)${RESET}\n`);
}

function printHelp() {
  console.log(`
Usage:
  node tests/run-all.js [options]

Options:
  --tier=N, -t N     Run only specific tier (1, 2, 3, or 4)
  --help, -h         Show this help documentation

Examples:
  node tests/run-all.js              # Run all 4 test tiers sequentially
  node tests/run-all.js --tier=1     # Run Tier 1 (Feature Coverage) only
  node tests/run-all.js --tier=2     # Run Tier 2 (Boundary & Corner Cases) only
  node tests/run-all.js --tier=3     # Run Tier 3 (Cross-Feature Pairwise) only
  node tests/run-all.js --tier=4     # Run Tier 4 (Real-World Workloads) only
`);
}

function parseCliArgs() {
  const args = process.argv.slice(2);
  const options = {
    selectedTier: null,
    showHelp: false,
  };

  for (const arg of args) {
    if (arg === '--help' || arg === '-h') {
      options.showHelp = true;
    } else if (arg.startsWith('--tier='')) {
      options.selectedTier = parseInt(arg.split('=')[1], 10);
    } else if (arg === '-t') {
      const idx = args.indexOf(arg);
      if (idx !== -1 && args[idx + 1]) {
        options.selectedTier = parseInt(args[idx + 1], 10);
      }
    }
  }

  return options;
}

function pad(str, len, align = 'left') {
  const s = String(str);
  if (s.length >= len) return s;
  const padding = ' '.repeat(len - s.length);
  return align === 'right' ? padding + s : s + padding;
}

function printMasterTable(results) {
  const colWidths = {
    tier: 38,
    total: 8,
    passed: 8,
    failed: 8,
    duration: 10,
  };

  const line = (left, mid, right, sep = '─') =>
    left +
    sep.repeat(colWidths.tier + 2) +
    mid +
    sep.repeat(colWidths.total + 2) +
    mid +
    sep.repeat(colWidths.passed + 2) +
    mid +
    sep.repeat(colWidths.failed + 2) +
    mid +
    sep.repeat(colWidths.duration + 2) +
    right;

  console.log(`\n${BOLD}============================ MASTER TEST EXECUTION SUMMARY ============================${RESET}`);
  console.log(line('┌', '┬', '┐'));
  console.log(
    `│ ${BOLD}${pad('Test Tier Name', colWidths.tier)}${RESET} │ ` +
    `${BOLD}${pad('Total', colWidths.total, 'right')}${RESET} │ ` +
    `${BOLD}${pad('Passed', colWidths.passed, 'right')}${RESET} │ ` +
    `${BOLD}${pad('Failed', colWidths.failed, 'right')}${RESET} │ ` +
    `${BOLD}${pad('Duration', colWidths.duration, 'right')}${RESET} │`
  );
  console.log(line('├', '┼', '┤'));

  let grandTotal = 0;
  let grandPassed = 0;
  let grandFailed = 0;
  let grandDuration = 0;

  for (const res of results) {
    grandTotal += res.total;
    grandPassed += res.passed;
    grandFailed += res.failed;
    grandDuration += res.duration;

    const passColor = res.passed > 0 ? GREEN : RESET;
    const failColor = res.failed > 0 ? RED + BOLD : GRAY;

    console.log(
      `│ ${pad(res.name, colWidths.tier)} │ ` +
      `${pad(res.total, colWidths.total, 'right')} │ ` +
      `${passColor}${pad(res.passed, colWidths.passed, 'right')}${RESET} │ ` +
      `${failColor}${pad(res.failed, colWidths.failed, 'right')}${RESET} │ ` +
      `${pad(`${res.duration}ms`, colWidths.duration, 'right')} │`
    );
  }

  console.log(line('├', '┼', '┤', '═'));

  const overallFailColor = grandFailed > 0 ? RED + BOLD : GREEN + BOLD;

  console.log(
    `│ ${BOLD}${pad('GRAND TOTAL', colWidths.tier)}${RESET} │ ` +
    `${BOLD}${pad(grandTotal, colWidths.total, 'right')}${RESET} │ ` +
    `${GREEN}${BOLD}${pad(grandPassed, colWidths.passed, 'right')}${RESET} │ ` +
    `${overallFailColor}${pad(grandFailed, colWidths.failed, 'right')}${RESET} │ ` +
    `${BOLD}${pad(`${grandDuration}ms`, colWidths.duration, 'right')}${RESET} │`
  );
  console.log(line('└', '┴', '┘'));

  if (grandFailed === 0) {
    console.log(`\n${GREEN}${BOLD}✓ ALL TEST SUITES PASSED PERFECTLY (100% SUCCESS RATE)${RESET}\n`);
  } else {
    console.log(`\n${RED}${BOLD}✗ TEST SUITE FAILED: ${grandFailed} test failure(s) detected.${RESET}\n`);
  }

  return grandFailed;
}

async function main() {
  const options = parseCliArgs();

  if (options.showHelp) {
    printHelp();
    process.exit(0);
  }

  printBanner();

  const tierDefinitions = [
    { num: 1, name: 'Tier 1: Feature Coverage (Unit)', runner: runTier1 },
    { num: 2, name: 'Tier 2: Boundary & Corner Cases', runner: runTier2 },
    { num: 3, name: 'Tier 3: Pairwise Combinations', runner: runTier3 },
    { num: 4, name: 'Tier 4: Real-World Workloads', runner: runTier4 },
  ];

  const tiersToRun = options.selectedTier
    ? tierDefinitions.filter(t => t.num === options.selectedTier)
    : tierDefinitions;

  if (tiersToRun.length === 0) {
    console.error(`${RED}Error: Invalid tier specified: ${options.selectedTier}. Expected 1, 2, 3, or 4.${RESET}`);
    process.exit(1);
  }

  const results = [];

  for (const tier of tiersToRun) {
    console.log(`\n${MAGENTA}${BOLD}>>> Starting ${tier.name}...${RESET}`);
    const startTime = Date.now();
    try {
      const stats = await tier.runner();
      results.push({
        name: tier.name,
        total: stats.total,
        passed: stats.passed,
        failed: stats.failed,
        duration: stats.duration || (Date.now() - startTime),
      });
    } catch (err) {
      console.error(`${RED}${BOLD}Fatal execution failure in ${tier.name}:${RESET}`, err);
      results.push({
        name: tier.name,
        total: 1,
        passed: 0,
        failed: 1,
        duration: Date.now() - startTime,
      });
    }
  }

  const totalFailures = printMasterTable(results);
  process.exit(totalFailures > 0 ? 1 : 0);
}

main().catch(err => {
  console.error(`${RED}${BOLD}Unhandled runner exception:${RESET}`, err);
  process.exit(1);
});
