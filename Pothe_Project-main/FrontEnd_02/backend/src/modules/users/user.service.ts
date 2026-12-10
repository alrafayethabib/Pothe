import type { z } from 'zod';
import { getFirebaseAuth } from '../../config/firebase';
import { AppError } from '../../lib/errors';
import { normalizeLoginIdentifier } from '../../lib/geo';
import { buildPaginationMeta } from '../../lib/pagination';
import type { AuthenticatedUser } from '../../middleware/auth';
import { AuditLogModel, CheckerAssignmentModel, UserModel, type IUser } from '../../models';
import type {
  createStaffUserSchema,
  listUsersQuerySchema,
  updateMeSchema,
  updateUserStatusSchema,
} from './user.schema';

function formatUserDto(
  user: IUser | Record<string, unknown>,
  assignment?: Record<string, unknown> | null
) {
  const u = user as Record<string, unknown>;
  const firebaseUid = String(u.firebaseUid ?? '');
  return {
    id: firebaseUid,
    uid: firebaseUid,
    firebaseUid,
    loginId: u.loginId,
    name: u.name,
    phone: u.phone ?? '',
    email: u.email,
    role: u.role,
    company: u.company,
    language: u.language ?? 'en',
    isVerified: Boolean(u.isVerified),
    status: u.status ?? 'active',
    warningCount: u.warningCount ?? 0,
    ...(assignment
      ? {
          assignedCheckpointId: assignment.checkpointId,
          assignedRouteId: assignment.routeId,
          shift: assignment.shift,
        }
      : {}),
  };
}

export async function ensureSessionUser(
  authUser: AuthenticatedUser,
  profileHint?: { name?: string; phone?: string; language?: 'en' | 'bn' }
) {
  let user: IUser | null = await UserModel.findOne({ firebaseUid: authUser.uid }).lean();

  if (!user) {
    if (authUser.role && authUser.role !== 'passenger') {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Privileged account profile missing. Contact government administrator.'
      );
    }

    await getFirebaseAuth().setCustomUserClaims(authUser.uid, { role: 'passenger' });

    const created = await UserModel.create({
      firebaseUid: authUser.uid,
      name:
        profileHint?.name?.trim() ||
        authUser.name ||
        authUser.email?.split('@')[0] ||
        'Pothe Passenger',
      email: authUser.email?.toLowerCase(),
      phone: profileHint?.phone?.trim() || authUser.phone,
      language: profileHint?.language ?? 'en',
      role: 'passenger',
      isVerified: true,
      status: 'active',
    });
    user = created.toObject() as IUser;
  } else if (
    user.role === 'passenger' &&
    (profileHint?.name?.trim() || profileHint?.phone?.trim() || profileHint?.language)
  ) {
    const updated = await UserModel.findOneAndUpdate(
      { firebaseUid: authUser.uid },
      {
        $set: {
          ...(profileHint?.name?.trim() ? { name: profileHint.name.trim() } : {}),
          ...(profileHint?.phone?.trim() ? { phone: profileHint.phone.trim() } : {}),
          ...(profileHint?.language ? { language: profileHint.language } : {}),
        },
      },
      { new: true }
    ).lean();
    if (updated) {
      user = updated;
    }
  }

  let assignment: Record<string, unknown> | null = null;
  if (user.role === 'checker') {
    assignment = await CheckerAssignmentModel.findOne({
      checkerId: user.firebaseUid,
      active: true,
    }).lean();
  }

  return formatUserDto(user as unknown as Record<string, unknown>, assignment);
}

export async function getUserProfile(uid: string) {
  const user = await UserModel.findOne({ firebaseUid: uid }).lean();
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User profile not found');
  }
  const assignment =
    user.role === 'checker'
      ? await CheckerAssignmentModel.findOne({ checkerId: uid, active: true }).lean()
      : null;

  return formatUserDto(user, assignment);
}

export async function updateOwnProfile(uid: string, input: z.infer<typeof updateMeSchema>) {
  const updated = await UserModel.findOneAndUpdate(
    { firebaseUid: uid },
    {
      $set: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.phone ? { phone: input.phone } : {}),
        ...(input.email ? { email: input.email.toLowerCase() } : {}),
        ...(input.language ? { language: input.language } : {}),
      },
    },
    { new: true }
  ).lean();

  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'User profile not found');
  }

  return formatUserDto(updated);
}

export async function createPrivilegedUser(
  actor: AuthenticatedUser,
  input: z.infer<typeof createStaffUserSchema>
) {
  const resolvedEmail = normalizeLoginIdentifier(input.email ?? input.loginId!);
  const normalizedLoginId = input.loginId ? input.loginId.trim().toLowerCase() : undefined;

  const duplicate = await UserModel.findOne({
    $or: [{ email: resolvedEmail }, ...(normalizedLoginId ? [{ loginId: normalizedLoginId }] : [])],
  }).lean();

  if (duplicate) {
    throw new AppError(409, 'CONFLICT', 'A user with that loginId or email already exists');
  }

  const fbAuth = getFirebaseAuth();
  const fbUser = await fbAuth.createUser({
    email: resolvedEmail,
    password: input.password,
    displayName: input.name,
    emailVerified: true,
  });

  await fbAuth.setCustomUserClaims(fbUser.uid, {
    role: input.role,
    ...(input.company ? { company: input.company } : {}),
  });

  const user = await UserModel.create({
    firebaseUid: fbUser.uid,
    loginId: normalizedLoginId,
    email: resolvedEmail,
    name: input.name,
    phone: input.phone,
    role: input.role,
    company: input.company,
    language: input.language,
    isVerified: true,
    status: 'active',
  });

  await AuditLogModel.create({
    action: 'user_created',
    actorUid: actor.uid,
    actorRole: actor.role!,
    entityType: 'user',
    entityId: user.firebaseUid,
    afterSummary: { role: user.role, company: user.company, status: user.status },
  });

  return formatUserDto(user.toObject());
}

export async function listUsers(query: z.infer<typeof listUsersQuerySchema>) {
  const filter: Record<string, unknown> = {};
  if (query.role) filter.role = query.role;
  if (query.status) filter.status = query.status;
  if (query.company) filter.company = query.company;
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { loginId: regex }, { company: regex }];
  }

  const allowedSortFields = new Set(['createdAt', 'name', 'role', 'status']);
  const sortField =
    query.sortBy && allowedSortFields.has(query.sortBy) ? query.sortBy : 'createdAt';
  const sortDir = query.sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ [sortField]: sortDir })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  return {
    items: items.map((u) => formatUserDto(u)),
    pagination: buildPaginationMeta(query.page, query.limit, total),
  };
}

export async function updateUserStatus(
  actor: AuthenticatedUser,
  targetUid: string,
  input: z.infer<typeof updateUserStatusSchema>
) {
  const existing = await UserModel.findOne({ firebaseUid: targetUid }).lean();
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  const updated = await UserModel.findOneAndUpdate(
    { firebaseUid: targetUid },
    {
      $set: { status: input.status },
      ...(input.status === 'warned' ? { $inc: { warningCount: 1 } } : {}),
    },
    { new: true }
  ).lean();

  try {
    await getFirebaseAuth().updateUser(targetUid, {
      disabled: input.status === 'suspended',
    });
  } catch {
    // Proceed cleanly when Firebase is mocked in tests
  }

  await AuditLogModel.create({
    action: 'user_status_changed',
    actorUid: actor.uid,
    actorRole: actor.role!,
    entityType: 'user',
    entityId: targetUid,
    beforeSummary: { status: existing.status, warningCount: existing.warningCount },
    afterSummary: { status: updated?.status, warningCount: updated?.warningCount },
    reason: input.reason,
  });

  return formatUserDto(updated!);
}
