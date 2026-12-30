import { createContext, useEffect, useState } from "react";
import { GoogleAuthProvider, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile } from "firebase/auth";
import { app } from "../Firebase/firebase.config";
import useAxiosPublic from '../Hooks/useAxiosPublic';


export const AuthContext = createContext(null);

const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();

const AuthProvider = ({ children }) => {

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const axiosPublic = useAxiosPublic();

    const createUser = (email, password) => {
        setLoading(true);
        return createUserWithEmailAndPassword(auth, email, password)
    }

    const signIn = (email, password) => {
        setLoading(true);
        return signInWithEmailAndPassword(auth, email, password)
    }

    const signInWithGoogle = () => {
        setLoading(true);
        return signInWithPopup(auth, googleProvider);
    }

    const logOut = () => {
        setLoading(true);
        return signOut(auth)
    }

    const resetPassword = (email) => {
        return sendPasswordResetEmail(auth, email);
    }

    const updateUserProfile = (name, photo) => {
        return updateProfile(auth.currentUser, {
            displayName: name, photoURL: photo
        }).then(() => {
            // Manually update the user state to reflect changes immediately
            setUser({ ...auth.currentUser });
            return auth.currentUser.reload();
        });
    }

    // Saves the user in the database. The server takes the email from the ID token.
    const saveUser = async (firebaseUser, { name, photo } = {}) => {
        const idToken = await firebaseUser.getIdToken();
        return axiosPublic.post('/users', {
            idToken,
            email: firebaseUser.email,
            name: name || firebaseUser.displayName,
            photo: photo || firebaseUser.photoURL
        });
    }

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async currentUser => {
            if (currentUser) {
                // Trade the Firebase ID token for an API token before showing the user as
                // signed in, so the first secure requests already carry it.
                try {
                    const idToken = await currentUser.getIdToken();
                    const res = await axiosPublic.post('/jwt', { idToken });
                    localStorage.setItem('access-token', res.data.token);
                } catch (err) {
                    localStorage.removeItem('access-token');
                    console.error('Could not get an API token:', err);
                }
            } else {
                localStorage.removeItem('access-token');
            }
            // Ignore the result if the account changed while waiting.
            if (auth.currentUser?.uid !== currentUser?.uid) return;
            setUser(currentUser);
            setLoading(false);
        });
        return () => {
            return unsubscribe();
        }
    }, [axiosPublic])

    const authInfo = {
        user,
        loading,
        createUser,
        signIn,
        logOut,
        resetPassword,
        updateUserProfile,
        saveUser,
        signInWithGoogle
    }

    return (
        <AuthContext.Provider value={authInfo}>
            {children}
        </AuthContext.Provider>
    );
};

export default AuthProvider;