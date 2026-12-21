import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Invalid activity input'), { status: 400 });
  }

  const { userId, teamId, type, minutes } = input as {
    userId?: unknown;
    teamId?: unknown;
    type?: unknown;
    minutes?: unknown;
  };

  if (
    typeof userId !== 'string'
    || typeof teamId !== 'string'
    || !mongoose.isValidObjectId(userId)
    || !mongoose.isValidObjectId(teamId)
  ) {
    throw Object.assign(new Error('A valid userId and teamId are required'), { status: 400 });
  }

  if (typeof type !== 'string' || !type.trim()) {
    throw Object.assign(new Error('A valid activity type is required'), { status: 400 });
  }

  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    throw Object.assign(new Error('Minutes must be a positive number'), { status: 400 });
  }

  const [user, team] = await Promise.all([
    User.findById(userId).select('_id'),
    Team.findById(teamId).select('_id'),
  ]);

  if (!user || !team) {
    throw Object.assign(new Error('User or team not found'), { status: 404 });
  }

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  if (!_input || typeof _input !== 'object') {
    throw Object.assign(new Error('Invalid team input'), { status: 400 });
  }

  const { name, mascot, members } = _input as {
    name?: unknown;
    mascot?: unknown;
    members?: unknown;
  };

  if (typeof name !== 'string' || !name.trim()) {
    throw Object.assign(new Error('Team name is required'), { status: 400 });
  }
  if (typeof mascot !== 'string' || !mascot.trim()) {
    throw Object.assign(new Error('Team mascot is required'), { status: 400 });
  }

  const memberIds = members === undefined ? [] : members;
  if (!Array.isArray(memberIds)) {
    throw Object.assign(new Error('Team members must be an array'), { status: 400 });
  }

  for (const memberId of memberIds) {
    if (typeof memberId !== 'string' || !mongoose.isValidObjectId(memberId)) {
      throw Object.assign(new Error('Team members must contain valid user IDs'), { status: 400 });
    }
  }

  if (memberIds.length > 0) {
    const normalizedMemberIds = new Set(memberIds.map((id: string) => id.toLowerCase()));
    if (normalizedMemberIds.size !== memberIds.length) {
      throw Object.assign(new Error('Team members must not contain duplicate user IDs'), { status: 400 });
    }
    const existingMembers = await User.find({
      _id: { $in: memberIds },
    }).select('_id team');
    if (existingMembers.length !== memberIds.length) {
      throw Object.assign(new Error('One or more team members were not found'), { status: 404 });
    }
    if (existingMembers.some((member) => member.team != null)) {
      throw Object.assign(new Error('One or more team members are already assigned to a team'), { status: 409 });
    }
  }

  const team = await Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: memberIds,
  });

  if (memberIds.length > 0) {
    await User.updateMany(
      { _id: { $in: memberIds } },
      { $set: { team: team._id } },
    );
  }

  return team;
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate<{ teamName: string; totalPoints: number }>([
    {
      $group: {
        _id: '$team',
        totalPoints: { $sum: '$points' },
      },
    },
    {
      $lookup: {
        from: Team.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'team',
      },
    },
    { $unwind: '$team' },
    { $sort: { totalPoints: -1, _id: 1 } },
    { $project: { _id: 0, teamName: '$team.name', totalPoints: 1 } },
  ]);

  return totals.map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(_userEmail: string) {
  const user = await User.findOne({ email: _userEmail.trim().toLowerCase() }).lean();
  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const recentActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1 })
    .lean();

  const preferredFocus = recentActivity?.type || user.fitnessGoal;
  let workout = await Workout.findOne({ focus: preferredFocus }).lean();

  if (!workout) {
    workout = await Workout.findOne({ focus: user.fitnessGoal }).lean();
  }
  if (!workout) {
    workout = await Workout.findOne().lean();
  }
  if (!workout) {
    return [];
  }

  const reason = recentActivity
    ? `Recommended for your recent ${recentActivity.type} activity and ${user.fitnessGoal} goal`
    : `Recommended to support your ${user.fitnessGoal} fitness goal`;

  return [{ ...workout, reason }];
}

export { User };
