import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, registerUser, type TestApp } from './helpers';

let app: TestApp;
let close: () => Promise<void>;
let alice: string;
let bob: string;

const call = (
  cookie: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  url: string,
  payload?: object,
) => app.inject({ method, url, headers: { cookie }, payload });
const newTask = async (cookie: string, title = 'Write the report') =>
  (await call(cookie, 'POST', '/api/tasks', { title, quadrant: 'q1' })).json();

beforeAll(async () => {
  ({ app, close } = await createTestApp());
  alice = (await registerUser(app, 'alice-steps@example.com')).cookie;
  bob = (await registerUser(app, 'bob-steps@example.com')).cookie;
});
afterAll(() => close());

describe('steps', () => {
  it('adds steps in order, and tasks list them with their progress', async () => {
    const task = await newTask(alice);
    const res = await call(alice, 'POST', `/api/tasks/${task.id}/steps`, {
      titles: ['Open the template', 'Write the intro', 'Add the numbers'],
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().map((s: { title: string }) => s.title)).toEqual([
      'Open the template',
      'Write the intro',
      'Add the numbers',
    ]);

    const more = await call(alice, 'POST', `/api/tasks/${task.id}/steps`, {
      titles: ['Proofread'],
    });
    expect(more.json().map((s: { position: number }) => s.position)).toEqual([0, 1, 2, 3]);

    const list = (await call(alice, 'GET', '/api/tasks')).json();
    const listed = list.find((t: { id: string }) => t.id === task.id);
    expect(listed.steps).toHaveLength(4);
    expect(listed.steps[0]).toMatchObject({ title: 'Open the template', done: false });
  });

  it('ticks a step, unticks it, renames it and deletes it', async () => {
    const task = await newTask(alice);
    const [step] = (
      await call(alice, 'POST', `/api/tasks/${task.id}/steps`, { titles: ['First'] })
    ).json();

    const done = await call(alice, 'PATCH', `/api/tasks/${task.id}/steps/${step.id}`, {
      done: true,
    });
    expect(done.json()).toMatchObject({ done: true });
    const undone = await call(alice, 'PATCH', `/api/tasks/${task.id}/steps/${step.id}`, {
      done: false,
      title: 'Renamed',
    });
    expect(undone.json()).toMatchObject({ done: false, title: 'Renamed' });
    expect(
      (await call(alice, 'PATCH', `/api/tasks/${task.id}/steps/${step.id}`, {})).statusCode,
    ).toBe(400);

    expect((await call(alice, 'DELETE', `/api/tasks/${task.id}/steps/${step.id}`)).statusCode).toBe(
      204,
    );
    expect((await call(alice, 'DELETE', `/api/tasks/${task.id}/steps/${step.id}`)).statusCode).toBe(
      404,
    );
  });

  it("never lets one user read or change another user's steps", async () => {
    const task = await newTask(alice);
    const [step] = (
      await call(alice, 'POST', `/api/tasks/${task.id}/steps`, { titles: ['Private'] })
    ).json();

    expect(
      (await call(bob, 'POST', `/api/tasks/${task.id}/steps`, { titles: ['x'] })).statusCode,
    ).toBe(404);
    expect(
      (await call(bob, 'PATCH', `/api/tasks/${task.id}/steps/${step.id}`, { done: true }))
        .statusCode,
    ).toBe(404);
    expect((await call(bob, 'DELETE', `/api/tasks/${task.id}/steps/${step.id}`)).statusCode).toBe(
      404,
    );
    const bobTasks = (await call(bob, 'GET', '/api/tasks')).json();
    expect(JSON.stringify(bobTasks)).not.toContain('Private');
  });

  it('validates titles and caps the number of steps per task', async () => {
    const task = await newTask(alice);
    expect(
      (await call(alice, 'POST', `/api/tasks/${task.id}/steps`, { titles: [] })).statusCode,
    ).toBe(400);
    expect(
      (await call(alice, 'POST', `/api/tasks/${task.id}/steps`, { titles: ['  '] })).statusCode,
    ).toBe(400);
    for (let i = 0; i < 3; i++) {
      const batch = Array.from({ length: 10 }, (_, n) => `step ${i * 10 + n}`);
      expect(
        (await call(alice, 'POST', `/api/tasks/${task.id}/steps`, { titles: batch })).statusCode,
      ).toBe(201);
    }
    const over = await call(alice, 'POST', `/api/tasks/${task.id}/steps`, {
      titles: ['one too many'],
    });
    expect(over.statusCode).toBe(400);
  });

  it('steps give no points and do not complete the task', async () => {
    const task = await newTask(alice);
    const steps = (
      await call(alice, 'POST', `/api/tasks/${task.id}/steps`, { titles: ['a', 'b'] })
    ).json();
    for (const s of steps)
      await call(alice, 'PATCH', `/api/tasks/${task.id}/steps/${s.id}`, { done: true });
    const before = (await call(alice, 'GET', '/api/points')).json().balance;
    const open = (await call(alice, 'GET', '/api/tasks?status=open')).json();
    expect(open.some((t: { id: string }) => t.id === task.id)).toBe(true);
    const after = (await call(alice, 'GET', '/api/points')).json().balance;
    expect(after).toBe(before);
  });

  it('deleting a task removes its steps', async () => {
    const task = await newTask(alice);
    await call(alice, 'POST', `/api/tasks/${task.id}/steps`, { titles: ['gone soon'] });
    await call(alice, 'DELETE', `/api/tasks/${task.id}`);
    const list = (await call(alice, 'GET', '/api/tasks')).json();
    expect(JSON.stringify(list)).not.toContain('gone soon');
  });

  it('requires a login', async () => {
    const task = await newTask(alice);
    const url = `/api/tasks/${task.id}/steps`;
    const res = await app.inject({ method: 'POST', url, payload: { titles: ['a'] } });
    expect(res.statusCode).toBe(401);
  });
});
