CREATE TABLE schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  time TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('on', 'off')),
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Turn off RLS or add a policy so anon users can read/write schedules
ALTER TABLE schedules DISABLE ROW LEVEL SECURITY;
