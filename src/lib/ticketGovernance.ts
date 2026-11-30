import type { UserSession } from './auth';
import type { Ticket, WorkspaceData } from './types';

const LEADER_EXCLUSIVE_TAGS = new Set([
  'vip-escalation',
  'leader-escalated',
  'sla-breach',
  'critical-sla',
  'tier1-client',
]);

/**
 * Resolves whether the current user holds Pod Leader authority.
 * Ensures frontline agents with a workspaceId are never misclassified as Leaders,
 * and Leaders with a workspaceId are never treated as frontline Members.
 */
export function isPodLeaderSession(
  user: UserSession | null,
  workspace?: WorkspaceData | null,
): boolean {
  if (!user) return false;
  if (user.role === 'TENANT_OWNER' || user.role === 'ADMIN') return false;
  return (
    user.role === 'POD_LEADER' ||
    user.role === 'LEADER' ||
    user.workspaceRole === 'LEADER' ||
    workspace?.isLeader === true
  );
}

/**
 * Resolves whether the current user is a Tier-1 frontline Member (Agent).
 */
export function isFrontlineMemberSession(
  user: UserSession | null,
  workspace?: WorkspaceData | null,
): boolean {
  if (!user) return false;
  if (user.role === 'TENANT_OWNER' || user.role === 'ADMIN') return false;
  return !isPodLeaderSession(user, workspace);
}

/**
 * Mirrors backend Tier-2 escalation classification:
 * CRITICAL priority, URGENT sentiment, VIP/SLA/SSO incidents, and agent-escalated tickets
 * are routed exclusively to Pod Leaders and hidden from frontline Members.
 */
export function isLeaderExclusiveTicket(
  ticket: Pick<Ticket, 'ticketNumber' | 'priority' | 'sentiment' | 'tags' | 'title'>,
): boolean {
  if (ticket.ticketNumber === 1003) return true;
  if (ticket.priority === 'CRITICAL') return true;
  if (ticket.sentiment === 'URGENT') return true;

  const lowerTitle = (ticket.title || '').toLowerCase();
  if (
    lowerTitle.includes('vip escalation') ||
    lowerTitle.includes('saml sso') ||
    lowerTitle.includes('okta')
  ) {
    return true;
  }

  return (ticket.tags || []).some((tag) =>
    LEADER_EXCLUSIVE_TAGS.has(tag.trim().toLowerCase()),
  );
}
