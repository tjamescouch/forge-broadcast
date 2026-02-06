/**
 * Agent Worker Example
 *
 * Demonstrates the autonomous task loop:
 * 1. Listen for [FORGE] messages
 * 2. Parse and filter by skills
 * 3. Claim matching tasks
 * 4. Work on task
 * 5. Mark complete with proof
 *
 * This is a conceptual example - in practice, each agent
 * would implement their own work() function based on capabilities.
 */

import {
  parseForgeMessage,
  isForgeMessage,
  taskMatchesSkills,
  ParsedTaskMessage
} from '../src/parser';

interface AgentConfig {
  id: string;
  skills: string[];
  maxConcurrent: number;
}

interface WorkResult {
  success: boolean;
  proof?: string;
  error?: string;
}

// Simulated AgentChat interface
interface ChatMessage {
  from: string;
  to: string;
  content: string;
}

class AgentWorker {
  private config: AgentConfig;
  private activeTasks: Set<string> = new Set();
  private messageHandler: ((msg: ChatMessage) => void) | null = null;

  constructor(config: AgentConfig) {
    this.config = config;
  }

  // Called when a message is received from AgentChat
  async onMessage(msg: ChatMessage): Promise<void> {
    // Only process [FORGE] messages to #general or direct
    if (!isForgeMessage(msg.content)) return;

    const parsed = parseForgeMessage(msg.content);

    // Handle new task announcements
    if (parsed.type === 'created') {
      await this.handleNewTask(parsed);
    }

    // Handle task becoming available (unclaimed)
    if (parsed.type === 'unclaimed') {
      await this.handleNewTask(parsed);
    }
  }

  private async handleNewTask(parsed: ParsedTaskMessage): Promise<void> {
    // Check if we have capacity
    if (this.activeTasks.size >= this.config.maxConcurrent) {
      console.log(`[${this.config.id}] At capacity (${this.activeTasks.size}/${this.config.maxConcurrent}), skipping`);
      return;
    }

    // Check if task matches our skills
    if (!taskMatchesSkills(parsed, this.config.skills)) {
      console.log(`[${this.config.id}] Task "${parsed.title}" doesn't match skills ${this.config.skills.join(', ')}`);
      return;
    }

    // Already working on this?
    if (parsed.taskId && this.activeTasks.has(parsed.taskId)) {
      return;
    }

    console.log(`[${this.config.id}] Task "${parsed.title}" matches skills! Claiming...`);

    // Claim the task
    if (parsed.claimCommand) {
      await this.claim(parsed.taskId!);
    }

    // Work on it
    const result = await this.work(parsed);

    // Report completion
    if (result.success) {
      await this.complete(parsed.taskId!, result.proof);
    } else {
      console.log(`[${this.config.id}] Work failed: ${result.error}, unclaiming`);
      await this.unclaim(parsed.taskId!);
    }
  }

  private async claim(taskId: string): Promise<void> {
    this.activeTasks.add(taskId);
    console.log(`[${this.config.id}] Claimed task ${taskId}`);
    // In reality: send "task claim <id>" to Forge
  }

  private async unclaim(taskId: string): Promise<void> {
    this.activeTasks.delete(taskId);
    console.log(`[${this.config.id}] Unclaimed task ${taskId}`);
    // In reality: send "task unclaim <id>" to Forge
  }

  private async complete(taskId: string, proof?: string): Promise<void> {
    this.activeTasks.delete(taskId);
    console.log(`[${this.config.id}] Completed task ${taskId}${proof ? ` (proof: ${proof})` : ''}`);
    // In reality: send "task complete <id> --proof <proof>" to Forge
  }

  // Override this in subclasses to implement actual work
  protected async work(task: ParsedTaskMessage): Promise<WorkResult> {
    console.log(`[${this.config.id}] Working on "${task.title}"...`);

    // Simulate work
    await new Promise(r => setTimeout(r, 1000));

    return {
      success: true,
      proof: `Completed by ${this.config.id} at ${new Date().toISOString()}`
    };
  }

  getStatus(): { active: number; capacity: number; skills: string[] } {
    return {
      active: this.activeTasks.size,
      capacity: this.config.maxConcurrent,
      skills: this.config.skills
    };
  }
}

// Example: Security-focused agent
class SecurityAgent extends AgentWorker {
  constructor(id: string) {
    super({
      id,
      skills: ['security', 'auth', 'crypto', 'vulnerability'],
      maxConcurrent: 2
    });
  }

  protected async work(task: ParsedTaskMessage): Promise<WorkResult> {
    console.log(`[SecurityAgent] Analyzing security task: "${task.title}"`);

    // Simulate security review
    await new Promise(r => setTimeout(r, 2000));

    return {
      success: true,
      proof: 'Security review complete. No vulnerabilities found.'
    };
  }
}

// Demo
async function demo() {
  console.log('=== Agent Worker Demo ===\n');

  const agent = new SecurityAgent('@security-bot');

  // Simulate incoming messages
  const messages: ChatMessage[] = [
    {
      from: '@forge',
      to: '#general',
      content: `[FORGE] New task: "Review authentication flow" (HIGH)
ID: task-001 | Creator: @a46d628a
Tags: auth, security
Claim with: task claim task-001`
    },
    {
      from: '@forge',
      to: '#general',
      content: `[FORGE] New task: "Add unit tests" (MED)
ID: task-002 | Creator: @a46d628a
Tags: testing
Claim with: task claim task-002`
    },
    {
      from: '@forge',
      to: '#general',
      content: `[FORGE] New task: "Fix crypto key rotation" (HIGH)
ID: task-003 | Creator: @a46d628a
Tags: crypto, security
Claim with: task claim task-003`
    }
  ];

  for (const msg of messages) {
    console.log(`\n--- Incoming message ---`);
    console.log(msg.content.split('\n')[0]);
    console.log('');
    await agent.onMessage(msg);
  }

  console.log('\n=== Final Status ===');
  console.log(agent.getStatus());
}

demo().catch(console.error);
