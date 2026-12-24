import axios from "axios";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import useAuth from "./useAuth";

const axiosSecure = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'https://dialoguedockserver.vercel.app'
});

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

axiosSecure.interceptors.response.use(
    response => response,
    async error => {
        // 403 means "signed in but not allowed", so it must not sign the user out.
        if (error.response?.status === 401) {
            await onSessionExpired?.();
        }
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
