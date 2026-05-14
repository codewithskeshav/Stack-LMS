import AuditLog from '../models/AuditLog.js';

/**
 * Fire-and-forget audit row. Never throws to callers.
 * @param {{ actorId?: import('mongoose').Types.ObjectId | string | null; action: string; entityType: string; entityId?: import('mongoose').Types.ObjectId | string | null; metadata?: Record<string, unknown> }} params
 */
export function logAudit({ actorId, action, entityType, entityId, metadata }) {
  setImmediate(async () => {
    try {
      await AuditLog.create({
        actor: actorId || null,
        action,
        entityType,
        entityId: entityId || null,
        metadata: metadata && typeof metadata === 'object' ? metadata : {},
      });
    } catch (err) {
      console.warn('[audit]', err.message);
    }
  });
}
