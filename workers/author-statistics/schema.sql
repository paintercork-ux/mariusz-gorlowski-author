CREATE TABLE IF NOT EXISTS daily_counts (
 day TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('page','desk')),path TEXT NOT NULL,action TEXT NOT NULL DEFAULT '',
 source TEXT NOT NULL,lang TEXT NOT NULL CHECK(lang IN ('pl','en')),country TEXT NOT NULL,n INTEGER NOT NULL DEFAULT 0 CHECK(n>=0),
 PRIMARY KEY(day,kind,path,action,source,lang,country)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS counts_kind_day ON daily_counts(kind,day);
CREATE TABLE IF NOT EXISTS auth_throttle(id INTEGER PRIMARY KEY CHECK(id=1),bucket INTEGER NOT NULL,attempts INTEGER NOT NULL);
