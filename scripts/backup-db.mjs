import Database from 'better-sqlite3';

const db = new Database('data/qrder.db');
console.log('Tables:', db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(r => r.name));
console.log('Order count:', db.prepare('SELECT COUNT(*) as count FROM orders').get().count);
console.log('Staff users:', db.prepare('SELECT id, username, display_name, role, is_active FROM staff_users').all());

await db.backup('data/qrder.db.bak-milestone4.5');
console.log('✅ SQLite online backup completed safely: data/qrder.db.bak-milestone4.5');
db.close();
