package com.yumpoo.platform.reporting.api;

import com.yumpoo.platform.foundation.api.http.IfMatchParser;
import com.yumpoo.platform.foundation.api.web.ApiV1Controller;
import com.yumpoo.platform.identityaccess.api.CurrentActorProvider;
import com.yumpoo.platform.reporting.application.TeamDashboardModels.*;
import com.yumpoo.platform.reporting.application.TeamDashboardService;
import com.yumpoo.platform.reporting.application.TeamTimesheetVisibilityService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;

@ApiV1Controller
public class TeamDashboardController {
    private final TeamDashboardService service;
    private final CurrentActorProvider actors;
    private final TeamTimesheetVisibilityService visibility;
    private final IfMatchParser ifMatchParser;

    public TeamDashboardController(
            TeamDashboardService service,
            CurrentActorProvider actors,
            TeamTimesheetVisibilityService visibility,
            IfMatchParser ifMatchParser) {
        this.service = service;
        this.actors = actors;
        this.visibility = visibility;
        this.ifMatchParser = ifMatchParser;
    }

    @GetMapping("/company/team-dashboard/options")
    ResponseEntity<Options> options() {
        return response(service.options(actors.requiredActive()));
    }

    @PostMapping("/company/team-dashboard/timesheet/query")
    ResponseEntity<Timesheet> timesheet(@RequestBody TimesheetQuery body) {
        var report = service.timesheet(actors.requiredActive(), body);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("X-Timesheet-Visibility-ETag", report.visibilityEtag())
                .header("X-Timesheet-Hidden-Member-Count", Integer.toString(report.hiddenMemberCount()))
                .body(report.sheet());
    }

    @GetMapping("/company/team-dashboard/timesheet/view-settings")
    ResponseEntity<TeamTimesheetVisibilityService.View> timesheetViewSettings() {
        return settingsResponse(visibility.get(actors.requiredActive()));
    }

    @PutMapping("/company/team-dashboard/timesheet/view-settings")
    ResponseEntity<TeamTimesheetVisibilityService.View> updateTimesheetViewSettings(
            @RequestBody UpdateTimesheetViewSettings body,
            @RequestHeader(name = IfMatchParser.HEADER_NAME, required = false) String ifMatch) {
        return settingsResponse(visibility.update(
                actors.requiredActive(), body.hiddenUserIds(), ifMatchParser.parseForVisibleResource(true, ifMatch)));
    }

    @PostMapping("/company/team-dashboard/workload/query")
    ResponseEntity<Workload> workload(@RequestBody WorkloadQuery body) {
        return response(service.workload(actors.requiredActive(), body));
    }

    @PostMapping("/company/team-dashboard/workload/tasks/query")
    ResponseEntity<TaskPage> tasks(@RequestBody TasksQuery body) {
        return response(service.tasks(actors.requiredActive(), body));
    }

    private static <T> ResponseEntity<T> response(T value) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(value);
    }

    private static ResponseEntity<TeamTimesheetVisibilityService.View> settingsResponse(
            TeamTimesheetVisibilityService.View view) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .eTag(view.etag())
                .body(view);
    }

    record UpdateTimesheetViewSettings(List<UUID> hiddenUserIds) {}
}
