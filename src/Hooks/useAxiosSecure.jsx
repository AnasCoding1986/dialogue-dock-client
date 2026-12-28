import axios from "axios";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getAuth } from "firebase/auth";
import { app } from "../Firebase/firebase.config";
import useAuth from "./useAuth";

const axiosSecure = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'https://dialoguedockserver.vercel.app'
});

const auth = getAuth(app);

// What to do when the session is no longer valid. Set by the hook below, which has router access.
let onSessionExpired = null;

// Registered once for the shared instance. Adding them inside the hook would stack a new pair on every render.
axiosSecure.interceptors.request.use(config => {
    const token = localStorage.getItem('access-token');
    if (token) {
        config.headers.authorization = `Bearer ${token}`;
    }
    return config;
});

// Runs a task once, and gives everyone who asks while it is running the same result.
const shared = (task) => {
    let running = null;
    return () => {
        running ??= task().finally(() => { running = null; });
        return running;
    };
};

// The API token lasts one hour. Firebase keeps the user signed in, so trade a fresh ID token for a new one.
const renewToken = shared(async () => {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) throw new Error('Not signed in');
    const idToken = await user.getIdToken(true);
    // Plain axios, so a 401 from /jwt cannot start another renewal.
    const res = await axios.post(`${axiosSecure.defaults.baseURL}/jwt`, { idToken });
    if (auth.currentUser?.uid !== user.uid) throw new Error('The account changed');
    localStorage.setItem('access-token', res.data.token);
});

const endSession = shared(async () => onSessionExpired?.());

axiosSecure.interceptors.response.use(
    response => response,
    async error => {
        const config = error.config;
        // 403 means "signed in but not allowed", so it must not sign the user out.
        if (error.response?.status !== 401 || !config) {
            return Promise.reject(error);
        }

        if (!config.retriedWithNewToken) {
            try {
                // Another request may have renewed the token while this one was on its way.
                const token = localStorage.getItem('access-token');
                if (!token || config.headers.authorization === `Bearer ${token}`) {
                    await renewToken();
                }
            } catch (renewError) {
                console.error('Could not renew the session:', renewError.message);
                if (!config.keepPage) await endSession();
                return Promise.reject(error);
            }
            // The request interceptor adds the new token. This happens once per request.
            return axiosSecure({ ...config, retriedWithNewToken: true });
        }

        if (!config.keepPage) await endSession();
        return Promise.reject(error);
    }
);

const useAxiosSecure = () => {
    const navigate = useNavigate();
    const { logOut } = useAuth();

    useEffect(() => {
        onSessionExpired = async () => {
            await logOut();
            navigate('/login');
        };
    });

    return axiosSecure;
};

export default useAxiosSecure;
