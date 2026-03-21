-- 将所有用户的昵称重命名为递增编号格式（用户001, 用户002, ...）
-- 按创建时间排序分配编号
-- 使用方法: sqlite3 backend/data/quiz.db < backend/scripts/migrate_nicknames.sql

UPDATE users
SET nickname = '用户' || SUBSTR('000' || row_num, -3)
FROM (
    SELECT id, ROW_NUMBER() OVER (ORDER BY created_at ASC) AS row_num
    FROM users
) AS ranked
WHERE users.id = ranked.id;
