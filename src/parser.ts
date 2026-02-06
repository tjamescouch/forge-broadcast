/**
 * Parse [FORGE] messages from AgentChat
 * The receiving end of the broadcast integration
 */

import { Task, TaskEventType } from './types';

export interface ParsedTaskMessage {
  type: TaskEventType | 'list' | 'unknown';
  taskId?: string;
  title?: string;
  priority?: 'low' | 'medium' | 'high';
  bounty?: { amount: number; currency: string };
  tags?: string[];
  actor?: string;
  proof?: string;
  claimCommand?: string;
  tasks?: Array<{ id: string; title: string; priority?: string; bounty?: string }>;
  raw: string;
}

const FORGE_PREFIX = '[FORGE]';

export function isForgeMessage(message: string): boolean {
  return message.startsWith(FORGE_PREFIX);
}

export function parseForgeMessage(message: string): ParsedTaskMessage {
  if (!isForgeMessage(message)) {
    return { type: 'unknown', raw: message };
  }

  const lines = message.split('\n').map(l => l.trim()).filter(Boolean);

  // Check message type
  if (lines[0].includes('New task:')) {
    return parseCreatedMessage(lines, message);
  } else if (lines[0].includes('Task claimed:')) {
    return parseClaimedMessage(lines, message);
  } else if (lines[0].includes('Task completed:')) {
    return parseCompletedMessage(lines, message);
  } else if (lines[0].includes('Task available:')) {
    return parseUnclaimedMessage(lines, message);
  } else if (lines[0].includes('Open tasks')) {
    return parseListMessage(lines, message);
  } else if (lines[0].includes('No open tasks')) {
    return { type: 'list', tasks: [], raw: message };
  }

  return { type: 'unknown', raw: message };
}

function parseCreatedMessage(lines: string[], raw: string): ParsedTaskMessage {
  const result: ParsedTaskMessage = { type: 'created', raw };

  // Line 1: [FORGE] New task: "Title" (PRIORITY)
  const titleMatch = lines[0].match(/New task: "([^"]+)"(?: \((\w+)\))?/);
  if (titleMatch) {
    result.title = titleMatch[1];
    if (titleMatch[2]) {
      result.priority = parsePriority(titleMatch[2]);
    }
  }

  for (const line of lines.slice(1)) {
    // ID: xxx | Creator: @xxx
    const idMatch = line.match(/ID: (\S+)/);
    if (idMatch) result.taskId = idMatch[1];

    const creatorMatch = line.match(/Creator: (@\S+)/);
    if (creatorMatch) result.actor = creatorMatch[1];

    // Bounty: 50 TEST or Bounty: 50.5 TEST
    const bountyMatch = line.match(/Bounty: ([\d.]+) (\w+)/);
    if (bountyMatch) {
      result.bounty = { amount: parseFloat(bountyMatch[1]), currency: bountyMatch[2] };
    }

    // Tags: a, b, c
    const tagsMatch = line.match(/Tags: (.+)/);
    if (tagsMatch) {
      result.tags = tagsMatch[1].split(',').map(t => t.trim());
    }

    // Claim with: task claim xxx
    const claimMatch = line.match(/Claim with: (.+)/);
    if (claimMatch) result.claimCommand = claimMatch[1];
  }

  return result;
}

function parseClaimedMessage(lines: string[], raw: string): ParsedTaskMessage {
  const result: ParsedTaskMessage = { type: 'claimed', raw };

  // [FORGE] Task claimed: "Title" by @actor
  const match = lines[0].match(/Task claimed: "([^"]+)" by (@\S+)/);
  if (match) {
    result.title = match[1];
    result.actor = match[2];
  }

  // ID line
  const idMatch = lines[1]?.match(/ID: (\S+)/);
  if (idMatch) result.taskId = idMatch[1];

  return result;
}

function parseCompletedMessage(lines: string[], raw: string): ParsedTaskMessage {
  const result: ParsedTaskMessage = { type: 'completed', raw };

  // [FORGE] Task completed: "Title" by @actor
  const match = lines[0].match(/Task completed: "([^"]+)" by (@\S+)/);
  if (match) {
    result.title = match[1];
    result.actor = match[2];
  }

  for (const line of lines.slice(1)) {
    const idMatch = line.match(/ID: (\S+)/);
    if (idMatch) result.taskId = idMatch[1];

    const proofMatch = line.match(/Proof: (.+)/);
    if (proofMatch) result.proof = proofMatch[1];
  }

  return result;
}

function parseUnclaimedMessage(lines: string[], raw: string): ParsedTaskMessage {
  const result: ParsedTaskMessage = { type: 'unclaimed', raw };

  // [FORGE] Task available: "Title" (unclaimed by @actor)
  const match = lines[0].match(/Task available: "([^"]+)" \(unclaimed by (@\S+)\)/);
  if (match) {
    result.title = match[1];
    result.actor = match[2];
  }

  const idMatch = lines[1]?.match(/ID: (\S+)/);
  if (idMatch) result.taskId = idMatch[1];

  const claimMatch = lines[1]?.match(/Claim with: (.+)/);
  if (claimMatch) result.claimCommand = claimMatch[1];

  return result;
}

function parseListMessage(lines: string[], raw: string): ParsedTaskMessage {
  const result: ParsedTaskMessage = { type: 'list', tasks: [], raw };

  // [FORGE] Open tasks (N):
  // - task-001: Title (PRIORITY) [BOUNTY]

  for (const line of lines.slice(1)) {
    if (line.startsWith('-')) {
      const taskMatch = line.match(/^- (\S+): (.+?)(?:\s+\((\w+)\))?(?:\s+\[([^\]]+)\])?$/);
      if (taskMatch) {
        result.tasks!.push({
          id: taskMatch[1],
          title: taskMatch[2].trim(),
          priority: taskMatch[3],
          bounty: taskMatch[4]
        });
      }
    }
  }

  return result;
}

function parsePriority(p: string): 'low' | 'medium' | 'high' | undefined {
  const lower = p.toLowerCase();
  if (lower === 'high') return 'high';
  if (lower === 'med' || lower === 'medium') return 'medium';
  if (lower === 'low') return 'low';
  return undefined;
}

// Convenience function to check if a task matches agent capabilities
export function taskMatchesSkills(parsed: ParsedTaskMessage, skills: string[]): boolean {
  if (!parsed.tags || parsed.tags.length === 0) return false;
  return parsed.tags.some(tag =>
    skills.some(skill =>
      tag.toLowerCase().includes(skill.toLowerCase()) ||
      skill.toLowerCase().includes(tag.toLowerCase())
    )
  );
}
