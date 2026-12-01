package com.yumpoo.platform.reporting.infrastructure;

import com.yumpoo.platform.reporting.application.TeamTimesheetVisibilityRepository;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class JdbcTeamTimesheetVisibilityRepository implements TeamTimesheetVisibilityRepository {
    private final JdbcClient jdbc;

    public JdbcTeamTimesheetVisibilityRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Optional<Setting> find(UUID companyId) {
        return jdbc.sql("""
                SELECT hidden_user_ids, row_version
                FROM yumpoo.company_team_timesheet_view_setting WHERE company_id = :company
                """)
                .param("company", companyId)
                .query((row, index) -> {
                    var ids = row.getArray("hidden_user_ids");
                    try {
                        return new Setting(List.of((UUID[]) ids.getArray()), row.getLong("row_version"));
                    } finally {
                        ids.free();
                    }
                })
                .optional();
    }

    @Override
    public boolean replace(
            UUID companyId, List<UUID> hiddenUserIds, long expectedVersion, UUID actorUserId, Instant now) {
        String ids = hiddenUserIds.stream().map(UUID::toString).collect(Collectors.joining(",", "{", "}"));
        String sql = expectedVersion == 0 ? """
                INSERT INTO yumpoo.company_team_timesheet_view_setting
                    (company_id, hidden_user_ids, row_version, updated_by_user_id, updated_at)
                VALUES (:company, CAST(:ids AS uuid[]), 1, :actor, :now) ON CONFLICT (company_id) DO NOTHING
                """ : """
                UPDATE yumpoo.company_team_timesheet_view_setting
                SET hidden_user_ids = CAST(:ids AS uuid[]), row_version = row_version + 1,
                    updated_by_user_id = :actor, updated_at = :now
                WHERE company_id = :company AND row_version = :expected
                """;
        var statement = jdbc.sql(sql)
                .param("company", companyId)
                .param("ids", ids)
                .param("actor", actorUserId)
                .param("now", OffsetDateTime.ofInstant(now, ZoneOffset.UTC));
        if (expectedVersion > 0) statement.param("expected", expectedVersion);
        return statement.update() == 1;
    }
}
