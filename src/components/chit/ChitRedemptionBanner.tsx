import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaCheckCircle, FaTimes } from "react-icons/fa";
import { jwtDecode } from "jwt-decode";
import { useAuth } from "../../store/auth.store";
import { useAlert } from "../../store/alert.store";
import { useChitStore } from "../../store/chit.store";

export default function ChitRedemptionBanner() {
    const { user } = useAuth();
    const { showAlert } = useAlert();
    const myChits = useChitStore((state) => state.myChits);
    const fetchCustomerData = useChitStore((state) => state.fetchCustomerData);
    const [dismissedSessionKey, setDismissedSessionKey] = useState("");
    const userId = user?.userId;
    const userRole = user?.role;
    const token = user?.token;
    const loginSessionKey = useMemo(() => {
        if (!userId || userRole !== "USER" || !token) return "";
        try {
            const decoded = jwtDecode<{ iat?: number; exp?: number; jti?: string }>(token);
            const sessionId = decoded.jti ?? `${decoded.iat ?? "active"}:${decoded.exp ?? ""}`;
            return `chit-redemption-dismissed:${userId}:${sessionId}`;
        } catch {
            return `chit-redemption-dismissed:${userId}:active`;
        }
    }, [token, userId, userRole]);

    useEffect(() => {
        if (userRole !== "USER") return;

        let isActive = true;
        let hasReportedError = false;
        const refreshCustomerData = () => {
            void fetchCustomerData(true).catch((error) => {
                console.error("Unable to load chit redemption status:", error);
                if (!isActive || hasReportedError) return;
                hasReportedError = true;
                showAlert({
                    type: "error",
                    message: error instanceof Error
                        ? error.message
                        : "Unable to check chit redemption status.",
                });
            });
        };
        const refreshWhenVisible = () => {
            if (document.visibilityState === "visible") refreshCustomerData();
        };

        refreshCustomerData();
        const intervalId = window.setInterval(refreshWhenVisible, 60_000);
        document.addEventListener("visibilitychange", refreshWhenVisible);

        return () => {
            isActive = false;
            window.clearInterval(intervalId);
            document.removeEventListener("visibilitychange", refreshWhenVisible);
        };
    }, [fetchCustomerData, showAlert, token, userId, userRole]);

    if (!loginSessionKey || dismissedSessionKey === loginSessionKey ||
        sessionStorage.getItem(loginSessionKey) === "1") {
        return null;
    }

    const readyChits = myChits.filter(({ member }) =>
        member.payoutStatus === "ready" &&
        member.membershipStatus !== "cancelled"
    );
    if (readyChits.length === 0) return null;

    const schemeNames = readyChits.map(({ scheme }) => scheme?.name ?? "Chit scheme");
    const closeBanner = () => {
        sessionStorage.setItem(loginSessionKey, "1");
        setDismissedSessionKey(loginSessionKey);
    };

    return (
        <div className="mx-auto w-full max-w-7xl px-4 pt-3 sm:px-6 lg:px-8">
            <div
                role="status"
                aria-live="polite"
                className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950 shadow-sm"
            >
                <div className="flex items-start gap-3">
                    <FaCheckCircle className="mt-0.5 shrink-0 text-emerald-700" aria-hidden="true" />
                    <div>
                        <p className="font-semibold">
                            {readyChits.length === 1
                                ? "You have a chit eligible for redemption"
                                : `You have ${readyChits.length} chits eligible for redemption`}
                        </p>
                        <p className="mt-1 text-sm">{schemeNames.join(", ")}</p>
                        <Link
                            to="/my-chits"
                            className="mt-2 inline-block text-sm font-semibold text-emerald-900 underline underline-offset-2"
                        >
                            View my chit schemes
                        </Link>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={closeBanner}
                    aria-label="Dismiss chit redemption notice for this login"
                    className="shrink-0 rounded-full p-1.5 text-emerald-800 hover:bg-emerald-100"
                >
                    <FaTimes aria-hidden="true" />
                </button>
            </div>
        </div>
    );
}
