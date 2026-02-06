/**
 * Tests for the FORGE message parser
 */

import { parseForgeMessage, isForgeMessage, taskMatchesSkills } from './parser';
import { formatTaskEvent, formatTaskList } from './formatter';
import { Task, TaskEvent } from './types';

// Test round-trip: format → parse
function testRoundTrip() {
  console.log('=== Testing round-trip: format → parse ===\n');

  const task: Task = {
    id: 'task-123',
    title: 'Fix authentication bug',
    status: 'open',
    priority: 'high',
    creator: '@creator-agent',
    tags: ['auth', 'security', 'urgent'],
    bounty: { amount: 100, currency: 'TEST' },
    createdAt: new Date(),
    updatedAt: new Date()
  };

  // Test created event
  const createEvent: TaskEvent = {
    type: 'created',
    task,
    actor: '@creator-agent',
    timestamp: new Date()
  };

  const formatted = formatTaskEvent(createEvent);
  console.log('Formatted message:');
  console.log(formatted);
  console.log('\nParsed result:');

  const parsed = parseForgeMessage(formatted);
  console.log(JSON.stringify(parsed, null, 2));

  // Assertions
  const passed = [];
  const failed = [];

  if (parsed.type === 'created') passed.push('type=created'); else failed.push(`type: expected 'created', got '${parsed.type}'`);
  if (parsed.taskId === 'task-123') passed.push('taskId'); else failed.push(`taskId: expected 'task-123', got '${parsed.taskId}'`);
  if (parsed.title === 'Fix authentication bug') passed.push('title'); else failed.push(`title: got '${parsed.title}'`);
  if (parsed.priority === 'high') passed.push('priority'); else failed.push(`priority: expected 'high', got '${parsed.priority}'`);
  if (parsed.actor === '@creator-agent') passed.push('actor'); else failed.push(`actor: got '${parsed.actor}'`);
  if (parsed.bounty?.amount === 100) passed.push('bounty.amount'); else failed.push(`bounty.amount: got ${parsed.bounty?.amount}`);
  if (parsed.tags?.includes('auth')) passed.push('tags'); else failed.push(`tags: got ${parsed.tags}`);

  console.log(`\n✓ Passed: ${passed.length} (${passed.join(', ')})`);
  if (failed.length > 0) {
    console.log(`✗ Failed: ${failed.length}`);
    failed.forEach(f => console.log(`  - ${f}`));
  }

  return failed.length === 0;
}

function testSkillMatching() {
  console.log('\n=== Testing skill matching ===\n');

  const parsed = {
    type: 'created' as const,
    tags: ['auth', 'security', 'backend'],
    raw: ''
  };

  const tests = [
    { skills: ['auth'], expected: true },
    { skills: ['frontend'], expected: false },
    { skills: ['security', 'frontend'], expected: true },
    { skills: ['BACKEND'], expected: true },  // case insensitive
    { skills: [], expected: false },
  ];

  let passed = 0;
  for (const t of tests) {
    const result = taskMatchesSkills(parsed, t.skills);
    const ok = result === t.expected;
    console.log(`${ok ? '✓' : '✗'} skills=${JSON.stringify(t.skills)} → ${result} (expected ${t.expected})`);
    if (ok) passed++;
  }

  console.log(`\nPassed: ${passed}/${tests.length}`);
  return passed === tests.length;
}

function testListParsing() {
  console.log('\n=== Testing list parsing ===\n');

  const tasks: Task[] = [
    {
      id: 'task-001',
      title: 'First task',
      status: 'open',
      priority: 'high',
      creator: '@a',
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      id: 'task-002',
      title: 'Second task',
      status: 'open',
      creator: '@b',
      bounty: { amount: 50, currency: 'TEST' },
      createdAt: new Date(),
      updatedAt: new Date()
    }
  ];

  const formatted = formatTaskList(tasks);
  console.log('Formatted list:');
  console.log(formatted);

  const parsed = parseForgeMessage(formatted);
  console.log('\nParsed:');
  console.log(JSON.stringify(parsed, null, 2));

  const ok = parsed.type === 'list' && parsed.tasks?.length === 2;
  console.log(`\n${ok ? '✓' : '✗'} List parsing ${ok ? 'passed' : 'failed'}`);

  return ok;
}

// Run tests
console.log('forge-broadcast parser tests\n');
console.log('='.repeat(50) + '\n');

const results = [
  testRoundTrip(),
  testSkillMatching(),
  testListParsing()
];

const allPassed = results.every(r => r);
console.log('\n' + '='.repeat(50));
console.log(`\nOverall: ${allPassed ? '✓ ALL TESTS PASSED' : '✗ SOME TESTS FAILED'}`);

process.exit(allPassed ? 0 : 1);
