import { create } from "zustand";
import {
    listAdminChits,
    listAvailableChits,
    listChitMembers,
    listMyChits,
} from "../services/chit.api";
import type { AdminChitList, ChitMember, ChitMemberStatusCounts, ChitScheme, MyChit } from "../types/chit";

const CACHE_TTL = 60 * 1000;

interface CachedValue<T> {
    value: T;
    fetchedAt: number;
}

interface ChitStore {
    availableChits: ChitScheme[];
    myChits: MyChit[];
    adminChits: ChitScheme[];
    adminMemberStatusCounts: ChitMemberStatusCounts;
    membersByChitId: Record<string, { scheme: ChitScheme; members: ChitMember[] }>;
    customerFetchedAt: number | null;
    availableFetchedAt: number | null;
    adminFetchedAt: number | null;
    membersFetchedAt: Record<string, number>;
    loading: {
        customer: boolean;
        admin: boolean;
        members: Record<string, boolean>;
    };
    fetchCustomerData: (force?: boolean) => Promise<void>;
    fetchAvailableChits: (force?: boolean) => Promise<ChitScheme[]>;
    fetchAdminChits: (force?: boolean) => Promise<void>;
    fetchChitMembers: (
        chitId: string,
        force?: boolean
    ) => Promise<{ scheme: ChitScheme; members: ChitMember[] }>;
    clear: () => void;
}

export const useChitStore = create<ChitStore>((set, get) => {
    let generation = 0;
    const requests = new Map<string, Promise<unknown>>();

    const isFresh = (fetchedAt: number | null) =>
        fetchedAt !== null && Date.now() - fetchedAt < CACHE_TTL;

    const runRequest = <T,>(
        key: string,
        force: boolean,
        cached: CachedValue<T> | null,
        load: () => Promise<T>,
        onLoading: (loading: boolean) => void,
        onSuccess: (value: T, fetchedAt: number) => void
    ): Promise<T> => {
        if (!force && cached && isFresh(cached.fetchedAt)) {
            return Promise.resolve(cached.value);
        }

        const inFlight = requests.get(key) as Promise<T> | undefined;
        if (inFlight) return inFlight;

        const requestGeneration = generation;
        if (!cached) onLoading(true);

        const request = load()
            .then((value) => {
                if (requestGeneration === generation) {
                    onSuccess(value, Date.now());
                }
                return value;
            })
            .finally(() => {
                if (requestGeneration === generation) {
                    onLoading(false);
                    requests.delete(key);
                }
            });

        requests.set(key, request);
        return request;
    };

    return {
        availableChits: [],
        myChits: [],
        adminChits: [],
        adminMemberStatusCounts: {
            inProgress: 0,
            cancelled: 0,
            readyForRedemption: 0,
            redeemed: 0,
        },
        membersByChitId: {},
        customerFetchedAt: null,
        availableFetchedAt: null,
        adminFetchedAt: null,
        membersFetchedAt: {},
        loading: {
            customer: false,
            admin: false,
            members: {},
        },
        fetchAvailableChits: (force = false) => {
            const state = get();
            const cached: CachedValue<ChitScheme[]> | null = state.availableFetchedAt === null
                ? null
                : { value: state.availableChits, fetchedAt: state.availableFetchedAt };
            return runRequest(
                "available",
                force,
                cached,
                listAvailableChits,
                () => undefined,
                (availableChits, availableFetchedAt) => set({ availableChits, availableFetchedAt })
            );
        },
        fetchCustomerData: async (force = false) => {
            const state = get();
            const cached =
                state.customerFetchedAt === null
                    ? null
                    : {
                        value: {
                            availableChits: state.availableChits,
                            myChits: state.myChits,
                        },
                        fetchedAt: state.customerFetchedAt,
                    };

            await runRequest(
                "customer",
                force,
                cached,
                async () => {
                    const [availableChits, myChits] = await Promise.all([
                        listAvailableChits(),
                        listMyChits(),
                    ]);
                    return { availableChits, myChits };
                },
                (customer) =>
                    set((current) => ({
                        loading: { ...current.loading, customer },
                    })),
                (value, fetchedAt) =>
                    set({
                        availableChits: value.availableChits,
                        myChits: value.myChits,
                        customerFetchedAt: fetchedAt,
                    })
            );
        },
        fetchAdminChits: (force = false) => {
            const state = get();
            const cached: CachedValue<AdminChitList> | null =
                state.adminFetchedAt === null
                    ? null
                    : {
                        value: {
                            schemes: state.adminChits,
                            statusCounts: state.adminMemberStatusCounts,
                        },
                        fetchedAt: state.adminFetchedAt,
                    };

            return runRequest(
                "admin",
                force,
                cached,
                listAdminChits,
                (admin) =>
                    set((current) => ({
                        loading: { ...current.loading, admin },
                    })),
                (result, adminFetchedAt) => set({
                    adminChits: result.schemes,
                    adminMemberStatusCounts: result.statusCounts,
                    adminFetchedAt,
                })
            ).then(() => undefined);
        },
        fetchChitMembers: (chitId, force = false) => {
            const state = get();
            const cachedValue = state.membersByChitId[chitId];
            const fetchedAt = state.membersFetchedAt[chitId] ?? null;
            const cached: CachedValue<{
                scheme: ChitScheme;
                members: ChitMember[];
            }> | null =
                cachedValue && fetchedAt !== null
                    ? { value: cachedValue, fetchedAt }
                    : null;

            return runRequest(
                `members:${chitId}`,
                force,
                cached,
                () => listChitMembers(chitId),
                (membersLoading) =>
                    set((current) => ({
                        loading: {
                            ...current.loading,
                            members: {
                                ...current.loading.members,
                                [chitId]: membersLoading,
                            },
                        },
                    })),
                (value, membersFetchedAt) =>
                    set((current) => ({
                        membersByChitId: {
                            ...current.membersByChitId,
                            [chitId]: value,
                        },
                        membersFetchedAt: {
                            ...current.membersFetchedAt,
                            [chitId]: membersFetchedAt,
                        },
                    }))
            );
        },
        clear: () => {
            generation += 1;
            requests.clear();
            set({
                availableChits: [],
                myChits: [],
                adminChits: [],
                adminMemberStatusCounts: {
                    inProgress: 0,
                    cancelled: 0,
                    readyForRedemption: 0,
                    redeemed: 0,
                },
                membersByChitId: {},
                customerFetchedAt: null,
                availableFetchedAt: null,
                adminFetchedAt: null,
                membersFetchedAt: {},
                loading: {
                    customer: false,
                    admin: false,
                    members: {},
                },
            });
        },
    };
});
