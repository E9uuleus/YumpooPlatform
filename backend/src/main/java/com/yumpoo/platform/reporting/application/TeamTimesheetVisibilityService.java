package com.yumpoo.platform.reporting.application;

import com.yumpoo.platform.foundation.application.concurrency.StrongEtag;
import com.yumpoo.platform.foundation.application.error.ApplicationException;
import com.yumpoo.platform.foundation.application.error.FieldViolation;
import com.yumpoo.platform.foundation.application.error.StandardErrorCode;
import com.yumpoo.platform.identityaccess.api.CurrentActor;
import com.yumpoo.platform.identityaccess.api.MinimalUserSnapshotQuery;
import com.yumpoo.platform.identityaccess.api.PlatformRoleCode;
import java.time.Clock;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TeamTimesheetVisibilityService {
    private static final TeamTimesheetVisibilityRepository.Setting DEFAULT =
            new TeamTimesheetVisibilityRepository.Setting(List.of(), 0);

    private final TeamTimesheetVisibilityRepository repository;
    private final MinimalUserSnapshotQuery users;
    private final Clock clock;

    public TeamTimesheetVisibilityService(
            TeamTimesheetVisibilityRepository repository, MinimalUserSnapshotQuery users, Clock clock) {
        this.repository = repository;
        this.users = users;
        this.clock = clock;
    }

    public record View(List<UUID> hiddenUserIds, String etag) {}

    @Transactional(readOnly = true)
    public View get(CurrentActor actor) {
        requireAdministrator(actor);
        var current = repository.find(actor.companyId()).orElse(DEFAULT);
        return new View(current.hiddenUserIds(), StrongEtag.format(current.rowVersion()));
    }

    @Transactional
    public View update(CurrentActor actor, List<UUID> hiddenUserIds, long expectedVersion) {
        requireAdministrator(actor);
        var current = repository.find(actor.companyId()).orElse(DEFAULT);
        if (current.rowVersion() != expectedVersion) throw new ApplicationException(StandardErrorCode.VERSION_CONFLICT);

        if (hiddenUserIds == null
                || hiddenUserIds.stream().anyMatch(Objects::isNull)
                || new HashSet<>(hiddenUserIds).size() != hiddenUserIds.size()) {
            throw ApplicationException.validation(new FieldViolation("hiddenUserIds", "INVALID", "隐藏名单需为无重复的成员列表"));
        }
        var additions = new HashSet<>(hiddenUserIds);
        additions.removeAll(current.hiddenUserIds());
        if (!additions.isEmpty()
                && !users.findByUserIds(actor.companyId(), additions).keySet().containsAll(additions)) {
            throw ApplicationException.validation(new FieldViolation("hiddenUserIds", "INVALID", "隐藏名单包含不属于本公司的成员"));
        }

        var ordered = hiddenUserIds.stream().sorted().toList();
        if (!repository.replace(actor.companyId(), ordered, expectedVersion, actor.userId(), clock.instant())) {
            throw new ApplicationException(StandardErrorCode.VERSION_CONFLICT);
        }
        return new View(ordered, StrongEtag.format(expectedVersion + 1));
    }

    private static void requireAdministrator(CurrentActor actor) {
        if (!actor.hasRole(PlatformRoleCode.COMPANY_ADMIN)) {
            throw new ApplicationException(StandardErrorCode.ACCESS_DENIED);
        }
    }
}
