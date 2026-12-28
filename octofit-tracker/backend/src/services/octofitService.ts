import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

function objectInput(input: unknown): Record<string, unknown> {
  return input !== null && typeof input === 'object' && !Array.isArray(input)
    ? input as Record<string, unknown>
    : {};
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  const body = objectInput(input);
  const userId = body.userId;
  const teamId = body.teamId;
  const type = body.type;
  const minutes = body.minutes;

  if (!isObjectId(userId) || !isObjectId(teamId) || typeof type !== 'string' || type.trim() === '' ||
      typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw httpError('Invalid activity input', 400);
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user || !team) {
    throw httpError('User or team not found', 404);
  }

  try {
    return await Activity.create({
      user: user._id,
      team: team._id,
      type: type.trim(),
      minutes,
      points: minutes,
      occurredAt: new Date(),
    });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      throw httpError(error.message, 400);
    }
    throw error;
  }
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  const body = objectInput(input);
  const name = body.name;
  const mascot = body.mascot;
  const memberIds = body.members === undefined ? [] : body.members;

  if (typeof name !== 'string' || name.trim() === '') {
    throw httpError('Team name is required', 400);
  }
  if (typeof mascot !== 'string' || mascot.trim() === '') {
    throw httpError('Team mascot is required', 400);
  }
  if (!Array.isArray(memberIds) || memberIds.some((memberId) => !isObjectId(memberId))) {
    throw httpError('Team members must contain valid user IDs', 400);
  }

  const members = await User.find({ _id: { $in: memberIds } }).select('_id').lean();
  if (members.length !== memberIds.length) {
    throw httpError('One or more team members were not found', 404);
  }

  try {
    return await Team.create({
      name: name.trim(),
      mascot: mascot.trim(),
      members: members.map((member) => member._id),
    });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      throw httpError(error.message, 400);
    }
    throw error;
  }
}

export async function getLeaderboard() {
  const [teams, activities] = await Promise.all([
    Team.find().lean(),
    Activity.find().lean(),
  ]);
  const totals = new Map<string, number>();

  for (const activity of activities) {
    const teamId = activity.team.toString();
    totals.set(teamId, (totals.get(teamId) ?? 0) + activity.points);
  }

  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: totals.get(team._id.toString()) ?? 0,
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints || a.teamName.localeCompare(b.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw httpError('User not found', 404);
  }

  const recentActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1 })
    .lean();

  const activityFocus = recentActivity?.type
    ? ({
        run: 'endurance',
        walk: 'endurance',
        cycle: 'endurance',
        strength: 'strength',
      } as Record<string, string>)[recentActivity.type.toLowerCase()]
    : undefined;
  const focus = activityFocus ?? user.fitnessGoal;
  const workout = await Workout.findOne(
    focus ? { focus } : {},
  ).lean();

  if (!workout) {
    throw httpError('No workout suggestions available', 404);
  }

  const reason = recentActivity
    ? `Recommended from your recent ${recentActivity.type} activity`
    : `Recommended for your ${user.fitnessGoal} fitness goal`;

  return [{ ...workout, reason }];
}

export { User };
