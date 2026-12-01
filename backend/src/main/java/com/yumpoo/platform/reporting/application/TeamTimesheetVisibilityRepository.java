package com.yumpoo.platform.reporting.application;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TeamTimesheetVisibilityRepository {
    record Setting(List<UUID> hiddenUserIds, long rowVersion) {}

    Optional<Setting> find(UUID companyId);

    boolean replace(UUID companyId, List<UUID> hiddenUserIds, long expectedVersion, UUID actorUserId, Instant now);
}
