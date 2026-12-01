CREATE TABLE yumpoo.company_team_timesheet_view_setting (
    company_id uuid PRIMARY KEY REFERENCES yumpoo.company (id),
    hidden_user_ids uuid[] NOT NULL,
    row_version bigint NOT NULL CHECK (row_version >= 1),
    updated_by_user_id uuid NOT NULL,
    updated_at timestamptz NOT NULL
);
