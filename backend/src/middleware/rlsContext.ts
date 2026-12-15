import { AsyncLocalStorage } from 'async_hooks';
import { RequestHandler } from 'express';
import mongoose, { Aggregate, Query, Schema } from 'mongoose';
import { ROLES } from '../constants';
import { AuthJwtPayload } from '../types/auth.types';
import { AppError } from '../utils/apiResponse';

export type RlsActor =
  | { actorType: 'system' }
  | { actorType: 'anonymous' }
  | {
      actorType: 'guest';
      sub: string;
      stayId: string;
      qrToken: string;
      roomNumber: string;
    }
  | {
      actorType: 'staff';
      sub: string;
      role: 'admin' | 'reception' | 'department_staff';
      department?: string;
    };

interface RlsStore {
  actor: RlsActor;
}

const rlsStorage = new AsyncLocalStorage<RlsStore>();

/**
 * Initializes a per-request Row-Level Security context defaulting to `anonymous`
 * until `authenticate` promotes it to a verified `guest` or `staff` actor.
 */
export const initRlsContextMiddleware: RequestHandler = (_req, _res, next) => {
  rlsStorage.run({ actor: { actorType: 'anonymous' } }, () => next());
};

export const getCurrentRlsActor = (): RlsActor | undefined => {
  return rlsStorage.getStore()?.actor;
};

export const setCurrentRlsActorFromJwt = (payload: AuthJwtPayload): void => {
  const store = rlsStorage.getStore();
  if (!store) return;

  if (payload.tokenType === 'guest') {
    store.actor = {
      actorType: 'guest',
      sub: payload.sub,
      stayId: payload.stayId,
      qrToken: payload.qrToken,
      roomNumber: payload.roomNumber,
    };
  } else {
    store.actor = {
      actorType: 'staff',
      sub: payload.sub,
      role: payload.role,
      department: payload.department,
    };
  }
};

/**
 * Executes a callback under a specific RLS actor (used in RLS security tests and scoped tasks).
 */
export const runWithRlsActor = <T>(actor: RlsActor, fn: () => T): T => {
  return rlsStorage.run({ actor }, fn);
};

/**
 * Executes a trusted internal system operation (e.g., initial auth credential verification
 * or automated AI request-completion chat notification) with system-level DB access.
 */
export const runWithSystemRls = <T>(fn: () => T): T => {
  return rlsStorage.run({ actor: { actorType: 'system' } }, fn);
};

export type ProtectedCollectionName =
  | 'ChatMessage'
  | 'ServiceRequest'
  | 'GuestSession'
  | 'QRCode'
  | 'Employee';

/**
 * Computes the mandatory MongoDB row-level filter for the active caller on a given collection,
 * or throws a 401/403 `AppError` when the caller has zero access to that collection/operation.
 */
export const resolveRlsFilter = (
  collection: ProtectedCollectionName,
  actor: RlsActor | undefined,
  isWriteOperation: boolean
): Record<string, unknown> | null => {
  // Outside an HTTP request (e.g. CLI seed, startup, or isolated model unit tests) or inside `runWithSystemRls`
  if (!actor || actor.actorType === 'system') {
    return null;
  }

  if (actor.actorType === 'anonymous') {
    throw new AppError(
      `Row-Level Security blocked unauthenticated access to ${collection}.`,
      401,
      'RLS_UNAUTHORIZED'
    );
  }

  // Admin has hotel-wide management scope
  if (actor.actorType === 'staff' && actor.role === ROLES.ADMIN) {
    return null;
  }

  // ---------------- GUEST ROW-LEVEL ISOLATION ----------------
  if (actor.actorType === 'guest') {
    const stayObjectIdOrStr = mongoose.isValidObjectId(actor.stayId)
      ? new mongoose.Types.ObjectId(actor.stayId)
      : actor.stayId;

    switch (collection) {
      case 'ChatMessage':
        if (isWriteOperation) {
          throw new AppError(
            'Row-Level Security: Guests cannot modify or delete chat records directly.',
            403,
            'RLS_FORBIDDEN'
          );
        }
        return { stayId: stayObjectIdOrStr };

      case 'ServiceRequest':
        if (isWriteOperation) {
          throw new AppError(
            'Row-Level Security: Guests cannot modify or delete service request tickets.',
            403,
            'RLS_FORBIDDEN'
          );
        }
        return { stayId: stayObjectIdOrStr };

      case 'GuestSession':
        if (isWriteOperation) {
          throw new AppError(
            'Row-Level Security: Guests cannot mutate stay records directly.',
            403,
            'RLS_FORBIDDEN'
          );
        }
        return { _id: stayObjectIdOrStr };

      case 'QRCode':
        if (isWriteOperation) {
          throw new AppError(
            'Row-Level Security: Guests cannot mutate QR pass records.',
            403,
            'RLS_FORBIDDEN'
          );
        }
        return { stayId: stayObjectIdOrStr, qrToken: actor.qrToken };

      case 'Employee':
        throw new AppError(
          'Row-Level Security: Guests cannot access staff account data.',
          403,
          'RLS_FORBIDDEN'
        );
    }
  }

  // ---------------- DEPARTMENT STAFF ROW-LEVEL ISOLATION ----------------
  if (actor.actorType === 'staff' && actor.role === ROLES.DEPARTMENT_STAFF) {
    if (!actor.department) {
      throw new AppError(
        'Row-Level Security: Department staff account has no assigned department.',
        403,
        'RLS_FORBIDDEN'
      );
    }

    switch (collection) {
      case 'ServiceRequest':
        return { department: actor.department };

      case 'Employee': {
        if (isWriteOperation) {
          throw new AppError(
            'Row-Level Security: Department staff cannot modify employee accounts.',
            403,
            'RLS_FORBIDDEN'
          );
        }
        const selfId = mongoose.isValidObjectId(actor.sub)
          ? new mongoose.Types.ObjectId(actor.sub)
          : actor.sub;
        return { _id: selfId };
      }

      case 'ChatMessage':
      case 'GuestSession':
      case 'QRCode':
        throw new AppError(
          `Row-Level Security: Department staff cannot access ${collection} records.`,
          403,
          'RLS_FORBIDDEN'
        );
    }
  }

  // ---------------- RECEPTION ROW-LEVEL ISOLATION ----------------
  if (actor.actorType === 'staff' && actor.role === ROLES.RECEPTION) {
    if (collection === 'Employee') {
      if (isWriteOperation) {
        throw new AppError(
          'Row-Level Security: Reception cannot modify employee accounts.',
          403,
          'RLS_FORBIDDEN'
        );
      }
      const selfId = mongoose.isValidObjectId(actor.sub)
        ? new mongoose.Types.ObjectId(actor.sub)
        : actor.sub;
      return { _id: selfId };
    }
    return null;
  }

  return null;
};

/**
 * Mongoose Schema Plugin that enforces database-layer Row-Level Security (RLS)
 * across queries (`find`, `findOne`, `countDocuments`, `update*`, `delete*`) and `aggregate` pipelines.
 */
export const createMongooseRlsPlugin = (collection: ProtectedCollectionName) => {
  return (schema: Schema): void => {
    const readQueryOps = ['find', 'findOne', 'countDocuments'] as const;
    const writeQueryOps = [
      'updateOne',
      'updateMany',
      'findOneAndUpdate',
      'deleteOne',
      'deleteMany',
      'findOneAndDelete',
    ] as const;

    for (const op of readQueryOps) {
      schema.pre(op, function (this: Query<unknown, unknown>) {
        const actor = getCurrentRlsActor();
        // Allow `ServiceRequest.findById` for department_staff to throw clean `DEPARTMENT_FORBIDDEN` in service
        if (
          op === 'findOne' &&
          collection === 'ServiceRequest' &&
          actor?.actorType === 'staff' &&
          actor.role === ROLES.DEPARTMENT_STAFF
        ) {
          const currentFilter = this.getFilter();
          if (currentFilter && '_id' in currentFilter && Object.keys(currentFilter).length === 1) {
            return;
          }
        }

        const rlsFilter = resolveRlsFilter(collection, actor, false);
        if (rlsFilter) {
          const existing = this.getFilter();
          if (Object.keys(existing).length === 0) {
            this.setQuery(rlsFilter);
          } else {
            this.setQuery({ $and: [existing, rlsFilter] });
          }
        }
      });
    }

    for (const op of writeQueryOps) {
      schema.pre(op, function (this: Query<unknown, unknown>) {
        const actor = getCurrentRlsActor();
        const rlsFilter = resolveRlsFilter(collection, actor, true);
        if (rlsFilter) {
          const existing = this.getFilter();
          if (Object.keys(existing).length === 0) {
            this.setQuery(rlsFilter);
          } else {
            this.setQuery({ $and: [existing, rlsFilter] });
          }
        }
      });
    }

    schema.pre('aggregate', function (this: Aggregate<unknown[]>) {
      const actor = getCurrentRlsActor();
      const rlsFilter = resolveRlsFilter(collection, actor, false);
      if (rlsFilter) {
        this.pipeline().unshift({ $match: rlsFilter });
      }
    });
  };
};
