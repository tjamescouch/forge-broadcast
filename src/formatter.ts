/**
 * Format task events for AgentChat broadcast
 */

import { Task, TaskEvent, TaskEventType } from './types';

const EVENT_EMOJI: Record<TaskEventType, string> = {
  created: '',
  claimed: '',
  completed: '',
  unclaimed: ''
};

const PRIORITY_INDICATOR: Record<string, string> = {
  high: '(HIGH)',
  medium: '(MED)',
  low: ''
};

export function formatTaskEvent(event: TaskEvent): string {
  const { type, task, actor, proof } = event;
  const emoji = EVENT_EMOJI[type];
  const priority = task.priority ? PRIORITY_INDICATOR[task.priority] || '' : '';

  switch (type) {
    case 'created':
      return formatCreated(task, actor, priority);
    case 'claimed':
      return formatClaimed(task, actor);
    case 'completed':
      return formatCompleted(task, actor, proof);
    case 'unclaimed':
      return formatUnclaimed(task, actor);
    default:
      return `[FORGE] Task ${task.id}: ${type}`;
  }
}

function formatCreated(task: Task, actor: string, priority: string): string {
  const lines = [
    `[FORGE] New task: "${task.title}" ${priority}`.trim(),
    `ID: ${task.id} | Creator: ${actor}`
  ];

  if (task.bounty) {
    lines.push(`Bounty: ${task.bounty.amount} ${task.bounty.currency}`);
  }

  if (task.tags && task.tags.length > 0) {
    lines.push(`Tags: ${task.tags.join(', ')}`);
  }

  lines.push(`Claim with: task claim ${task.id}`);

  return lines.join('\n');
}

function formatClaimed(task: Task, actor: string): string {
  return `[FORGE] Task claimed: "${task.title}" by ${actor}\nID: ${task.id}`;
}

function formatCompleted(task: Task, actor: string, proof?: string): string {
  const lines = [
    `[FORGE] Task completed: "${task.title}" by ${actor}`,
    `ID: ${task.id}`
  ];

  if (proof) {
    lines.push(`Proof: ${proof}`);
  }

  return lines.join('\n');
}

function formatUnclaimed(task: Task, actor: string): string {
  return `[FORGE] Task available: "${task.title}" (unclaimed by ${actor})\nID: ${task.id} | Claim with: task claim ${task.id}`;
}

export function formatTaskList(tasks: Task[]): string {
  if (tasks.length === 0) {
    return '[FORGE] No open tasks';
  }

  const lines = [`[FORGE] Open tasks (${tasks.length}):`];

  for (const task of tasks.slice(0, 10)) { // Limit to 10 for readability
    const priority = task.priority ? PRIORITY_INDICATOR[task.priority] || '' : '';
    const bounty = task.bounty ? ` [${task.bounty.amount} ${task.bounty.currency}]` : '';
    lines.push(`- ${task.id}: ${task.title} ${priority}${bounty}`.trim());
  }

  if (tasks.length > 10) {
    lines.push(`... and ${tasks.length - 10} more`);
  }

  return lines.join('\n');
}
