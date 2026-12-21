import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findUser: vi.fn(),
  findActivity: vi.fn(),
  findWorkout: vi.fn(),
}));

vi.mock('../src/models/index.js', () => ({
  User: { findOne: mocks.findUser },
  Activity: { findOne: mocks.findActivity },
  Workout: { findOne: mocks.findWorkout },
  Team: {},
}));

import { suggestWorkouts } from '../src/services/octofitService.js';

describe('workout suggestions', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.findUser.mockReturnValue({ lean: vi.fn().mockResolvedValue({ _id: 'user', fitnessGoal: 'endurance' }) });
    mocks.findActivity.mockReturnValue({
      sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue({ type: 'run' }) }),
    });
  });

  it('explains a match to the recent activity', async () => {
    mocks.findWorkout.mockReturnValue({ lean: vi.fn().mockResolvedValue({ focus: 'run' }) });

    expect(await suggestWorkouts('mona@example.com')).toEqual([
      { focus: 'run', reason: 'Recommended for your recent run activity' },
    ]);
    expect(mocks.findWorkout).toHaveBeenCalledTimes(1);
    expect(mocks.findWorkout).toHaveBeenCalledWith({ focus: 'run' });
  });

  it('explains a goal match when the activity has no matching workout', async () => {
    mocks.findWorkout
      .mockReturnValueOnce({ lean: vi.fn().mockResolvedValue(null) })
      .mockReturnValueOnce({ lean: vi.fn().mockResolvedValue({ focus: 'endurance' }) });

    expect(await suggestWorkouts('mona@example.com')).toEqual([
      { focus: 'endurance', reason: 'Recommended to support your endurance fitness goal' },
    ]);
    expect(mocks.findWorkout).toHaveBeenNthCalledWith(2, { focus: 'endurance' });
  });

  it('returns no suggestions when neither focus matches', async () => {
    mocks.findWorkout.mockReturnValue({ lean: vi.fn().mockResolvedValue(null) });

    expect(await suggestWorkouts('mona@example.com')).toEqual([]);
    expect(mocks.findWorkout).toHaveBeenCalledTimes(2);
  });

  it('uses the goal when there is no recent activity', async () => {
    mocks.findActivity.mockReturnValue({ sort: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(null) }) });
    mocks.findWorkout.mockReturnValue({ lean: vi.fn().mockResolvedValue({ focus: 'endurance' }) });

    expect(await suggestWorkouts('mona@example.com')).toEqual([
      { focus: 'endurance', reason: 'Recommended to support your endurance fitness goal' },
    ]);
    expect(mocks.findWorkout).toHaveBeenCalledOnce();
    expect(mocks.findWorkout).toHaveBeenCalledWith({ focus: 'endurance' });
  });
});
