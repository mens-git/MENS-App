import AsyncStorage from "@react-native-async-storage/async-storage";
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import {
    createUserWithEmailAndPassword,
    deleteUser,
    EmailAuthProvider,
    GoogleAuthProvider,
    reauthenticateWithCredential,
    signInWithCredential,
    signInWithEmailAndPassword,
    UserCredential
} from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where, writeBatch } from "firebase/firestore";
import { auth, db } from "./firebaseConfig";

// Configure Google Sign-In
GoogleSignin.configure({
    webClientId: '530801724482-g2vd832v8uci7lcddjemh78elrd1rpiu.apps.googleusercontent.com',
});

export const AuthService = {
    async register(email: string, password: string, fullName: string): Promise<UserCredential> {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        const user = cred.user;

        // Auto-generate username
        // Strategy: @Firstname + 4 random digits
        // Normalize to remove accents: "Tomás" -> "Tomas"
        const normalized = fullName.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        let cleanName = normalized.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '');

        // Fallback: if cleanName is empty, use email prefix
        if (!cleanName) {
            cleanName = email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
        }
        // Ultimate fallback
        if (!cleanName) {
            cleanName = 'user';
        }

        const randomSuffix = Math.floor(1000 + Math.random() * 9000);
        const username = `@${cleanName}${randomSuffix}`;

        // Create initial user document immediately
        await setDoc(doc(db, 'users', user.uid), {
            email: email,
            displayName: fullName,
            username: username,
            photoURL: '',
            experienceLevel: null, // Will be set in onboarding
            onboardingCompleted: false,
            createdAt: new Date(),
            updatedAt: new Date(),
        });

        return cred;
    },

    async login(email: string, password: string): Promise<UserCredential> {
        return signInWithEmailAndPassword(auth, email, password);
    },

    /**
     * Sign in with Google
     * @returns UserCredential from Firebase
     */
    async signInWithGoogle(): Promise<UserCredential> {
        try {
            // Check if device supports Google Play Services
            await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

            // Force account picker by signing out first
            try {
                await GoogleSignin.signOut();
            } catch (e) {
                // Ignore - user might not have been signed in
            }

            // Get user info from Google (now will show picker)
            const userInfo = await GoogleSignin.signIn();
            const idToken = userInfo.data?.idToken;

            if (!idToken) {
                throw new Error('No ID token received from Google');
            }

            // Create Firebase credential with the Google ID token
            const googleCredential = GoogleAuthProvider.credential(idToken);

            // Sign in to Firebase with the credential
            const cred = await signInWithCredential(auth, googleCredential);
            const user = cred.user;

            // Check if user document exists (is this a new user?)
            const userDocRef = doc(db, 'users', user.uid);
            const userDoc = await getDoc(userDocRef);

            if (!userDoc.exists()) {
                // New Google user - create their profile with auto-generated username
                const displayName = user.displayName || userInfo.data?.user?.name || 'Usuario';

                // Generate generic username: @user + 5-6 random digits
                const randomSuffix = Math.floor(10000 + Math.random() * 90000); // 10000-99999
                const username = `@user${randomSuffix}`;

                await setDoc(userDocRef, {
                    email: user.email,
                    displayName: displayName,
                    username: username,
                    photoURL: user.photoURL || '',
                    experienceLevel: null,
                    onboardingCompleted: false,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                });
                console.log('[AuthService] Created new Google user profile with username:', username);
            }

            return cred;
        } catch (error: any) {
            console.error('[AuthService] Google Sign-In error:', error);
            throw error;
        }
    },

    /**
     * Check if a username is already in use
     * @param username - The username to check (with or without @)
     * @returns true if available, false if taken
     */
    async checkUsernameAvailable(username: string): Promise<boolean> {
        // Normalize username (ensure it starts with @)
        const normalizedUsername = username.startsWith('@') ? username : `@${username}`;

        const usersQuery = query(
            collection(db, "users"),
            where("username", "==", normalizedUsername)
        );
        const snapshot = await getDocs(usersQuery);
        return snapshot.empty;
    },

    /**
     * Delete user account completely
     * This is a destructive, irreversible operation.
     * @param password - Required for re-authentication for password providers
     */
    async deleteAccount(password?: string): Promise<void> {
        const user = auth.currentUser;
        if (!user) {
            throw new Error("No authenticated user found");
        }

        const userId = user.uid;
        console.log(`[AuthService] Starting account deletion for user: ${userId}`);

        // Detect provider type
        const isGoogleUser = user.providerData.some(p => p.providerId === 'google.com');
        const isPasswordUser = user.providerData.some(p => p.providerId === 'password');

        // Step 0: Re-authenticate based on provider type
        if (isPasswordUser && password && user.email) {
            try {
                const credential = EmailAuthProvider.credential(user.email, password);
                await reauthenticateWithCredential(user, credential);
                console.log("[AuthService] Re-authenticated with password successfully");
            } catch (authError: any) {
                console.error("[AuthService] Re-authentication failed:", authError);
                if (authError.code === "auth/wrong-password" || authError.code === "auth/invalid-credential") {
                    throw new Error("Contraseña incorrecta. Por favor, verificá e intentá de nuevo.");
                }
                throw authError;
            }
        } else if (isGoogleUser) {
            // For Google users, we need to re-auth with Google
            try {
                console.log("[AuthService] Attempting Google re-authentication...");
                await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
                const userInfo = await GoogleSignin.signIn();
                const idToken = userInfo.data?.idToken;

                if (!idToken) {
                    throw new Error('No se pudo obtener el token de Google. Intenta de nuevo.');
                }

                const googleCredential = GoogleAuthProvider.credential(idToken);
                await reauthenticateWithCredential(user, googleCredential);
                console.log("[AuthService] Re-authenticated with Google successfully");
            } catch (googleError: any) {
                console.error("[AuthService] Google re-auth failed:", googleError);
                throw new Error("No se pudo verificar tu identidad con Google. Intenta cerrar sesión y volver a entrar.");
            }
        }

        try {
            // Step 1: Clean up routines
            await this.deleteUserCollectionData("routines", userId);

            // Step 2: Clean up modern workout sessions
            await this.deleteUserCollectionData("workoutSessions", userId);

            // Step 3: Clean up legacy workouts (just in case)
            await this.deleteUserCollectionData("workouts", userId);

            // Step 4: Clean up user analytics
            try {
                await deleteDoc(doc(db, "user_analytics", userId));
                console.log("[AuthService] Deleted user analytics");
            } catch (e) {
                console.warn("[AuthService] Could not delete analytics (maybe doesn't exist):", e);
            }

            // Step 5: Clean up custom exercises (subcollection of users)
            await this.deleteUserCollectionData(`users/${userId}/custom_exercises`, userId);

            // Step 6: Delete user document
            await deleteDoc(doc(db, "users", userId));
            console.log("[AuthService] Deleted user profile document");

            // Step 7: Finally delete the Firebase Auth account
            await deleteUser(user);
            console.log("[AuthService] Deleted Firebase Auth account");

            // Step 8: Clean local data
            await this.cleanLocalData();

        } catch (error: any) {
            console.error("[AuthService] Failed at some step of account deletion:", error);

            if (error.code === "auth/requires-recent-login") {
                throw new Error("Por seguridad, necesitás volver a iniciar sesión antes de eliminar tu cuenta.");
            }
            throw error;
        }
    },

    /**
     * Helper to delete all documents in a collection belonging to a user
     */
    async deleteUserCollectionData(collectionPath: string, userId: string): Promise<void> {
        try {
            const q = query(collection(db, collectionPath), where("userId", "==", userId));
            const snapshot = await getDocs(q);

            if (!snapshot.empty) {
                const batch = writeBatch(db);
                snapshot.docs.forEach((docSnap) => batch.delete(docSnap.ref));
                await batch.commit();
                console.log(`[AuthService] Deleted ${snapshot.docs.length} documents from ${collectionPath}`);
            }
        } catch (error) {
            console.warn(`[AuthService] Non-critical error deleting ${collectionPath}:`, error);
            // We don't throw here to allow other deletions to proceed, 
            // but the "Missing or insufficient permissions" might still bubble up if it's the main error.
        }
    },

    getErrorMessage(err: any): string {
        return err?.code === "auth/invalid-email"
            ? "Email inválido."
            : err?.code === "auth/wrong-password"
                ? "Contraseña incorrecta."
                : err?.code === "auth/user-not-found"
                    ? "No existe un usuario con ese email."
                    : err?.code === "auth/email-already-in-use"
                        ? "Ya existe una cuenta con ese email."
                        : "Error al autenticar. Revisá los datos.";
    },

    /**
     * Clears all local application data (AsyncStorage)
     * Useful for logout or account deletion
     */
    async cleanLocalData(): Promise<void> {
        try {
            // Option 1: Clear everything (Safest for "reset")
            // await AsyncStorage.clear();

            // Option 2: Clear specific keys (if we want to keep some device-specific flags like "hasSeenOnboarding" - though for this user request we want a full reset)
            // For now, let's clear all known keys to ensure fresh start
            const keys = await AsyncStorage.getAllKeys();
            await AsyncStorage.multiRemove(keys);
            console.log("[AuthService] Local data cleared");
        } catch (error) {
            console.error("[AuthService] Error clearing local data:", error);
        }
    },
};
