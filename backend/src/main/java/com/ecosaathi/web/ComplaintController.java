package com.ecosaathi.web;

import com.ecosaathi.ai.AiEngine;
import com.ecosaathi.security.AuthUser;
import com.ecosaathi.service.ComplaintService;
import com.ecosaathi.service.FileStorageService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class ComplaintController {

    private final ComplaintService service;
    private final FileStorageService files;
    private final AiEngine ai;

    public ComplaintController(ComplaintService service, FileStorageService files, AiEngine ai) {
        this.service = service;
        this.files = files;
        this.ai = ai;
    }

    // ---- AI

    @GetMapping("/api/ai/status")
    public Map<String, Object> aiStatus() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("success", true);
        m.putAll(ai.status());
        return m;
    }

    @PostMapping(value = "/api/ai/analyze", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> analyzeMultipart(
            @RequestParam(value = "image", required = false) List<MultipartFile> image,
            @RequestParam(value = "voiceNote", required = false) MultipartFile voiceNote,
            @RequestParam Map<String, String> form) {
        return service.analyze(image, voiceNote, form);
    }

    @PostMapping(value = "/api/ai/analyze", consumes = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Object> analyzeJson(@RequestBody Map<String, Object> body) {
        return service.analyze(List.of(), null, Forms.flatten(body));
    }

    @PostMapping(value = "/api/ai/verify-resolution", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> verifyResolution(
            @RequestParam(value = "issueId", required = false) String issueId,
            @RequestParam(value = "resolutionImage", required = false) MultipartFile resolutionImage,
            @RequestParam(value = "resolution_lat", required = false) String lat,
            @RequestParam(value = "resolution_lng", required = false) String lng,
            @RequestParam(value = "resolution_remarks", required = false) String remarks,
            @AuthenticationPrincipal AuthUser user) {
        if (issueId == null || issueId.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "issueId or tracking_id is required.");
        }
        return service.verifyResolution(issueId, resolutionImage, lat, lng, remarks == null ? "" : remarks, user);
    }

    // ---- create

    @PostMapping("/uploadVoice")
    public Map<String, Object> uploadVoice(@RequestParam(value = "voiceNote", required = false) MultipartFile voiceNote) {
        if (voiceNote == null || voiceNote.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No voice file received");
        }
        FileStorageService.Stored st = files.storeAudio(voiceNote, "voice");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("success", true);
        m.put("audioUrl", st.url());
        m.put("filename", st.filename());
        m.put("message", "Voice note uploaded and processed successfully");
        return m;
    }

    @PostMapping(value = "/report", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> report(
            @RequestParam(value = "image", required = false) List<MultipartFile> image,
            @RequestParam(value = "voiceNote", required = false) MultipartFile voiceNote,
            @RequestParam Map<String, String> form,
            @AuthenticationPrincipal AuthUser user) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.report(image, voiceNote, form, user));
    }

    // ---- read

    @GetMapping("/api/issues")
    public Map<String, Object> list(@RequestParam Map<String, String> query, @AuthenticationPrincipal AuthUser user) {
        return service.list(query, user);
    }

    @GetMapping("/api/issues/{id}")
    public Map<String, Object> get(@PathVariable String id, @AuthenticationPrincipal AuthUser user) {
        return service.get(id, user);
    }

    // ---- citizen edit / delete (owner is taken from the login token, never from the request body)

    @PatchMapping(value = "/api/issues/{id}/citizen-edit", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> editMultipart(@PathVariable String id,
                                             @RequestParam(value = "image", required = false) List<MultipartFile> image,
                                             @RequestParam Map<String, String> form,
                                             @AuthenticationPrincipal AuthUser user) {
        return service.citizenEdit(id, image, form, user);
    }

    @PatchMapping(value = "/api/issues/{id}/citizen-edit", consumes = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Object> editJson(@PathVariable String id, @RequestBody Map<String, Object> body,
                                        @AuthenticationPrincipal AuthUser user) {
        return service.citizenEdit(id, List.of(), Forms.flatten(body), user);
    }

    @DeleteMapping("/api/issues/{id}/citizen-delete")
    public Map<String, Object> delete(@PathVariable String id, @AuthenticationPrincipal AuthUser user) {
        return service.citizenDelete(id, user);
    }

    // ---- status (department staff)

    @PatchMapping(value = "/api/issues/{id}/status", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> statusMultipart(@PathVariable String id,
                                               @RequestParam(value = "resolutionImage", required = false) MultipartFile resolutionImage,
                                               @RequestParam Map<String, String> form,
                                               @AuthenticationPrincipal AuthUser user) {
        return service.updateStatus(id, form, resolutionImage, user);
    }

    @PatchMapping(value = "/api/issues/{id}/status", consumes = MediaType.APPLICATION_JSON_VALUE)
    public Map<String, Object> statusJson(@PathVariable String id, @RequestBody Map<String, Object> body,
                                          @AuthenticationPrincipal AuthUser user) {
        return service.updateStatus(id, Forms.flatten(body), null, user);
    }
}
