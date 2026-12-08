import { describe, expect, it } from 'vitest';
import { clientAction, stageStates } from './booking-status';

describe('stageStates', () => {
  it('marks earlier stages done and the current one', () => {
    expect(stageStates('DEPOSIT_DUE')).toEqual(['done', 'done', 'current', 'todo', 'todo', 'todo']);
  });
  it('a new job is on the first stage', () => {
    expect(stageStates('PENDING')?.[0]).toBe('current');
  });
  it('a completed job has every stage done', () => {
    expect(stageStates('COMPLETED')).toEqual(Array(6).fill('done'));
  });
  it('rejected and cancelled jobs have no stepper', () => {
    expect(stageStates('REJECTED')).toBeNull();
    expect(stageStates('CANCELLED')).toBeNull();
  });
});

describe('clientAction', () => {
  it('asks for payment only when payment is due', () => {
    expect(clientAction('DEPOSIT_DUE')).toMatch(/มัดจำ/);
    expect(clientAction('IN_PROGRESS')).toBeNull();
  });
});
