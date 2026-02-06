/**
 * Forge-AgentChat Broadcast Integration
 * Types for task events and broadcast messages
 */

export type TaskStatus = 'open' | 'claimed' | 'completed';

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority?: 'low' | 'medium' | 'high';
  creator: string;
  assignee?: string;
  tags?: string[];
  bounty?: {
    amount: number;
    currency: string;
  };
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export type TaskEventType = 'created' | 'claimed' | 'completed' | 'unclaimed';

export interface TaskEvent {
  type: TaskEventType;
  task: Task;
  actor: string;  // Agent ID who triggered the event
  timestamp: Date;
  proof?: string; // For completion events
}

export interface BroadcastConfig {
  channel: string;
  prefix: string;
  includeDetails: boolean;
}

export interface BroadcastResult {
  success: boolean;
  messageId?: string;
  error?: string;
}
