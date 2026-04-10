/**
 * Outbound Excel party name extraction (LHDN template grid, header: 1).
 * Used by routes/api/outbound-files.js list processing.
 */

function findOutboundHeaderRowArray(data) {
    if (!data || !Array.isArray(data)) return null;
    for (let i = 0; i < data.length; i++) {
        const row = data[i];
        if (!Array.isArray(row) || row.length === 0) continue;
        const first = row[0];
        const ft = first != null && first !== '' ? String(first).trim() : '';
        if (ft === 'H' || ft === 'h') return row;
    }
    if (data[3] && Array.isArray(data[3])) return data[3];
    return null;
}

function normalizeOutboundPartyName(value) {
    if (value == null) return null;
    if (typeof value === 'number' && !Number.isNaN(value)) return String(value);
    if (typeof value === 'string') {
        const t = value.trim();
        return t.length ? t : null;
    }
    return null;
}

function findPartyRegistrationNameColumnIndices(dataWithHeaders) {
    const result = { supplier: null, buyer: null };
    if (!dataWithHeaders || !Array.isArray(dataWithHeaders)) return result;
    const maxR = Math.min(15, dataWithHeaders.length);
    const shortCandidates = new Set();

    for (let r = 0; r < maxR; r++) {
        const row = dataWithHeaders[r];
        if (!Array.isArray(row)) continue;
        for (let c = 0; c < row.length; c++) {
            const raw = row[c];
            if (raw == null || raw === '') continue;
            const lower = String(raw).replace(/\s+/g, ' ').trim().toLowerCase();
            if (!lower.includes('registrationname')) continue;
            if (lower.includes('addressline') || lower.includes('streetname')) continue;
            if (lower.includes('postaladdress') && !lower.includes('partylegalentity')) continue;

            /* Full UBL path: column pinpoints supplier vs buyer */
            if (lower.includes('accountingsupplierparty')) {
                if (result.supplier == null) result.supplier = c;
                continue;
            }
            if (lower.includes('accountingcustomerparty')) {
                if (result.buyer == null) result.buyer = c;
                continue;
            }

            /*
             * Short template (row 2 labels like "RegistrationName" only — column Z is AddressLine).
             * Ignore other party paths so we only collect generic legal-entity name columns.
             */
            if (
                lower.includes('deliverycustomerparty') ||
                lower.includes('buyercustomerparty') ||
                lower.includes('payeeparty') ||
                lower.includes('taxrepresentativeparty')
            ) {
                continue;
            }
            shortCandidates.add(c);
        }
    }

    const sortedShort = [...shortCandidates].sort((a, b) => a - b);
    if (result.supplier == null && sortedShort.length >= 1) {
        result.supplier = sortedShort[0];
    }
    if (result.buyer == null && sortedShort.length >= 2) {
        result.buyer = sortedShort[1];
    }

    return result;
}

function isLikelyStreetAddress(name) {
    if (!name || typeof name !== 'string') return false;
    const t = name.trim();
    if (!t) return false;
    if (/^(PLO|LOT|PTD|NO\.|BLOK|TINGKAT|WISMA)/i.test(t)) return true;
    if (/^\d+[A-Za-z]?\s*,/i.test(t)) return true;
    if (/\b(Jalan|Jln\.?|Persiaran|Lorong|Kg\.|Kampung|Taman)\b/i.test(t)) return true;
    if (/^(GF|LG|UG)\b/i.test(t)) return true;
    if (/\bBLOCK\s+[A-Z0-9]+\b/i.test(t) && !/\b(SDN|BHD|PLT|LLP)\b/i.test(t)) return true;
    if (
        /^\d{1,4}\s+/.test(t) &&
        /\b(CRESCENT|AVENUE|ROAD|STREET|SECTOR|WAY|DRIVE|LANE|HIGHWAY|BOULEVARD)\b/i.test(t)
    ) {
        return true;
    }
    if (/\bINDUSTRIAL\s+(CRESCENT|AVENUE|PARK|ESTATE|AREA)\b/i.test(t)) return true;
    if (/^\d{1,4}\s+.{3,}\bINDUSTRIAL\b/i.test(t)) return true;
    return false;
}

function looksLikeCompanyName(name) {
    if (!name || typeof name !== 'string') return false;
    const t = name.trim();
    if (t.length < 4 || isLikelyStreetAddress(t)) return false;
    if (/\b(SDN\.?\s*BHD|BHD|BERHAD|PLT|LLP|ENTERPRISE|HOLDINGS|PTE\.?\s*LTD|LTD|INC)\b/i.test(t)) return true;
    if (t.length >= 10 && /^[A-Za-z0-9][A-Za-z0-9\s,.&'()-]+$/i.test(t)) return true;
    return false;
}

function isLikelyWrongPartyName(name) {
    if (!name || typeof name !== 'string') return true;
    const t = name.trim();
    if (!t) return true;
    if (isLikelyStreetAddress(t)) return true;
    if (/^N\/?A$/i.test(t)) return true;
    const compact = t.replace(/[\s()]/g, '');
    if (/^\+?\d[\d-]{6,}$/.test(compact)) return true;
    if (/^(0[1-9]|1[0-4])$/.test(t)) return true;
    if (/^\d{1,3}$/.test(t)) return true;
    return false;
}

function pickPartyNameFromHeader(headerRow, colIdx, legacyIdxA, legacyIdxB, scanLo, scanHi) {
    if (!headerRow || !Array.isArray(headerRow)) return null;

    const tryCandidate = (idx) => {
        if (idx == null || idx < 0 || idx >= headerRow.length) return null;
        const n = normalizeOutboundPartyName(headerRow[idx]);
        if (!n || isLikelyWrongPartyName(n)) return null;
        return n;
    };

    const candidates = [];
    const pushIfGood = (idx) => {
        const n = tryCandidate(idx);
        if (n) {
            candidates.push({ n, idx, company: looksLikeCompanyName(n) });
        }
    };

    if (colIdx != null && colIdx >= 0) pushIfGood(colIdx);
    for (const idx of [legacyIdxA, legacyIdxB]) pushIfGood(idx);

    const companyPick = candidates.find((c) => c.company);
    if (companyPick) return companyPick.n;
    if (candidates.length) return candidates[0].n;

    if (scanLo != null && scanHi != null) {
        for (let c = scanLo; c <= scanHi && c < headerRow.length; c++) {
            const n = tryCandidate(c);
            if (n && looksLikeCompanyName(n)) return n;
        }
        for (let c = scanLo; c <= scanHi && c < headerRow.length; c++) {
            const n = tryCandidate(c);
            if (n && n.length >= 12) return n;
        }
    }

    return null;
}

function extractSupplierInfo(data) {
    try {
        const headerRow = findOutboundHeaderRowArray(data);
        if (!headerRow) return {};
        const cols = findPartyRegistrationNameColumnIndices(data);
        const name = pickPartyNameFromHeader(headerRow, cols.supplier, 25, 26, 20, 32);
        return { registrationName: name };
    } catch (error) {
        console.error('Error extracting supplier info:', error);
        return {};
    }
}

function extractBuyerInfo(data) {
    try {
        const headerRow = findOutboundHeaderRowArray(data);
        if (!headerRow) return {};
        const cols = findPartyRegistrationNameColumnIndices(data);
        const name = pickPartyNameFromHeader(headerRow, cols.buyer, 36, 37, 33, 42);
        return { registrationName: name };
    } catch (error) {
        console.error('Error extracting buyer info:', error);
        return {};
    }
}

module.exports = {
    findOutboundHeaderRowArray,
    normalizeOutboundPartyName,
    findPartyRegistrationNameColumnIndices,
    isLikelyStreetAddress,
    looksLikeCompanyName,
    isLikelyWrongPartyName,
    pickPartyNameFromHeader,
    extractSupplierInfo,
    extractBuyerInfo,
};
