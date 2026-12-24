package com.ecosaathi.service;

import com.ecosaathi.ai.AiEngine;
import com.ecosaathi.ai.AiImage;
import com.ecosaathi.ai.AiInput;
import com.ecosaathi.ai.ResolutionVerdict;
import com.ecosaathi.domain.ActivityLog;
import com.ecosaathi.domain.Complaint;
import com.ecosaathi.domain.Department;
import com.ecosaathi.logic.AnalysisResult;
import com.ecosaathi.logic.CategoryRule;
import com.ecosaathi.logic.CategoryRules;
import com.ecosaathi.logic.ExifGps;
import com.ecosaathi.logic.Geo;
import com.ecosaathi.logic.StageRules;
import com.ecosaathi.repository.ActivityLogRepository;
import com.ecosaathi.repository.ComplaintRepository;
import com.ecosaathi.repository.DepartmentRepository;
import com.ecosaathi.repository.NotificationRepository;
import com.ecosaathi.security.AuthUser;
import com.ecosaathi.web.ApiException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.security.SecureRandom;
import java.time.Year;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

/**
 * Complaint use-cases. AI calls (slow network requests) are always made outside database transactions; the
 * database work for each use-case then runs in one short transaction.
 */
@Service
public class ComplaintService {

    public static final int MAX_IMAGES = 3;
    static final double RESOLUTION_RADIUS_METERS = 250;

    private final ComplaintRepository complaints;
    private final ActivityLogRepository logs;
    private final NotificationRepository notificationRepo;
    private final DepartmentRepository departments;
    private final NotificationService notifications;
    private final ClusterService clusters;
    private final FileStorageService files;
    private final AiEngine ai;
    private final ObjectMapper mapper;
    private final TransactionTemplate tx;
    private final SecureRandom random = new SecureRandom();

    public ComplaintService(ComplaintRepository complaints, ActivityLogRepository logs,
                            NotificationRepository notificationRepo, DepartmentRepository departments,
                            NotificationService notifications, ClusterService clusters, FileStorageService files,
                            AiEngine ai, ObjectMapper mapper, PlatformTransactionManager tm) {
        this.complaints = complaints;
        this.logs = logs;
        this.notificationRepo = notificationRepo;
        this.departments = departments;
        this.notifications = notifications;
        this.clusters = clusters;
        this.files = files;
        this.ai = ai;
        this.mapper = mapper;
        this.tx = new TransactionTemplate(tm);
    }

    // ------------------------------------------------------------------ helpers

    private static String s(Object o) {
        return o == null ? "" : String.valueOf(o).trim();
    }

    private static Double parseDouble(String v) {
        try {
            double d = Double.parseDouble(v.trim());
            return Double.isFinite(d) ? d : null;
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static List<MultipartFile> nonEmpty(List<MultipartFile> in) {
        List<MultipartFile> out = new ArrayList<>();
        if (in != null) {
            for (MultipartFile f : in) {
                if (f != null && !f.isEmpty()) {
                    out.add(f);
                }
            }
        }
        return out;
    }

    private static MultipartFile firstOrNull(MultipartFile f) {
        return f != null && !f.isEmpty() ? f : null;
    }

    private List<AiImage> readImages(List<MultipartFile> images) {
        if (images.size() > MAX_IMAGES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You can upload at most " + MAX_IMAGES + " photos per complaint.");
        }
        List<AiImage> out = new ArrayList<>();
        for (MultipartFile f : images) {
            if (!files.isImage(f)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Only JPG, PNG, WebP or GIF photos are accepted.");
            }
            out.add(new AiImage(bytes(f), f.getContentType(), f.getOriginalFilename()));
        }
        return out;
    }

    private static byte[] bytes(MultipartFile f) {
        try {
            return f.getBytes();
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Uploaded file could not be read.");
        }
    }

    private static String names(List<MultipartFile> fs) {
        List<String> n = new ArrayList<>();
        for (MultipartFile f : fs) {
            n.add(f.getOriginalFilename() == null ? "" : f.getOriginalFilename());
        }
        return String.join(" ", n);
    }

    private AiInput buildInput(List<AiImage> images, List<MultipartFile> imageFiles, MultipartFile voice,
                               Map<String, String> form) {
        return new AiInput(images, voice == null ? null : bytes(voice),
                voice == null ? "" : s(voice.getContentType()),
                voice == null ? "" : s(voice.getOriginalFilename()),
                names(imageFiles), form.getOrDefault("description", ""), form.getOrDefault("audioTranscript", ""),
                form.getOrDefault("landmark", ""), form.getOrDefault("area", ""));
    }

    private Complaint find(String idOrTracking) {
        String raw = s(idOrTracking);
        if (raw.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Complaint not found.");
        }
        java.util.Optional<Complaint> c = raw.matches("^\\d{1,18}$")
                ? complaints.findById(Long.parseLong(raw)) : complaints.findByTrackingId(raw);
        return c.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Complaint not found."));
    }

    private Map<String, List<String>> siblings() {
        Map<String, List<String>> m = new HashMap<>();
        for (Complaint c : complaints.findByClusterIdIsNotNullOrderByIdAsc()) {
            m.computeIfAbsent(c.getClusterId(), k -> new ArrayList<>()).add(c.getTrackingId());
        }
        return m;
    }

    private Map<String, Department> deptByCategory() {
        Map<String, Department> m = new HashMap<>();
        for (Department d : departments.findAll()) {
            if (d.getCategoryKey() != null && !d.getCategoryKey().isBlank()) {
                m.putIfAbsent(d.getCategoryKey().trim().toLowerCase(Locale.ROOT), d);
            }
        }
        return m;
    }

    private Map<String, Object> view(Complaint c, AuthUser viewer) {
        return ComplaintMapper.toMap(c, siblings(), deptByCategory(), ComplaintMapper.canSeePhone(viewer, c));
    }

    private String newTrackingId() {
        for (int i = 0; i < 20; i++) {
            byte[] b = new byte[3];
            random.nextBytes(b);
            String id = String.format("ECO-%d-%02X%02X%02X", Year.now().getValue(), b[0] & 0xff, b[1] & 0xff, b[2] & 0xff);
            if (!complaints.existsByTrackingId(id)) {
                return id;
            }
        }
        throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Could not create a ticket number. Please try again.");
    }

    private static String makeTitle(String description, String category, String area, String landmark) {
        if (description.length() > 50) {
            return description.substring(0, 47) + "...";
        }
        if (!description.isEmpty()) {
            return description;
        }
        String where = !area.isEmpty() ? area : (!landmark.isEmpty() ? landmark : "city");
        return "Reported " + category + " issue near " + where;
    }

    private void log(Complaint c, String action, String actor, String notes) {
        ActivityLog l = new ActivityLog();
        l.setComplaintId(c.getId());
        l.setTrackingId(c.getTrackingId());
        l.setAction(action);
        l.setActor(actor);
        l.setNotes(notes);
        logs.save(l);
    }

    private static boolean isClosed(String status) {
        return "resolved".equals(status) || "rejected".equals(status);
    }

    // ------------------------------------------------------------------ AI only

    public Map<String, Object> analyze(List<MultipartFile> imagesIn, MultipartFile voiceIn, Map<String, String> form) {
        List<MultipartFile> images = nonEmpty(imagesIn);
        MultipartFile voice = firstOrNull(voiceIn);
        List<AiImage> read = readImages(images);
        AnalysisResult r = ai.analyze(buildInput(read, images, voice, form));
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("success", true);
        m.put("analysis", r.toMap());
        return m;
    }

    // ------------------------------------------------------------------ report

    public Map<String, Object> report(List<MultipartFile> imagesIn, MultipartFile voiceIn, Map<String, String> form,
                                      AuthUser user) {
        List<MultipartFile> images = nonEmpty(imagesIn);
        MultipartFile voice = firstOrNull(voiceIn);
        List<AiImage> read = readImages(images);
        if (voice != null && !files.isAudio(voice)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only audio files are accepted for voice notes.");
        }

        AnalysisResult result = ai.analyze(buildInput(read, images, voice, form));
        if (!result.isValidCivicIssue() || result.routing() == null) {
            Map<String, Object> extra = new LinkedHashMap<>();
            extra.put("rejected", true);
            extra.put("code", "OUT_OF_SCOPE_ISSUE");
            extra.put("analysis", result.toMap());
            String msg = result.rejectionReason() != null && !result.rejectionReason().isBlank()
                    ? result.rejectionReason()
                    : "This does not fall under any municipal department. Please check the image you uploaded.";
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, msg, extra);
        }

        String typed = s(form.get("description"));
        String description = !typed.isEmpty() ? typed : s(result.transcript());
        String area = s(form.get("area"));
        String landmark = s(form.get("landmark"));
        String category = result.category();
        String priority = CategoryRules.normalizePriority(form.get("userUrgency"), result.priority());
        Double lat = parseDouble(s(form.get("lat")));
        Double lng = parseDouble(s(form.get("lng")));
        String location = s(form.get("location"));
        AnalysisResult.Routing routing = result.routing();

        // Files are saved only after the AI accepted the report.
        List<FileStorageService.Stored> saved = new ArrayList<>();
        try {
            List<String> imageUrls = new ArrayList<>();
            for (MultipartFile f : images) {
                FileStorageService.Stored st = files.storeImage(f, "issue");
                saved.add(st);
                imageUrls.add(st.url());
            }
            String audioUrl = null;
            if (voice != null) {
                FileStorageService.Stored st = files.storeAudio(voice, "voice");
                saved.add(st);
                audioUrl = st.url();
            }
            final String audio = audioUrl;
            final String tracking = newTrackingId();

            Complaint saved1 = tx.execute(status -> {
                Complaint c = new Complaint();
                c.setTrackingId(tracking);
                c.setTitle(makeTitle(description, category, area, landmark));
                c.setDescription(description);
                c.setCategory(category);
                c.setPriority(priority);
                c.setStatus("pending");
                c.setLandmark(landmark);
                c.setArea(area);
                c.setImageUrl(imageUrls.isEmpty() ? "" : imageUrls.get(0));
                c.setImageUrls(imageUrls);
                c.setAudioUrl(audio);
                c.setLat(lat != null ? lat : Geo.DEFAULT_LAT);
                c.setLng(lng != null ? lng : Geo.DEFAULT_LNG);
                c.setLocationAddress(!location.isEmpty() ? location
                        : (area + ", " + landmark).replaceAll("^,\\s*|,\\s*$", ""));
                c.setAiConfidence(result.confidence());
                c.setAiTags(result.tags() == null ? new ArrayList<>() : new ArrayList<>(result.tags()));
                c.setAiAnalysis(result.aiAnalysis());
                c.setDepartmentId((long) routing.departmentId());
                c.setDepartmentName(routing.departmentName());
                c.setReporterName(user.name() == null || user.name().isBlank() ? "Citizen" : user.name());
                c.setReporterPhone(user.phone());
                c = complaints.saveAndFlush(c);

                log(c, "Issue Reported & Auto-Routed", "Eco-Saathi AI Engine", routing.routingRule());
                clusters.sync(c.getId());
                Complaint fresh = complaints.findById(c.getId()).orElse(c);

                notifications.create(user.phone(), "citizen", fresh.getId(), "Issue Reported Successfully",
                        "Your report " + tracking + " has been submitted and auto-routed to " + routing.departmentName()
                                + ". Estimated SLA: " + routing.slaHours() + "h.", "info");
                notifications.create(String.valueOf(routing.departmentId()), "dept_admin", fresh.getId(),
                        "New Civic Issue Assigned",
                        "New " + fresh.getPriority() + " priority " + category + " issue (" + tracking
                                + ") assigned to your department at " + (!area.isEmpty() ? area : landmark) + ".",
                        "urgent");
                return fresh;
            });

            Map<String, Object> issue = view(saved1, user);
            issue.put("ai_confidence", result.confidence());
            issue.put("ai_mode", result.mode());
            issue.put("ai_provider", result.provider());
            issue.put("transcript", result.transcript() == null ? "" : result.transcript());
            issue.put("visualFindings", result.visualFindings() == null ? "" : result.visualFindings());
            issue.put("sla_hours", routing.slaHours());

            Map<String, Object> out = new LinkedHashMap<>();
            out.put("success", true);
            out.put("message", "Issue reported and auto-routed successfully!");
            out.put("issue", issue);
            return out;
        } catch (RuntimeException e) {
            files.deleteQuietly(saved.toArray(new FileStorageService.Stored[0]));
            throw e;
        }
    }

    // ------------------------------------------------------------------ read

    private Set<String> departmentCategories(long departmentId) {
        Set<String> cats = new HashSet<>();
        departments.findById(departmentId).ifPresent(d -> {
            if (d.getCategoryKey() != null && !d.getCategoryKey().isBlank()) {
                cats.add(d.getCategoryKey().trim().toLowerCase(Locale.ROOT));
            }
        });
        for (CategoryRule r : CategoryRules.ALL) {
            if (r.departmentId() == departmentId) {
                cats.add(r.category());
            }
        }
        return cats;
    }

    private static int prioRank(String p) {
        return "High".equals(p) ? 3 : "Medium".equals(p) ? 2 : 1;
    }

    public Map<String, Object> list(Map<String, String> q, AuthUser viewer) {
        String phone = s(q.get("phone"));
        if (!phone.isEmpty() && (viewer == null || !(viewer.isAdmin() || phone.equals(viewer.phone())))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only view your own complaints.");
        }
        String status = s(q.get("status")).toLowerCase(Locale.ROOT);
        String priority = s(q.get("priority"));
        String category = s(q.get("category")).toLowerCase(Locale.ROOT);
        String search = s(q.get("search")).toLowerCase(Locale.ROOT);
        String dept = s(q.get("department_id"));

        Set<String> deptCats = null;
        if (!dept.isEmpty()) {
            long id;
            try {
                id = Long.parseLong(dept);
            } catch (NumberFormatException e) {
                return emptyList();
            }
            deptCats = departmentCategories(id);
            if (deptCats.isEmpty()) {
                return emptyList();
            }
        }

        List<Complaint> rows = complaints.search(
                status.isEmpty() || "all".equals(status) ? null : status,
                priority.isEmpty() || "all".equalsIgnoreCase(priority) ? null : priority,
                category.isEmpty() || "all".equals(category) ? null : category,
                phone.isEmpty() ? null : phone);

        final Set<String> cats = deptCats;
        Map<String, List<String>> sib = siblings();
        Map<String, Department> byCat = deptByCategory();
        List<Complaint> filtered = rows.stream()
                .filter(c -> cats == null || cats.contains(s(c.getCategory()).toLowerCase(Locale.ROOT)))
                .filter(c -> search.isEmpty() || contains(c.getTitle(), search) || contains(c.getDescription(), search)
                        || contains(c.getTrackingId(), search) || contains(c.getArea(), search))
                .sorted(Comparator
                        .comparing((Complaint c) -> isClosed(c.getStatus()) ? 0 : 1).reversed()
                        .thenComparing((Complaint c) -> c.getClusterCount() > 1 ? c.getClusterCount() : 0,
                                Comparator.reverseOrder())
                        .thenComparing((Complaint c) -> c.isClusterLead() ? 1 : 0, Comparator.reverseOrder())
                        .thenComparing((Complaint c) -> prioRank(c.getPriority()), Comparator.reverseOrder())
                        .thenComparing(Complaint::getId, Comparator.reverseOrder()))
                .toList();

        List<Map<String, Object>> issues = new ArrayList<>();
        for (Complaint c : filtered) {
            issues.add(ComplaintMapper.toMap(c, sib, byCat, ComplaintMapper.canSeePhone(viewer, c)));
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("count", issues.size());
        out.put("issues", issues);
        return out;
    }

    private static boolean contains(String hay, String needle) {
        return hay != null && hay.toLowerCase(Locale.ROOT).contains(needle);
    }

    private static Map<String, Object> emptyList() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("count", 0);
        out.put("issues", List.of());
        return out;
    }

    public Map<String, Object> get(String id, AuthUser viewer) {
        Complaint c = find(id);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("issue", view(c, viewer));
        out.put("timeline", logs.findByComplaintIdOrderByIdAsc(c.getId()).stream().map(ComplaintMapper::toMap).toList());
        return out;
    }

    // ------------------------------------------------------------------ citizen edit / delete

    private Complaint requireOwner(String id, AuthUser user, String verb) {
        Complaint c = find(id);
        if (user.phone() == null || !user.phone().equals(s(c.getReporterPhone()))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Access denied: you can " + verb + " only your own submitted complaints.");
        }
        return c;
    }

    private List<String> parseKept(String raw) {
        List<String> out = new ArrayList<>();
        if (raw == null || raw.isBlank()) {
            return out;
        }
        try {
            List<String> decoded = mapper.readValue(raw, new TypeReference<List<String>>() { });
            for (String u : decoded) {
                if (u != null && !u.isBlank()) {
                    out.add(u);
                }
            }
        } catch (IOException | RuntimeException e) {
            // malformed list: keep nothing
        }
        return out;
    }

    public Map<String, Object> citizenEdit(String id, List<MultipartFile> imagesIn, Map<String, String> form,
                                           AuthUser user) {
        List<MultipartFile> newImages = nonEmpty(imagesIn);
        Complaint existing = requireOwner(id, user, "edit");
        String currentStatus = s(existing.getStatus()).toLowerCase(Locale.ROOT);
        if (isClosed(currentStatus)) {
            throw new ApiException(HttpStatus.CONFLICT, "Cannot edit a complaint that is already " + currentStatus + ".");
        }
        String nextDescription = form.containsKey("description") ? s(form.get("description")) : s(existing.getDescription());
        if (nextDescription.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Complaint description cannot be empty.");
        }
        String nextArea = form.containsKey("area") ? s(form.get("area")) : s(existing.getArea());
        String nextLandmark = form.containsKey("landmark") ? s(form.get("landmark")) : s(existing.getLandmark());
        String nextPriority = CategoryRules.normalizePriority(form.get("priority"),
                existing.getPriority() == null ? "Medium" : existing.getPriority());
        String nextTitle = nextDescription.length() > 50 ? nextDescription.substring(0, 47) + "..." : nextDescription;

        List<String> existingUrls = ComplaintMapper.imageUrls(existing);
        boolean update = !newImages.isEmpty() || "true".equalsIgnoreCase(s(form.get("imagesEdited")))
                || form.containsKey("keptImageUrls");

        List<String> finalUrls = existingUrls;
        List<FileStorageService.Stored> saved = new ArrayList<>();
        try {
            if (update) {
                Set<String> existingSet = new HashSet<>(existingUrls);
                List<String> kept = new ArrayList<>();
                for (String u : parseKept(form.get("keptImageUrls"))) {
                    if (existingSet.contains(u) && !kept.contains(u)) {
                        kept.add(u);
                    }
                }
                if (kept.size() + newImages.size() > MAX_IMAGES) {
                    throw new ApiException(HttpStatus.BAD_REQUEST,
                            "You can upload at most " + MAX_IMAGES + " photos per complaint.");
                }
                if (!newImages.isEmpty()) {
                    List<AiImage> read = readImages(newImages);
                    AnalysisResult check = ai.analyze(new AiInput(read, null, "", "", names(newImages),
                            nextDescription, "", nextLandmark, nextArea));
                    if (!check.isValidCivicIssue() || check.routing() == null) {
                        Map<String, Object> extra = new LinkedHashMap<>();
                        extra.put("rejected", true);
                        extra.put("code", "OUT_OF_SCOPE_ISSUE");
                        throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY,
                                check.rejectionReason() != null && !check.rejectionReason().isBlank()
                                        ? check.rejectionReason()
                                        : "Uploaded photo does not fall under any municipal department. Please check the image you uploaded.",
                                extra);
                    }
                }
                finalUrls = new ArrayList<>(kept);
                for (MultipartFile f : newImages) {
                    FileStorageService.Stored st = files.storeImage(f, "issue");
                    saved.add(st);
                    finalUrls.add(st.url());
                }
            }

            final List<String> urls = finalUrls;
            final boolean imagesChanged = update;
            Complaint updated = tx.execute(status -> {
                Complaint c = complaints.findById(existing.getId())
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Complaint not found."));
                if (isClosed(s(c.getStatus()).toLowerCase(Locale.ROOT))) {
                    throw new ApiException(HttpStatus.CONFLICT, "Cannot edit a complaint that is already " + c.getStatus() + ".");
                }
                c.setTitle(nextTitle);
                c.setDescription(nextDescription);
                c.setArea(nextArea);
                c.setLandmark(nextLandmark);
                c.setLocationAddress(nextArea.isEmpty() ? nextLandmark
                        : (nextLandmark.isEmpty() ? nextArea : nextArea + ", " + nextLandmark));
                c.setPriority(nextPriority);
                c.setImageUrl(urls.isEmpty() ? "" : urls.get(0));
                c.setImageUrls(new ArrayList<>(urls));
                complaints.saveAndFlush(c);
                log(c, "Edited by Citizen", c.getReporterName() == null ? "Citizen" : c.getReporterName(),
                        imagesChanged ? "Complaint details and photos updated by the reporting citizen."
                                : "Complaint details updated by the reporting citizen.");
                clusters.sync(null);
                return complaints.findById(c.getId()).orElse(c);
            });

            if (update) {
                Set<String> keep = new HashSet<>(finalUrls);
                List<String> removed = new ArrayList<>();
                for (String u : existingUrls) {
                    if (!keep.contains(u)) {
                        removed.add(u);
                    }
                }
                files.deleteUrls(removed);
            }

            Map<String, Object> out = new LinkedHashMap<>();
            out.put("success", true);
            out.put("message", "Your complaint has been updated.");
            out.put("issue", view(updated, user));
            return out;
        } catch (RuntimeException e) {
            files.deleteQuietly(saved.toArray(new FileStorageService.Stored[0]));
            throw e;
        }
    }

    public Map<String, Object> citizenDelete(String id, AuthUser user) {
        Complaint existing = requireOwner(id, user, "delete");
        List<String> urls = new ArrayList<>(ComplaintMapper.imageUrls(existing));
        if (existing.getAudioUrl() != null) {
            urls.add(existing.getAudioUrl());
        }
        if (existing.getResolutionImageUrl() != null) {
            urls.add(existing.getResolutionImageUrl());
        }
        tx.executeWithoutResult(status -> {
            logs.deleteByComplaintId(existing.getId());
            notificationRepo.deleteByComplaintId(existing.getId());
            complaints.deleteById(existing.getId());
            complaints.flush();
            clusters.sync(null);
        });
        files.deleteUrls(urls);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("message", "Complaint " + existing.getTrackingId() + " deleted successfully.");
        return out;
    }

    // ------------------------------------------------------------------ resolution proof

    private void requireDepartmentAccess(Complaint c, AuthUser user) {
        if (user.role() == com.ecosaathi.domain.Role.SUPERADMIN) {
            return;
        }
        long owner = ComplaintMapper.effectiveDepartmentId(c, deptByCategory());
        if (user.departmentId() == null || user.departmentId() != owner) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This complaint belongs to another department.");
        }
    }

    private record Proof(double lat, double lng, Double distance, boolean exif, ResolutionVerdict audit) {
    }

    private Proof checkProof(Complaint c, MultipartFile file, String latRaw, String lngRaw, String remarks) {
        if (file == null) {
            throw proofError(HttpStatus.BAD_REQUEST, "RESOLUTION_PHOTO_REQUIRED",
                    "A geo-tagged resolution proof photo is required before closing this complaint.", null, null);
        }
        if (!files.isImage(file)) {
            throw proofError(HttpStatus.BAD_REQUEST, "RESOLUTION_PHOTO_REQUIRED",
                    "Only JPG, PNG, WebP or GIF photos are accepted as proof.", null, null);
        }
        Double resLat = parseDouble(s(latRaw));
        Double resLng = parseDouble(s(lngRaw));
        if (resLat == null || resLng == null) {
            throw proofError(HttpStatus.BAD_REQUEST, "RESOLUTION_GEOTAG_REQUIRED",
                    "Live GPS geotag coordinates are required with the resolution proof photo.", null, null);
        }
        Double issueLat = c.getLat();
        Double issueLng = c.getLng();
        boolean hasIssuePoint = issueLat != null && issueLng != null;
        Double distance = null;
        if (hasIssuePoint) {
            distance = Geo.haversineMeters(issueLat, issueLng, resLat, resLng);
            if (distance > RESOLUTION_RADIUS_METERS) {
                throw proofError(HttpStatus.UNPROCESSABLE_ENTITY, "RESOLUTION_GEOTAG_OUT_OF_RANGE",
                        "Live GPS geotag is " + Math.round(distance) + "m away from the complaint location. You must "
                                + "capture evidence within " + (int) RESOLUTION_RADIUS_METERS + "m of the reported site.",
                        Math.round(distance), "");
            }
        }
        byte[] buf = bytes(file);
        if (buf.length == 0) {
            throw proofError(HttpStatus.BAD_REQUEST, "RESOLUTION_PHOTO_REQUIRED", "Uploaded photo file could not be read.", null, null);
        }
        ExifGps.GpsPoint exif = ExifGps.extract(buf);
        if (exif != null && hasIssuePoint) {
            double d = Geo.haversineMeters(issueLat, issueLng, exif.lat(), exif.lng());
            if (d > RESOLUTION_RADIUS_METERS) {
                throw proofError(HttpStatus.UNPROCESSABLE_ENTITY, "EXIF_GEOTAG_MISMATCH",
                        String.format(Locale.ROOT, "Photo EXIF GPS coordinates (%.5f, %.5f) are %dm away from the "
                                        + "complaint location. Only photos captured at the complaint site are accepted.",
                                exif.lat(), exif.lng(), Math.round(d)),
                        Math.round(d), "");
            }
        }
        List<AiImage> before = new ArrayList<>();
        List<String> urls = ComplaintMapper.imageUrls(c);
        for (int i = 0; i < Math.min(3, urls.size()); i++) {
            String u = urls.get(i);
            files.readByUrl(u).ifPresent(b -> before.add(new AiImage(b, FileStorageService.mimeTypeForUrl(u), u)));
        }
        ResolutionVerdict v = ai.verifyResolution(new AiImage(buf, file.getContentType(), file.getOriginalFilename()),
                before, c.getCategory(), c.getTitle(), c.getDescription(), c.getArea(), c.getLandmark(), remarks);
        if (!v.approved()) {
            throw proofError(HttpStatus.UNPROCESSABLE_ENTITY, "INVALID_RESOLUTION_EVIDENCE",
                    v.reason() != null && !v.reason().isBlank() ? v.reason()
                            : "Uploaded photo does not match the complaint site or resolved issue.",
                    null, v.visualFindings());
        }
        return new Proof(resLat, resLng, distance, exif != null, v);
    }

    private static ApiException proofError(HttpStatus status, String code, String message, Long distance, String findings) {
        Map<String, Object> extra = new LinkedHashMap<>();
        extra.put("code", code);
        extra.put("distanceMeters", distance);
        extra.put("visualFindings", findings == null ? "" : findings);
        extra.put("verified", false);
        return new ApiException(status, message, extra);
    }

    /** Dry-run of the resolution proof checks (used by the "verify" button before closing a complaint). */
    public Map<String, Object> verifyResolution(String id, MultipartFile fileIn, String lat, String lng,
                                                String remarks, AuthUser user) {
        Complaint c = find(id);
        requireDepartmentAccess(c, user);
        Proof p = checkProof(c, firstOrNull(fileIn), lat, lng, remarks);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("verified", true);
        out.put("distanceMeters", p.distance() == null ? null : Math.round(p.distance()));
        out.put("exifMatched", p.exif());
        out.put("visualFindings", p.audit().visualFindings() == null ? "" : p.audit().visualFindings());
        out.put("reason", p.audit().reason());
        out.put("provider", p.audit().provider());
        return out;
    }

    // ------------------------------------------------------------------ status

    public Map<String, Object> updateStatus(String id, Map<String, String> form, MultipartFile fileIn, AuthUser user) {
        String target = s(form.get("status")).toLowerCase(Locale.ROOT);
        if (!StageRules.ALLOWED_STATUSES.contains(target)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid status \"" + s(form.get("status"))
                    + "\". Allowed values: pending, accepted, in-progress, resolved, rejected.");
        }
        String rejection = form.get("rejection_reason");
        if ("rejected".equals(target) && s(rejection).isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "A rejection_reason is required when rejecting an issue.");
        }
        Complaint existing = find(id);
        requireDepartmentAccess(existing, user);
        String current = s(existing.getStatus()).toLowerCase(Locale.ROOT);
        if (current.isEmpty()) {
            current = "pending";
        }
        if (!StageRules.isAllowed(current, target)) {
            Map<String, Object> extra = new LinkedHashMap<>();
            extra.put("code", "INVALID_STAGE_SEQUENCE");
            extra.put("currentStatus", current);
            extra.put("targetStatus", target);
            throw new ApiException(HttpStatus.CONFLICT, StageRules.warning(current, target), extra);
        }

        MultipartFile file = firstOrNull(fileIn);
        Proof proof = null;
        FileStorageService.Stored proofFile = null;
        if ("resolved".equals(target)) {
            proof = checkProof(existing, file, form.get("resolution_lat"), form.get("resolution_lng"),
                    s(form.get("resolution_remarks")));
            proofFile = files.storeImage(file, "resolution");
        }

        final Proof pr = proof;
        final FileStorageService.Stored pf = proofFile;
        final String actor = user.name() == null || user.name().isBlank() ? "Department Staff" : user.name();
        final String fromStatus = current;
        try {
            Complaint updated = tx.execute(status -> {
                Complaint c = complaints.findById(existing.getId())
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Issue not found"));
                if (!fromStatus.equals(s(c.getStatus()).toLowerCase(Locale.ROOT))) {
                    throw new ApiException(HttpStatus.CONFLICT, "This complaint was just updated by someone else. Please refresh.");
                }
                c.setStatus(target);
                if (form.containsKey("assigned_staff")) {
                    c.setAssignedStaff(form.get("assigned_staff"));
                }
                if (rejection != null) {
                    c.setRejectionReason(rejection);
                }
                if (form.containsKey("resolution_remarks")) {
                    c.setResolutionRemarks(form.get("resolution_remarks"));
                }
                if (pr != null) {
                    String dist = pr.distance() != null ? Math.round(pr.distance()) + "m from site" : "geotag verified";
                    String exifNote = pr.exif() ? " EXIF GPS matched." : "";
                    String findings = pr.audit().visualFindings() != null && !pr.audit().visualFindings().isBlank()
                            ? pr.audit().visualFindings() + " " : "";
                    c.setResolutionImageUrl(pf.url());
                    c.setResolutionLat(pr.lat());
                    c.setResolutionLng(pr.lng());
                    c.setResolutionAiVerification("[" + pr.audit().provider() + "] (" + dist + exifNote + ") "
                            + findings + pr.audit().reason());
                }
                complaints.saveAndFlush(c);
                clusters.sync(null);

                String notes = "Status updated to " + target + ".";
                if ("accepted".equals(target)) {
                    String staff = s(form.get("assigned_staff"));
                    notes = "Accepted by department. Assigned to: " + (staff.isEmpty() ? "Field Crew" : staff) + ".";
                } else if ("rejected".equals(target)) {
                    notes = "Rejected. Reason: " + rejection;
                } else if ("resolved".equals(target)) {
                    String distText = pr.distance() != null ? " Geotag verified (" + Math.round(pr.distance()) + "m from site)." : "";
                    String remarks = s(form.get("resolution_remarks"));
                    notes = "Resolved with proof photo." + distText + " Remarks: "
                            + (remarks.isEmpty() ? "Inspection and corrective action completed." : remarks);
                }
                log(c, "Status: " + target.toUpperCase(Locale.ROOT), actor, notes);
                notifications.create(c.getReporterPhone() == null ? "" : c.getReporterPhone(), "citizen", c.getId(),
                        "Issue " + c.getTrackingId() + " Status: " + target.toUpperCase(Locale.ROOT),
                        "Your report \"" + c.getTitle() + "\" is now marked as " + target + ". " + notes,
                        "resolved".equals(target) ? "status_change" : "info");
                return complaints.findById(c.getId()).orElse(c);
            });
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("success", true);
            out.put("message", "Issue status updated to " + target);
            out.put("issue", view(updated, user));
            return out;
        } catch (RuntimeException e) {
            if (pf != null) {
                files.deleteQuietly(pf);
            }
            throw e;
        }
    }
}
