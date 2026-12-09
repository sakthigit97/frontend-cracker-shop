import type { ChitMember, ChitPerk } from "../types/chit";

export function getChitPerkDisplayLabel(perk: ChitPerk): string {
    if (perk.kind !== "discount") return perk.label;

    if (typeof perk.discountValue !== "number") {
        return perk.label.replace(/\s+discount$/i, " extra bonus");
    }

    const value = perk.discountType === "percentage"
        ? `${perk.discountValue}%`
        : `₹${perk.discountValue.toLocaleString("en-IN")}`;
    return `${value} extra bonus`;
}

export function getSelectedChitPerkLabels(
    member: ChitMember,
    schemePerks: ChitPerk[] = []
): string[] {
    const labels = member.selectedPerkLabels?.length
        ? member.selectedPerkLabels
        : member.selectedPerkLabel
            ? [member.selectedPerkLabel]
            : [];
    const ids = member.selectedPerkIds?.length
        ? member.selectedPerkIds
        : member.selectedPerkId
            ? [member.selectedPerkId]
            : [];

    if (ids.length > 0) {
        return ids.map((id, index) => {
            const perk = schemePerks.find((candidate) => candidate.id === id);
            return perk ? getChitPerkDisplayLabel(perk) : labels[index] ?? id;
        });
    }

    return labels.map((label) => {
        const perk = schemePerks.find((candidate) => candidate.label === label);
        return perk ? getChitPerkDisplayLabel(perk) : label;
    });
}
