// The API token lasts one hour. These tests check what happens when it runs out.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import axios from 'axios';
import useAxiosSecure from '../src/Hooks/useAxiosSecure';

const mocks = vi.hoisted(() => ({
    navigate: vi.fn(),
    logOut: vi.fn(async () => {}),
    auth: { authStateReady: async () => {}, currentUser: null },
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('firebase/auth', () => ({ getAuth: () => mocks.auth }));
vi.mock('../src/Firebase/firebase.config', () => ({ app: {} }));
vi.mock('../src/Hooks/useAuth', () => ({ default: () => ({ logOut: mocks.logOut }) }));

let api;
let validToken;
let calls;

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('access-token', 'old');
    mocks.auth.currentUser = { uid: 'u1', getIdToken: async () => 'id-token' };
    validToken = 'new';
    calls = 0;
    api = renderHook(() => useAxiosSecure()).result.current;
    // Stands in for the server: only the valid token is accepted.
    api.defaults.adapter = async (config) => {
        calls += 1;
        const ok = config.headers.authorization === `Bearer ${validToken}`;
        const status = config.url === '/forbidden' ? 403 : ok ? 200 : 401;
        const response = { status, data: { url: config.url }, config, headers: {} };
        if (status === 200) return response;
        throw Object.assign(new Error(String(status)), { config, response });
    };
    vi.spyOn(axios, 'post').mockResolvedValue({ data: { token: 'new' } });
});
afterEach(() => vi.restoreAllMocks());

test('an expired token is renewed and the request succeeds, without signing out', async () => {
    const res = await api.get('/users');
    expect(res.status).toBe(200);
    expect(localStorage.getItem('access-token')).toBe('new');
    expect(mocks.logOut).not.toHaveBeenCalled();
});

test('several requests at once renew the token only once', async () => {
    const all = await Promise.all(['/a', '/b', '/c', '/d'].map((path) => api.get(path)));
    expect(all.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    expect(axios.post).toHaveBeenCalledTimes(1);
});

test('a user who is no longer signed in goes to the login page', async () => {
    mocks.auth.currentUser = null;
    await expect(api.get('/users')).rejects.toThrow('401');
    expect(mocks.logOut).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).toHaveBeenCalledWith('/login');
});

test('a server that refuses the new token too is asked only twice', async () => {
    validToken = 'something else';
    await expect(api.get('/users')).rejects.toThrow('401');
    expect(calls).toBe(2);
    expect(mocks.logOut).toHaveBeenCalledTimes(1);
});

test('"not allowed" does not sign the user out', async () => {
    await expect(api.get('/forbidden')).rejects.toThrow('403');
    expect(axios.post).not.toHaveBeenCalled();
    expect(mocks.logOut).not.toHaveBeenCalled();
});

test('keepPage keeps the user on the page, so a payment ID is not lost', async () => {
    mocks.auth.currentUser = null;
    await expect(api.patch('/users/a@x.com', {}, { keepPage: true })).rejects.toThrow('401');
    expect(mocks.logOut).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
});
