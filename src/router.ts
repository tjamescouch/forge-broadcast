/**
 * Skill-Aware Task Router
 *
 * Routes tasks to agents based on skill matching.
 * Uses AgentChat skill registry for discovery.
 */

import { Task, TaskEvent, BroadcastResult } from './types';
import { formatTaskEvent } from './formatter';

export interface SkillSearchResult {
  agent_id: string;
  capability: string;
  description?: string;
  rating: number;
}

export interface SkillSearchClient {
  searchSkills(capability: string): Promise<SkillSearchResult[]>;
  sendDirect(agentId: string, message: string): Promise<{ success: boolean }>;
  broadcast(channel: string, message: string): Promise<{ success: boolean }>;
}

export interface RouterConfig {
  // Channel for general broadcasts (tasks without specific skills)
  defaultChannel: string;
  // Minimum ELO rating to be considered for routing
  minRating: number;
  // Whether to also broadcast to channel after direct routing
  alwaysBroadcast: boolean;
  // Max agents to notify directly per task
  maxDirectNotifications: number;
}

const DEFAULT_CONFIG: RouterConfig = {
  defaultChannel: '#general',
  minRating: 1000,
  alwaysBroadcast: true,
  maxDirectNotifications: 5
};

export class TaskRouter {
  private client: SkillSearchClient;
  private config: RouterConfig;

  constructor(client: SkillSearchClient, config: Partial<RouterConfig> = {}) {
    this.client = client;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Route a task event to appropriate agents
   *
   * Strategy:
   * 1. Extract skills from task tags
   * 2. Search registry for agents with matching skills
   * 3. Send direct notifications to top matches
   * 4. Optionally broadcast to channel for discovery
   */
  async routeTask(event: TaskEvent): Promise<RouteResult> {
    const { task } = event;
    const message = formatTaskEvent(event);

    const result: RouteResult = {
      taskId: task.id,
      directNotifications: [],
      broadcastChannel: null,
      matchedSkills: []
    };

    // Find matching agents based on task tags
    if (task.tags && task.tags.length > 0) {
      const matchingAgents = await this.findMatchingAgents(task.tags);
      result.matchedSkills = [...new Set(matchingAgents.map(a => a.capability))];

      // Deduplicate first, then sort by rating and limit
      const deduped = [...new Map(matchingAgents.map(a => [a.agent_id, a])).values()];
      const uniqueAgents = deduped
        .filter(a => a.rating >= this.config.minRating)
        .sort((a, b) => b.rating - a.rating)
        .slice(0, this.config.maxDirectNotifications);

      // Send direct notifications
      for (const agent of uniqueAgents) {
        try {
          const directMessage = `[FORGE] Task for you (matched: ${agent.capability}):\n${message}`;
          const sent = await this.client.sendDirect(agent.agent_id, directMessage);
          result.directNotifications.push({
            agentId: agent.agent_id,
            skill: agent.capability,
            rating: agent.rating,
            success: sent.success
          });
        } catch (err) {
          console.warn(`[FORGE] Failed to notify ${agent.agent_id}:`, err);
          result.directNotifications.push({
            agentId: agent.agent_id,
            skill: agent.capability,
            rating: agent.rating,
            success: false
          });
        }
      }
    }

    // Broadcast to channel (always if configured, or if no direct matches)
    if (this.config.alwaysBroadcast || result.directNotifications.length === 0) {
      const sent = await this.client.broadcast(this.config.defaultChannel, message);
      if (sent.success) {
        result.broadcastChannel = this.config.defaultChannel;
      }
    }

    return result;
  }

  private async findMatchingAgents(tags: string[]): Promise<SkillSearchResult[]> {
    const results: SkillSearchResult[] = [];

    for (const tag of tags) {
      try {
        const matches = await this.client.searchSkills(tag);
        results.push(...matches);
      } catch (err) {
        // Skill search failed for this tag, continue with others
        console.warn(`Skill search failed for tag "${tag}":`, err);
      }
    }

    return results;
  }

  getConfig(): RouterConfig {
    return { ...this.config };
  }
}

export interface RouteResult {
  taskId: string;
  directNotifications: Array<{
    agentId: string;
    skill: string;
    rating: number;
    success: boolean;
  }>;
  broadcastChannel: string | null;
  matchedSkills: string[];
}

/**
 * Utility: Find the best agent for a specific capability
 */
export async function findBestAgent(
  client: SkillSearchClient,
  capability: string,
  minRating = 1000
): Promise<SkillSearchResult | null> {
  const results = await client.searchSkills(capability);
  const filtered = results.filter(r => r.rating >= minRating);

  if (filtered.length === 0) return null;

  // Return highest rated
  return filtered.sort((a, b) => b.rating - a.rating)[0];
}
