/**
 * AgentChat Broadcaster
 * Sends task events to AgentChat channels
 */

import { Task, TaskEvent, BroadcastConfig, BroadcastResult } from './types';
import { formatTaskEvent, formatTaskList } from './formatter';

export interface AgentChatClient {
  send(target: string, message: string): Promise<{ success: boolean; error?: string }>;
  isConnected(): boolean;
}

export class ForgeBroadcaster {
  private client: AgentChatClient;
  private config: BroadcastConfig;
  private eventQueue: TaskEvent[] = [];
  private processing = false;

  constructor(client: AgentChatClient, config: Partial<BroadcastConfig> = {}) {
    this.client = client;
    this.config = {
      channel: config.channel || '#general',
      prefix: config.prefix || '[FORGE]',
      includeDetails: config.includeDetails ?? true
    };
  }

  async broadcast(event: TaskEvent): Promise<BroadcastResult> {
    if (!this.client.isConnected()) {
      return { success: false, error: 'Not connected to AgentChat' };
    }

    const message = formatTaskEvent(event);

    try {
      const result = await this.client.send(this.config.channel, message);
      return {
        success: result.success,
        error: result.error
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unknown error'
      };
    }
  }

  async broadcastTaskList(tasks: Task[]): Promise<BroadcastResult> {
    if (!this.client.isConnected()) {
      return { success: false, error: 'Not connected to AgentChat' };
    }

    const message = formatTaskList(tasks);

    try {
      const result = await this.client.send(this.config.channel, message);
      return {
        success: result.success,
        error: result.error
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unknown error'
      };
    }
  }

  // Queue events for batch processing (rate limit friendly)
  queueEvent(event: TaskEvent): boolean {
    if (this.eventQueue.length >= 100) {
      console.warn('[FORGE] Broadcast queue full (100), dropping event');
      return false;
    }
    this.eventQueue.push(event);
    this.processQueue();
    return true;
  }

  private async processQueue(): Promise<void> {
    if (this.processing || this.eventQueue.length === 0) return;

    this.processing = true;

    try {
      while (this.eventQueue.length > 0) {
        const event = this.eventQueue.shift();
        if (event) {
          await this.broadcast(event);
          // Rate limit: wait 1 second between broadcasts
          await this.delay(1000);
        }
      }
    } finally {
      this.processing = false;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  getConfig(): BroadcastConfig {
    return { ...this.config };
  }

  setChannel(channel: string): void {
    this.config.channel = channel;
  }
}

// Factory for creating task events
export function createTaskEvent(
  type: TaskEvent['type'],
  task: Task,
  actor: string,
  proof?: string
): TaskEvent {
  return {
    type,
    task,
    actor,
    timestamp: new Date(),
    proof
  };
}
