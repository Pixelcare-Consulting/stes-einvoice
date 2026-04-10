/**
 * Shared LHDN-style outbound Excel fixture (INV260326030089 / PLO-vs-RegistrationName case).
 * Used by Jest and to populate public/samples/lhdn-outbound-party-sample.xlsx
 */
'use strict';

const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');

/** Expected party names embedded in the sample workbook */
const SAMPLE_EXPECTED = {
    supplierRegistrationName: 'SKP BM ELECTRONICS SDN BHD',
    buyerRegistrationName: 'SYARIKAT SIN KWANG PLASTIC INDUSTRIES SDN BHD',
    supplierAddressLine: 'PLO 52, Jalan Persiaran Teknologi Taman Teknologi Johor',
    buyerAddressLineSample: '20D, YISHUN AVENUE 7',
};

const SAMPLE_FILENAME = 'lhdn-outbound-party-sample.xlsx';

function publicSamplePath(repoRoot = path.join(__dirname, '../..')) {
    return path.join(repoRoot, 'public', 'samples', SAMPLE_FILENAME);
}

/** Build the same grid list-all uses (sheet_to_json … { header: 1 }) */
function buildSampleGridAoA() {
    const COLS = 50;
    const emptyRow = () => Array(COLS).fill('');
    const mappingRow = emptyRow();
    mappingRow[21] = 'Invoice.AccountingSupplierParty.Party.PostalAddress.AddressLine';
    mappingRow[25] =
        'Invoice.AccountingSupplierParty.Party.PartyLegalEntity.RegistrationName';
    mappingRow[36] =
        'Invoice.AccountingCustomerParty.Party.PartyLegalEntity.RegistrationName';

    const hRow = emptyRow();
    hRow[0] = 'H';
    hRow[21] = SAMPLE_EXPECTED.supplierAddressLine;
    hRow[25] = SAMPLE_EXPECTED.supplierRegistrationName;
    hRow[32] = SAMPLE_EXPECTED.buyerAddressLineSample;
    hRow[36] = SAMPLE_EXPECTED.buyerRegistrationName;

    return [emptyRow(), mappingRow, hRow];
}

/** Write workbook to public/samples (idempotent). */
function writePublicSampleXlsx(targetPath = publicSamplePath()) {
    const dir = path.dirname(targetPath);
    fs.mkdirSync(dir, { recursive: true });
    const ws = XLSX.utils.aoa_to_sheet(buildSampleGridAoA());
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, targetPath);
    return targetPath;
}

/** Load grid the same way as outbound-files readExcelWithLogging (first sheet, header: 1). */
function readSampleDataWithHeaders(targetPath = publicSamplePath()) {
    const wb = XLSX.readFile(targetPath, {
        cellFormula: false,
        cellHTML: false,
        cellNF: false,
        cellStyles: false,
        cellDates: false,
        sheetStubs: false,
        sheetRows: 400,
    });
    const firstSheetName = wb.SheetNames[0];
    const worksheet = wb.Sheets[firstSheetName];
    return XLSX.utils.sheet_to_json(worksheet, { header: 1 });
}

module.exports = {
    SAMPLE_EXPECTED,
    SAMPLE_FILENAME,
    publicSamplePath,
    buildSampleGridAoA,
    writePublicSampleXlsx,
    readSampleDataWithHeaders,
};
