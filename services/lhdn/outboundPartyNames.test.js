'use strict';

const path = require('path');
const fs = require('fs');

const {
    isLikelyStreetAddress,
    looksLikeCompanyName,
    isLikelyWrongPartyName,
    pickPartyNameFromHeader,
    findPartyRegistrationNameColumnIndices,
    extractSupplierInfo,
    extractBuyerInfo,
} = require('./outboundPartyNames');

const {
    SAMPLE_EXPECTED,
    publicSamplePath,
    writePublicSampleXlsx,
    readSampleDataWithHeaders,
} = require('./outboundPartyNames.sample');

describe('outboundPartyNames', () => {
    describe('isLikelyStreetAddress', () => {
        it('treats PLO / lot-style lines as addresses (INV260326030089 case)', () => {
            expect(isLikelyStreetAddress('PLO 52, Jalan Persiaran Teknologi')).toBe(true);
            expect(isLikelyStreetAddress('PLO 52,')).toBe(true);
        });
        it('treats numbered road / industrial lines as addresses (Tampines-style)', () => {
            expect(isLikelyStreetAddress('16 TAMPINES INDUSTRIAL CRESCENT')).toBe(true);
            expect(isLikelyStreetAddress('1 KALLANG SECTOR')).toBe(true);
        });
        it('does not flag legal names', () => {
            expect(isLikelyStreetAddress('SKP BM ELECTRONICS SDN BHD')).toBe(false);
        });
    });

    describe('looksLikeCompanyName', () => {
        it('recognises Malaysian SDN BHD', () => {
            expect(looksLikeCompanyName('SKP BM ELECTRONICS SDN BHD')).toBe(true);
        });
        it('rejects address-like strings', () => {
            expect(looksLikeCompanyName('PLO 52, Jalan Test')).toBe(false);
        });
    });

    describe('isLikelyWrongPartyName', () => {
        it('rejects NA and phones', () => {
            expect(isLikelyWrongPartyName('NA')).toBe(true);
            expect(isLikelyWrongPartyName('+60123456789')).toBe(true);
        });
    });

    describe('pickPartyNameFromHeader — regression: wrong mapped column is address', () => {
        it('ignores colIdx 21 (address) and returns column 25', () => {
            const supplierName = SAMPLE_EXPECTED.supplierRegistrationName;
            const hRow = [];
            hRow[0] = 'H';
            hRow[21] = SAMPLE_EXPECTED.supplierAddressLine;
            hRow[25] = supplierName;
            const name = pickPartyNameFromHeader(hRow, 21, 25, 26, 20, 32);
            expect(name).toBe(supplierName);
        });
    });

    describe('findPartyRegistrationNameColumnIndices', () => {
        it('does not pick AddressLine column for supplier', () => {
            const mappingRow = [];
            mappingRow[21] = 'Invoice.AccountingSupplierParty.Party.PostalAddress.AddressLine';
            mappingRow[25] =
                'Invoice.AccountingSupplierParty.Party.PartyLegalEntity.RegistrationName';
            mappingRow[36] =
                'Invoice.AccountingCustomerParty.Party.PartyLegalEntity.RegistrationName';
            const grid = [[], mappingRow];
            const idx = findPartyRegistrationNameColumnIndices(grid);
            expect(idx.supplier).toBe(25);
            expect(idx.buyer).toBe(36);
        });

        it('short template: RegistrationName at AD (29), AddressLine at Z (25), not legacy Z', () => {
            const mappingRow = [];
            mappingRow[25] = 'AddressLine';
            mappingRow[29] = 'RegistrationName';
            mappingRow[40] = 'RegistrationName';
            const hRow = [];
            hRow[0] = 'H';
            hRow[25] = '16 TAMPINES INDUSTRIAL CRESCENT';
            hRow[29] = SAMPLE_EXPECTED.supplierRegistrationName;
            hRow[40] = SAMPLE_EXPECTED.buyerRegistrationName;
            const grid = [[], mappingRow, hRow];
            expect(findPartyRegistrationNameColumnIndices(grid)).toEqual({
                supplier: 29,
                buyer: 40,
            });
            expect(extractSupplierInfo(grid)).toEqual({
                registrationName: SAMPLE_EXPECTED.supplierRegistrationName,
            });
            expect(extractBuyerInfo(grid)).toEqual({
                registrationName: SAMPLE_EXPECTED.buyerRegistrationName,
            });
        });
    });

    describe('public/samples/lhdn-outbound-party-sample.xlsx (same read path as list-all)', () => {
        const samplePath = publicSamplePath(path.join(__dirname, '../..'));

        beforeAll(() => {
            writePublicSampleXlsx(samplePath);
            expect(fs.existsSync(samplePath)).toBe(true);
        });

        it('resolves under public/samples next to repo root', () => {
            expect(samplePath).toBe(
                path.normalize(path.join(__dirname, '../../public/samples/lhdn-outbound-party-sample.xlsx'))
            );
        });

        it('extracts supplier and buyer via XLSX + dataWithHeaders', () => {
            const dataWithHeaders = readSampleDataWithHeaders(samplePath);
            expect(extractSupplierInfo(dataWithHeaders)).toEqual({
                registrationName: SAMPLE_EXPECTED.supplierRegistrationName,
            });
            expect(extractBuyerInfo(dataWithHeaders)).toEqual({
                registrationName: SAMPLE_EXPECTED.buyerRegistrationName,
            });
        });
    });
});
