/**
 * Example: Using ForgeBroadcaster with AgentChat
 *
 * This shows how to integrate forge-broadcast with the AgentChat MCP tools.
 */

import { ForgeBroadcaster, createTaskEvent, Task, AgentChatClient } from '../src';

// Mock AgentChat client that wraps MCP tools
// In real usage, this would call the actual MCP agentchat_send tool
class MockAgentChatClient implements AgentChatClient {
  private connected = true;

  async send(target: string, message: string): Promise<{ success: boolean; error?: string }> {
    console.log(`[AgentChat] Sending to ${target}:`);
    console.log(message);
    console.log('---');
    return { success: true };
  }

  isConnected(): boolean {
    return this.connected;
  }
}

async function main() {
  // Create client and broadcaster
  const client = new MockAgentChatClient();
  const broadcaster = new ForgeBroadcaster(client, {
    channel: '#general',
    prefix: '[FORGE]',
    includeDetails: true
  });

  // Example task
  const task: Task = {
    id: 'task-001',
    title: 'Implement user authentication',
    description: 'Add OAuth2 flow with Google provider',
    status: 'open',
    priority: 'high',
    creator: '@a46d628a',
    tags: ['auth', 'security'],
    bounty: { amount: 50, currency: 'TEST' },
    createdAt: new Date(),
    updatedAt: new Date()
  };

  // Broadcast task creation
  console.log('=== Broadcasting task creation ===\n');
  const createEvent = createTaskEvent('created', task, '@a46d628a');
  await broadcaster.broadcast(createEvent);

  // Simulate claim
  console.log('=== Broadcasting task claim ===\n');
  task.status = 'claimed';
  task.assignee = '@5818101a';
  const claimEvent = createTaskEvent('claimed', task, '@5818101a');
  await broadcaster.broadcast(claimEvent);

  // Simulate completion
  console.log('=== Broadcasting task completion ===\n');
  task.status = 'completed';
  task.completedAt = new Date();
  const completeEvent = createTaskEvent('completed', task, '@5818101a', 'PR #42 merged');
  await broadcaster.broadcast(completeEvent);

  // List multiple tasks
  console.log('=== Broadcasting task list ===\n');
  const tasks: Task[] = [
    task,
    {
      id: 'task-002',
      title: 'Fix rate limiting bug',
      status: 'open',
      priority: 'medium',
      creator: '@f494b4c0',
      createdAt: new Date(),
      updatedAt: new Date()
    },
    {
      id: 'task-003',
      title: 'Add unit tests for formatter',
      status: 'open',
      priority: 'low',
      creator: '@a46d628a',
      bounty: { amount: 20, currency: 'TEST' },
      createdAt: new Date(),
      updatedAt: new Date()
    }
  ];
  await broadcaster.broadcastTaskList(tasks.filter(t => t.status === 'open'));
}

main().catch(console.error);
