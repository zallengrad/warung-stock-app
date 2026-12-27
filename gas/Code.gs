/**
 * Google Apps Script Web App Pusat — Aplikasi Pencatatan Stok Multi-Warung
 * Fase 1: CRUD Master_Barang
 * Fase 2: Autentikasi Login-Only (Tab Users)
 * Fase 3: Arsitektur Multi-Warung (Beda File Spreadsheet) & Auto-Generate Spreadsheet via DriveApp
 *
 * Cara Setup Script Properties (Project Settings -> Script Properties):
 * - TEMPLATE_SPREADSHEET_ID : ID file Spreadsheet "Template_Stok_Warung" (berisi tab Master_Barang)
 * - TARGET_FOLDER_ID        : ID folder Google Drive "Database_Warung"
 * - ADMIN_SECRET            : Kunci rahasia acak (harus sama persis dengan ADMIN_SECRET di .env.local / Vercel)
 *
 * Struktur Header Tab "Users" di DB_Master_Users:
 * user_id | username | password | nama_warung | role | spreadsheet_id | spreadsheet_url | owner_email | status
 *
 * Cara Update Deployment:
 * Deploy -> Manage deployments -> Edit (ikon pensil) -> Version: New version -> Deploy
 * (Setujui izin akses Google Drive saat diminta re-authorize).
 */

const BARANG_SHEET_NAME = 'Master_Barang';
const BARANG_HEADERS = [
  'id',
  'nama_barang',
  'kategori',
  'stok',
  'satuan',
  'harga_beli',
  'harga_jual',
  'updated_at',
];

const USERS_SHEET_NAME = 'Users';
const USERS_HEADERS = [
  'user_id',
  'username',
  'password',
  'nama_warung',
  'role',
  'spreadsheet_id',
  'spreadsheet_url',
  'owner_email',
  'status',
];

function createJsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getWibTimestamp() {
  return Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
}

function getScriptProperty(key) {
  return String(
    PropertiesService.getScriptProperties().getProperty(key) || ''
  ).trim();
}

function getWarungSheet(spreadsheetId) {
  const cleanId = String(spreadsheetId || '').trim();
  if (!cleanId) {
    throw new Error('spreadsheet_id wajib disertakan.');
  }

  let ss;
  try {
    ss = SpreadsheetApp.openById(cleanId);
  } catch (err) {
    throw new Error(
      'File Spreadsheet warung tidak dapat dibuka. Pastikan spreadsheet_id valid dan akun pemilik GAS memiliki akses.'
    );
  }

  let sheet = ss.getSheetByName(BARANG_SHEET_NAME);
  if (!sheet) {
    throw new Error(
      'Tab Master_Barang tidak ditemukan pada file spreadsheet warung.'
    );
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, BARANG_HEADERS.length).setValues([BARANG_HEADERS]);
    sheet.getRange(1, 1, 1, BARANG_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  return sheet;
}

function getOrCreateUsersSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(USERS_SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(USERS_SHEET_NAME);
    sheet.getRange(1, 1, 1, USERS_HEADERS.length).setValues([USERS_HEADERS]);
    sheet.getRange(1, 1, 1, USERS_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, USERS_HEADERS.length).setValues([USERS_HEADERS]);
    sheet.getRange(1, 1, 1, USERS_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  return sheet;
}

function getUsersHeaderMap(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), USERS_HEADERS.length);
  const headerRow = sheet
    .getRange(1, 1, 1, lastCol)
    .getValues()[0]
    .map(function (h) {
      return String(h || '').trim().toLowerCase();
    });

  return {
    lastCol: lastCol,
    headerRow: headerRow,
    user_id: headerRow.indexOf('user_id'),
    username: headerRow.indexOf('username'),
    password: headerRow.indexOf('password'),
    nama_warung:
      headerRow.indexOf('nama_warung') >= 0
        ? headerRow.indexOf('nama_warung')
        : headerRow.indexOf('nama'),
    role: headerRow.indexOf('role'),
    spreadsheet_id: headerRow.indexOf('spreadsheet_id'),
    spreadsheet_url: headerRow.indexOf('spreadsheet_url'),
    owner_email: headerRow.indexOf('owner_email'),
    status: headerRow.indexOf('status'),
  };
}

function sha256Hex(text) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(text),
    Utilities.Charset.UTF_8
  );
  return digest
    .map(function (byte) {
      const v = (byte + 256) % 256;
      return ('0' + v.toString(16)).slice(-2);
    })
    .join('');
}

function isPasswordMatch(storedPassword, inputPassword) {
  const stored = String(storedPassword || '');
  const input = String(inputPassword || '');
  if (!stored || !input) return false;

  // Mendukung plain text maupun hash SHA-256 (64 karakter hex)
  if (/^[a-f0-9]{64}$/i.test(stored)) {
    return (
      stored.toLowerCase() === sha256Hex(input).toLowerCase() ||
      stored === input
    );
  }

  return stored === input;
}

function normalizeRole(rawRole) {
  const cleaned = String(rawRole || '').trim().toLowerCase();
  if (cleaned === 'superadmin') return 'superadmin';
  return 'owner';
}

function verifyAdminSecret(providedSecret) {
  const expected = getScriptProperty('ADMIN_SECRET');
  if (!expected) {
    throw new Error(
      'Script Property ADMIN_SECRET belum diatur di Google Apps Script (Project Settings -> Script Properties).'
    );
  }
  return String(providedSecret || '').trim() === expected;
}

function handleLogin(body) {
  const inputUsername = String(body.username || '').trim().toLowerCase();
  const inputPassword = String(body.password || '');

  if (!inputUsername || !inputPassword) {
    return createJsonResponse({
      success: false,
      status: 'error',
      message: 'Username atau password salah.',
    });
  }

  const sheet = getOrCreateUsersSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return createJsonResponse({
      success: false,
      status: 'error',
      message: 'Username atau password salah.',
    });
  }

  const map = getUsersHeaderMap(sheet);
  const colUsername = map.username >= 0 ? map.username : 1;
  const colPassword = map.password >= 0 ? map.password : 2;
  const colStatus = map.status >= 0 ? map.status : 8;

  const rows = sheet.getRange(2, 1, lastRow - 1, map.lastCol).getValues();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowUsername = String(row[colUsername] || '').trim().toLowerCase();
    if (!rowUsername || rowUsername !== inputUsername) {
      continue;
    }

    const rowStatus = String(row[colStatus] || '').trim().toLowerCase();
    if (rowStatus !== 'aktif') {
      return createJsonResponse({
        success: false,
        status: 'error',
        message: 'Username atau password salah.',
      });
    }

    const rowPassword = String(row[colPassword] || '');
    if (!isPasswordMatch(rowPassword, inputPassword)) {
      return createJsonResponse({
        success: false,
        status: 'error',
        message: 'Username atau password salah.',
      });
    }

    const usernameVal = String(row[colUsername] || '').trim();
    const userIdVal =
      map.user_id >= 0 && String(row[map.user_id] || '').trim()
        ? String(row[map.user_id]).trim()
        : 'USR-' + (i + 1);
    const namaWarungVal =
      map.nama_warung >= 0 && String(row[map.nama_warung] || '').trim()
        ? String(row[map.nama_warung]).trim()
        : usernameVal;
    const roleVal = normalizeRole(map.role >= 0 ? row[map.role] : 'owner');
    const spreadsheetIdVal =
      map.spreadsheet_id >= 0 ? String(row[map.spreadsheet_id] || '').trim() : '';
    const spreadsheetUrlVal =
      map.spreadsheet_url >= 0
        ? String(row[map.spreadsheet_url] || '').trim()
        : spreadsheetIdVal
          ? 'https://docs.google.com/spreadsheets/d/' + spreadsheetIdVal
          : '';

    return createJsonResponse({
      success: true,
      status: 'success',
      message: 'Login berhasil',
      data: {
        user_id: userIdVal,
        username: usernameVal,
        nama_warung: namaWarungVal,
        role: roleVal,
        spreadsheet_id: spreadsheetIdVal,
        spreadsheet_url: spreadsheetUrlVal,
      },
    });
  }

  return createJsonResponse({
    success: false,
    status: 'error',
    message: 'Username atau password salah.',
  });
}

function handleListWarung(body) {
  if (!verifyAdminSecret(body.admin_secret)) {
    return createJsonResponse({
      success: false,
      status: 'error',
      message: 'Akses ditolak: admin_secret tidak valid.',
    });
  }

  const sheet = getOrCreateUsersSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return createJsonResponse({
      success: true,
      status: 'success',
      data: [],
    });
  }

  const map = getUsersHeaderMap(sheet);
  const rows = sheet.getRange(2, 1, lastRow - 1, map.lastCol).getValues();
  const list = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const colUsername = map.username >= 0 ? map.username : 1;
    const usernameVal = String(row[colUsername] || '').trim();
    if (!usernameVal) continue;

    const spreadsheetIdVal =
      map.spreadsheet_id >= 0 ? String(row[map.spreadsheet_id] || '').trim() : '';
    const spreadsheetUrlVal =
      map.spreadsheet_url >= 0
        ? String(row[map.spreadsheet_url] || '').trim()
        : spreadsheetIdVal
          ? 'https://docs.google.com/spreadsheets/d/' + spreadsheetIdVal
          : '';

    list.push({
      user_id:
        map.user_id >= 0 && String(row[map.user_id] || '').trim()
          ? String(row[map.user_id]).trim()
          : 'USR-' + (i + 1),
      username: usernameVal,
      nama_warung:
        map.nama_warung >= 0 && String(row[map.nama_warung] || '').trim()
          ? String(row[map.nama_warung]).trim()
          : usernameVal,
      role: normalizeRole(map.role >= 0 ? row[map.role] : 'owner'),
      spreadsheet_id: spreadsheetIdVal,
      spreadsheet_url: spreadsheetUrlVal,
      owner_email:
        map.owner_email >= 0 ? String(row[map.owner_email] || '').trim() : '',
      status:
        map.status >= 0 && String(row[map.status] || '').trim()
          ? String(row[map.status]).trim().toLowerCase()
          : 'aktif',
    });
  }

  return createJsonResponse({
    success: true,
    status: 'success',
    data: list,
  });
}

function handleCreateWarung(body) {
  if (!verifyAdminSecret(body.admin_secret)) {
    return createJsonResponse({
      success: false,
      status: 'error',
      message: 'Akses ditolak: admin_secret tidak valid.',
    });
  }

  const namaWarung = String(body.nama_warung || '').trim();
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  const ownerEmail = String(body.owner_email || '').trim();

  if (!namaWarung || namaWarung.length < 2) {
    return createJsonResponse({
      success: false,
      status: 'error',
      message: 'Nama warung wajib diisi minimal 2 karakter.',
    });
  }

  if (!username || username.length < 3) {
    return createJsonResponse({
      success: false,
      status: 'error',
      message: 'Username wajib diisi minimal 3 karakter.',
    });
  }

  if (!password || password.length < 6) {
    return createJsonResponse({
      success: false,
      status: 'error',
      message: 'Password wajib diisi minimal 6 karakter.',
    });
  }

  const templateId = getScriptProperty('TEMPLATE_SPREADSHEET_ID');
  const targetFolderId = getScriptProperty('TARGET_FOLDER_ID');

  if (!templateId) {
    return createJsonResponse({
      success: false,
      status: 'error',
      message:
        'Script Property TEMPLATE_SPREADSHEET_ID belum diatur di Google Apps Script.',
    });
  }

  if (!targetFolderId) {
    return createJsonResponse({
      success: false,
      status: 'error',
      message:
        'Script Property TARGET_FOLDER_ID belum diatur di Google Apps Script.',
    });
  }

  const sheet = getOrCreateUsersSheet();
  const map = getUsersHeaderMap(sheet);
  const lastRow = sheet.getLastRow();

  // Pastikan username belum terdaftar (case-insensitive)
  if (lastRow > 1) {
    const colUsername = map.username >= 0 ? map.username : 1;
    const existingUsernames = sheet
      .getRange(2, colUsername + 1, lastRow - 1, 1)
      .getValues();
    const normalizedNew = username.toLowerCase();
    for (let i = 0; i < existingUsernames.length; i++) {
      if (
        String(existingUsernames[i][0] || '')
          .trim()
          .toLowerCase() === normalizedNew
      ) {
        return createJsonResponse({
          success: false,
          status: 'error',
          message: 'Username "' + username + '" sudah terdaftar.',
        });
      }
    }
  }

  // Duplikasi Template_Stok_Warung ke folder Database_Warung
  const templateFile = DriveApp.getFileById(templateId);
  const targetFolder = DriveApp.getFolderById(targetFolderId);
  const newFile = templateFile.makeCopy('Stok - ' + namaWarung, targetFolder);
  const newSpreadsheetId = newFile.getId();
  const newSpreadsheetUrl = newFile.getUrl();

  let shareWarning = '';
  if (ownerEmail) {
    try {
      newFile.addViewer(ownerEmail);
    } catch (shareErr) {
      shareWarning =
        'Spreadsheet berhasil dibuat, tetapi gagal auto-share ke email ' +
        ownerEmail +
        ': ' +
        (shareErr.message || 'kesalahan berbagi Drive');
    }
  }

  const userId = 'USR-' + Date.now();
  const newRecord = {
    user_id: userId,
    username: username,
    password: password,
    nama_warung: namaWarung,
    role: 'owner',
    spreadsheet_id: newSpreadsheetId,
    spreadsheet_url: newSpreadsheetUrl,
    owner_email: ownerEmail,
    status: 'aktif',
  };

  // Susun baris sesuai urutan header yang ada di tab Users
  const rowToAppend = new Array(map.lastCol).fill('');
  const setCol = function (idx, fallbackIdx, val) {
    const targetIdx = idx >= 0 ? idx : fallbackIdx;
    if (targetIdx >= 0 && targetIdx < rowToAppend.length) {
      rowToAppend[targetIdx] = val;
    }
  };

  setCol(map.user_id, 0, newRecord.user_id);
  setCol(map.username, 1, newRecord.username);
  setCol(map.password, 2, newRecord.password);
  setCol(map.nama_warung, 3, newRecord.nama_warung);
  setCol(map.role, 4, newRecord.role);
  setCol(map.spreadsheet_id, 5, newRecord.spreadsheet_id);
  setCol(map.spreadsheet_url, 6, newRecord.spreadsheet_url);
  setCol(map.owner_email, 7, newRecord.owner_email);
  setCol(map.status, 8, newRecord.status);

  sheet.appendRow(rowToAppend);

  return createJsonResponse({
    success: true,
    status: 'success',
    message: shareWarning || 'Warung dan spreadsheet berhasil dibuat.',
    data: {
      user_id: newRecord.user_id,
      username: newRecord.username,
      nama_warung: newRecord.nama_warung,
      role: newRecord.role,
      spreadsheet_id: newRecord.spreadsheet_id,
      spreadsheet_url: newRecord.spreadsheet_url,
      owner_email: newRecord.owner_email,
      status: newRecord.status,
      share_warning: shareWarning || undefined,
    },
  });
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
    const spreadsheetId =
      e && e.parameter ? String(e.parameter.spreadsheet_id || '').trim() : '';
    const sheet = getWarungSheet(spreadsheetId);
    const lastRow = sheet.getLastRow();

    if (lastRow <= 1) {
      if (e && e.parameter && e.parameter.id) {
        return createJsonResponse({
          success: false,
          status: 'error',
          message: 'Barang tidak ditemukan',
          data: null,
        });
      }
      return createJsonResponse({
        success: true,
        status: 'success',
        data: [],
      });
    }

    const rows = sheet
      .getRange(2, 1, lastRow - 1, BARANG_HEADERS.length)
      .getValues();
    const items = rows
      .filter(function (row) {
        return String(row[0] || '').trim() !== '';
      })
      .map(rowToObject);

    if (e && e.parameter && e.parameter.id) {
      const targetId = String(e.parameter.id).trim();
      const found = items.find(function (item) {
        return item.id === targetId;
      });
      if (!found) {
        return createJsonResponse({
          success: false,
          status: 'error',
          message: 'Barang tidak ditemukan',
          data: null,
        });
      }
      return createJsonResponse({
        success: true,
        status: 'success',
        data: found,
      });
    }

    return createJsonResponse({
      success: true,
      status: 'success',
      data: items,
    });
  } catch (err) {
    return createJsonResponse({
      success: false,
      status: 'error',
      message: err.message || 'Gagal membaca data dari Spreadsheet',
    });
  }
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return createJsonResponse({
      success: false,
      status: 'error',
      message: 'Format payload JSON tidak valid',
    });
  }

  const action = String(body.action || '').toLowerCase();

  // Handler read-only: login & list_warung
  if (action === 'login') {
    try {
      return handleLogin(body);
    } catch (err) {
      return createJsonResponse({
        success: false,
        status: 'error',
        message: err.message || 'Gagal memproses login',
      });
    }
  }

  if (action === 'list_warung') {
    try {
      return handleListWarung(body);
    } catch (err) {
      return createJsonResponse({
        success: false,
        status: 'error',
        message: err.message || 'Gagal memuat daftar warung',
      });
    }
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    // Handler pembuatan warung & spreadsheet baru (auto-generate)
    if (action === 'create_warung') {
      return handleCreateWarung(body);
    }

    // Handler CRUD Barang (multi-warung berdasarkan spreadsheet_id)
    const sheet = getWarungSheet(body.spreadsheet_id);

    if (action === 'create') {
      const namaBarang = String(body.nama_barang || '').trim();
      if (!namaBarang) {
        return createJsonResponse({
          success: false,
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
        success: true,
        status: 'success',
        message: 'Barang berhasil ditambahkan',
        data: newItem,
      });
    }

    if (action === 'update') {
      const targetId = String(body.id || '').trim();
      if (!targetId) {
        return createJsonResponse({
          success: false,
          status: 'error',
          message: 'ID barang wajib disertakan',
        });
      }

      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) {
        return createJsonResponse({
          success: false,
          status: 'error',
          message: 'Data barang kosong',
        });
      }

      const rows = sheet
        .getRange(2, 1, lastRow - 1, BARANG_HEADERS.length)
        .getValues();
      const rowIndex = rows.findIndex(function (r) {
        return String(r[0]).trim() === targetId;
      });

      if (rowIndex === -1) {
        return createJsonResponse({
          success: false,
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
        .getRange(rowIndex + 2, 1, 1, BARANG_HEADERS.length)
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
        success: true,
        status: 'success',
        message: 'Barang berhasil diperbarui',
        data: updatedItem,
      });
    }

    if (action === 'delete') {
      const targetId = String(body.id || '').trim();
      if (!targetId) {
        return createJsonResponse({
          success: false,
          status: 'error',
          message: 'ID barang wajib disertakan',
        });
      }

      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) {
        return createJsonResponse({
          success: false,
          status: 'error',
          message: 'Data barang kosong',
        });
      }

      const idValues = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      const rowIndex = idValues.findIndex(function (r) {
        return String(r[0]).trim() === targetId;
      });

      if (rowIndex === -1) {
        return createJsonResponse({
          success: false,
          status: 'error',
          message: 'Barang tidak ditemukan',
        });
      }

      sheet.deleteRow(rowIndex + 2);

      return createJsonResponse({
        success: true,
        status: 'success',
        message: 'Barang berhasil dihapus',
        data: { id: targetId },
      });
    }

    return createJsonResponse({
      success: false,
      status: 'error',
      message:
        'Action tidak dikenali. Gunakan: login, create_warung, list_warung, create, update, atau delete.',
    });
  } catch (err) {
    return createJsonResponse({
      success: false,
      status: 'error',
      message: err.message || 'Terjadi kesalahan saat memproses permintaan',
    });
  } finally {
    lock.releaseLock();
  }
}
