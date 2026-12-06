import prisma from "../utils/prisma";
import { CreatePlayerProfileInput, UpdatePlayerProfileInput } from "../utils/playerProfile.validation";

/**
 * Create a new player profile + stats record in a single transaction.
 * Throws if profile already exists for the given userId.
 */
export async function createPlayerProfile(
  userId: string,
  userName: string,
  data: CreatePlayerProfileInput
) {
  // Check if profile already exists
  const existing = await prisma.playerProfile.findUnique({
    where: { userId },
  });
  if (existing) {
    throw new Error("PROFILE_EXISTS");
  }

  // Create profile and stats in a transaction
  const result = await prisma.$transaction(async (tx) => {
    const profile = await tx.playerProfile.create({
      data: {
        userId,
        name: data.name || userName,
        photoUrl: data.photoUrl ?? null,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
        city: data.city ?? null,
        jerseyNo: data.jerseyNo ?? null,
        role: data.role ?? null,
      },
    });

    const stats = await tx.playerStats.create({
      data: {
        profileId: profile.id,
      },
    });

    return { profile, stats };
  });

  return result;
}

/**
 * Get player profile by userId, including stats and team info.
 */
export async function getPlayerProfileByUserId(userId: string) {
  const profile = await prisma.playerProfile.findUnique({
    where: { userId },
    include: {
      stats: true,
      team: {
        select: {
          id: true,
          name: true,
          city: true,
          logoUrl: true,
          tournament: {
            select: { id: true, name: true, format: true },
          },
        },
      },
    },
  });

  return profile;
}

/**
 * Update player profile fields.
 */
export async function updatePlayerProfile(
  userId: string,
  data: UpdatePlayerProfileInput
) {
  const existing = await prisma.playerProfile.findUnique({
    where: { userId },
  });
  if (!existing) {
    throw new Error("PROFILE_NOT_FOUND");
  }

  const updateData: Record<string, unknown> = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.photoUrl !== undefined) updateData.photoUrl = data.photoUrl;
  if (data.dateOfBirth !== undefined) {
    updateData.dateOfBirth = data.dateOfBirth ? new Date(data.dateOfBirth) : null;
  }
  if (data.city !== undefined) updateData.city = data.city;
  if (data.jerseyNo !== undefined) updateData.jerseyNo = data.jerseyNo;
  if (data.role !== undefined) updateData.role = data.role;

  const profile = await prisma.playerProfile.update({
    where: { userId },
    data: updateData,
    include: {
      stats: true,
      team: {
        select: {
          id: true,
          name: true,
          city: true,
          logoUrl: true,
          tournament: {
            select: { id: true, name: true, format: true },
          },
        },
      },
    },
  });

  return profile;
}

/**
 * Look up a player profile by UID.
 */
export async function getPlayerProfileByUID(uid: string) {
  const profile = await prisma.playerProfile.findUnique({
    where: { uid },
    include: {
      stats: true,
      team: {
        select: {
          id: true,
          name: true,
          city: true,
          logoUrl: true,
          tournament: {
            select: { id: true, name: true, format: true },
          },
        },
      },
    },
  });

  return profile;
}

/**
 * Add a player to a team using their UID.
 * Checks: player must not already be on a team.
 */
export async function addPlayerToTeam(uid: string, teamId: string) {
  const profile = await prisma.playerProfile.findUnique({
    where: { uid },
    include: { team: { select: { id: true, name: true } } },
  });

  if (!profile) {
    throw new Error("PLAYER_NOT_FOUND");
  }

  if (profile.teamId) {
    throw new Error("PLAYER_ALREADY_IN_TEAM");
  }

  // Verify team exists
  const team = await prisma.team.findUnique({ where: { id: teamId } });
  if (!team) {
    throw new Error("TEAM_NOT_FOUND");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const updatedProfile = await tx.playerProfile.update({
      where: { uid },
      data: { teamId },
      include: {
        stats: true,
        team: {
          select: {
            id: true,
            name: true,
            city: true,
            logoUrl: true,
            tournament: {
              select: { id: true, name: true, format: true },
            },
          },
        },
      },
    });

    // Ensure a corresponding Player entry exists on the team roster for match selection & scoring
    const existingRosterPlayer = await tx.player.findFirst({
      where: { teamId, name: profile.name },
    });

    if (!existingRosterPlayer) {
      const existingPlayers = await tx.player.findMany({
        where: { teamId },
        select: { jerseyNo: true },
      });
      const usedJerseys = new Set(existingPlayers.map((p) => p.jerseyNo));
      let jerseyNo = profile.jerseyNo ?? 1;
      while (usedJerseys.has(jerseyNo)) {
        jerseyNo++;
      }

      await tx.player.create({
        data: {
          name: profile.name,
          photoUrl: profile.photoUrl,
          role: profile.role ?? "BATSMAN",
          jerseyNo,
          teamId,
        },
      });
    }

    return updatedProfile;
  });

  return updated;
}

/**
 * Remove a player from a team (set teamId to null).
 */
export async function removePlayerFromTeam(playerId: string, teamId: string) {
  const profile = await prisma.playerProfile.findUnique({
    where: { id: playerId },
  });

  if (!profile) {
    throw new Error("PLAYER_NOT_FOUND");
  }

  if (profile.teamId !== teamId) {
    throw new Error("PLAYER_NOT_IN_THIS_TEAM");
  }

  const updated = await prisma.playerProfile.update({
    where: { id: playerId },
    data: { teamId: null },
  });

  return updated;
}

/**
 * Ensure a PlayerProfile exists for a user (used during auth flow).
 * Creates one if missing for PLAYER role users (idempotent).
 */
export async function ensurePlayerProfile(user: {
  id: string;
  name: string;
  email: string;
  role: string;
}) {
  // Only create profiles for PLAYER role
  if (user.role !== "PLAYER") return null;

  // Check if profile already exists
  const existing = await prisma.playerProfile.findUnique({
    where: { userId: user.id },
  });

  if (existing) return existing;

  // Create profile + stats in a transaction
  const result = await prisma.$transaction(async (tx) => {
    const profile = await tx.playerProfile.create({
      data: {
        name: user.name,
        userId: user.id,
      },
    });

    await tx.playerStats.create({
      data: {
        profileId: profile.id,
      },
    });

    return profile;
  });

  return result;
}
