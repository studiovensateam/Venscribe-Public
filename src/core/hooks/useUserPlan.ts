import { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';

export type UserPlan = 'starter' | 'pro';

interface UserPlanState {
    plan: UserPlan;
    isActive: boolean;
    isLoading: boolean;
    lemonCustomerId?: string;
}

export const useUserPlan = (): UserPlanState => {
    const { user } = useAuth();
    const [planState, setPlanState] = useState<UserPlanState>({
        plan: 'starter',
        isActive: false,
        isLoading: true,
    });

    useEffect(() => {
        if (!user) {
            setPlanState({
                plan: 'starter',
                isActive: false,
                isLoading: false,
            });
            return;
        }

        // Listen to the user's document in Firestore
        const userDocRef = doc(db, 'users', user.uid);
        const unsubscribe = onSnapshot(
            userDocRef,
            (docSnapshot) => {
                if (docSnapshot.exists()) {
                    const data = docSnapshot.data();
                    setPlanState({
                        plan: (data.plan as UserPlan) || 'starter',
                        isActive: data.isActive ?? false,
                        isLoading: false,
                        lemonCustomerId: data.lemonCustomerId,
                    });
                } else {
                    // User document doesn't exist yet, default to starter
                    setPlanState({
                        plan: 'starter',
                        isActive: false,
                        isLoading: false,
                    });
                }
            },
            (error) => {
                console.error('Error listening to user plan:', error);
                // On error, use cached/default values
                setPlanState((prev) => ({
                    ...prev,
                    isLoading: false,
                }));
            }
        );

        return () => unsubscribe();
    }, [user]);

    return planState;
};
