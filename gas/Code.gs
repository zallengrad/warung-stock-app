/**
 * Google Apps Script Web App untuk Aplikasi Pencatatan Stok Barang (Warung Wage)
 *
 * Cara Setup:
 * 1. Buat Google Spreadsheet baru, lalu buka menu Extensions -> Apps Script.
 * 2. Hapus kode default dan tempel seluruh kode ini.
 * 3. Klik Deploy -> New deployment -> pilih Type: Web app.
 * 4. Execute as: "Me", Who has access: "Anyone".
 * 5. Klik Deploy, salin Web App URL, lalu masukkan ke .env.local sebagai NEXT_PUBLIC_GAS_URL.
 */

const SHEET_NAME = 'Master_Barang';
const HEADERS = [
  'id',
  'nama_barang',
  'kategori',
  'stok',
  'satuan',
  'harga_beli',
  'harga_jual',
  'updated_at',
];

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  return sheet;
}

function getWibTimestamp() {
  return Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
}

function createJsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function rowToObject(row) {
  return {
    id: String(row[0] || ''),
    nama_barang: String(row[1] || ''),
    kategori: String(row[2] || 'Lainnya'),
    stok: Number(row[3] || 0),
    satuan: String(row[4] || 'pcs'),
    harga_beli: Number(row[5] || 0),
    harga_jual: Number(row[6] || 0),
    updated_at: String(row[7] || ''),
  };
}

function doGet(e) {
  try {
    const sheet = getOrCreateSheet();
    const lastRow = sheet.getLastRow();

    if (lastRow <= 1) {
      if (e && e.parameter && e.parameter.id) {
        return createJsonResponse({
          status: 'error',
          message: 'Barang tidak ditemukan',
          data: null,
        });
      }
      return createJsonResponse({
        status: 'success',
        data: [],
      });
    }

    const rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
    const items = rows
      .filter((row) => String(row[0] || '').trim() !== '')
      .map(rowToObject);

    if (e && e.parameter && e.parameter.id) {
      const targetId = String(e.parameter.id).trim();
      const found = items.find((item) => item.id === targetId);
      if (!found) {
        return createJsonResponse({
          status: 'error',
          message: 'Barang tidak ditemukan',
          data: null,
        });
      }
      return createJsonResponse({
        status: 'success',
        data: found,
      });
    }

    return createJsonResponse({
      status: 'success',
      data: items,
    });
  } catch (err) {
    return createJsonResponse({
      status: 'error',
      message: err.message || 'Gagal membaca data dari Spreadsheet',
    });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const body = JSON.parse(e.postData.contents || '{}');
    const action = String(body.action || '').toLowerCase();
    const sheet = getOrCreateSheet();

    if (action === 'create') {
      const namaBarang = String(body.nama_barang || '').trim();
      if (!namaBarang) {
        return createJsonResponse({
          status: 'error',
          message: 'Nama barang wajib diisi',
        });
      }

      const now = getWibTimestamp();
      const newItem = {
        id: String(body.id || 'BRG-' + Date.now()),
        nama_barang: namaBarang,
        kategori: String(body.kategori || 'Lainnya').trim() || 'Lainnya',
        stok: Math.max(0, Number(body.stok || 0)),
        satuan: String(body.satuan || 'pcs').trim() || 'pcs',
        harga_beli: Math.max(0, Number(body.harga_beli || 0)),
        harga_jual: Math.max(0, Number(body.harga_jual || 0)),
        updated_at: now,
      };

      sheet.appendRow([
        newItem.id,
        newItem.nama_barang,
        newItem.kategori,
        newItem.stok,
        newItem.satuan,
        newItem.harga_beli,
        newItem.harga_jual,
        newItem.updated_at,
      ]);

      return createJsonResponse({
        status: 'success',
        message: 'Barang berhasil ditambahkan',
        data: newItem,
      });
    }

    if (action === 'update') {
      const targetId = String(body.id || '').trim();
      if (!targetId) {
        return createJsonResponse({
          status: 'error',
          message: 'ID barang wajib disertakan',
        });
      }

      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) {
        return createJsonResponse({
          status: 'error',
          message: 'Data barang kosong',
        });
      }

      const rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
      const rowIndex = rows.findIndex((r) => String(r[0]).trim() === targetId);

      if (rowIndex === -1) {
        return createJsonResponse({
          status: 'error',
          message: 'Barang dengan ID ' + targetId + ' tidak ditemukan',
        });
      }

      const existing = rowToObject(rows[rowIndex]);
      const now = getWibTimestamp();
      const updatedItem = {
        id: existing.id,
        nama_barang:
          body.nama_barang !== undefined
            ? String(body.nama_barang).trim()
            : existing.nama_barang,
        kategori:
          body.kategori !== undefined
            ? String(body.kategori).trim() || 'Lainnya'
            : existing.kategori,
        stok:
          body.stok !== undefined
            ? Math.max(0, Number(body.stok))
            : existing.stok,
        satuan:
          body.satuan !== undefined
            ? String(body.satuan).trim() || 'pcs'
            : existing.satuan,
        harga_beli:
          body.harga_beli !== undefined
            ? Math.max(0, Number(body.harga_beli))
            : existing.harga_beli,
        harga_jual:
          body.harga_jual !== undefined
            ? Math.max(0, Number(body.harga_jual))
            : existing.harga_jual,
        updated_at: now,
      };

      sheet
        .getRange(rowIndex + 2, 1, 1, HEADERS.length)
        .setValues([
          [
            updatedItem.id,
            updatedItem.nama_barang,
            updatedItem.kategori,
            updatedItem.stok,
            updatedItem.satuan,
            updatedItem.harga_beli,
            updatedItem.harga_jual,
            updatedItem.updated_at,
          ],
        ]);

      return createJsonResponse({
        status: 'success',
        message: 'Barang berhasil diperbarui',
        data: updatedItem,
      });
    }

    if (action === 'delete') {
      const targetId = String(body.id || '').trim();
      if (!targetId) {
        return createJsonResponse({
          status: 'error',
          message: 'ID barang wajib disertakan',
        });
      }

      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) {
        return createJsonResponse({
          status: 'error',
          message: 'Data barang kosong',
        });
      }

      const idValues = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      const rowIndex = idValues.findIndex(
        (r) => String(r[0]).trim() === targetId
      );

      if (rowIndex === -1) {
        return createJsonResponse({
          status: 'error',
          message: 'Barang tidak ditemukan',
        });
      }

      sheet.deleteRow(rowIndex + 2);

      return createJsonResponse({
        status: 'success',
        message: 'Barang berhasil dihapus',
        data: { id: targetId },
      });
    }

    return createJsonResponse({
      status: 'error',
      message: 'Action tidak dikenali. Gunakan: create, update, atau delete.',
    });
  } catch (err) {
    return createJsonResponse({
      status: 'error',
      message: err.message || 'Terjadi kesalahan saat memproses permintaan',
    });
  } finally {
    lock.releaseLock();
  }
}
