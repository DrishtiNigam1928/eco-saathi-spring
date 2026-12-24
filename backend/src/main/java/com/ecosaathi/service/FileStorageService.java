package com.ecosaathi.service;

import com.ecosaathi.web.ApiException;
import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.SecureRandom;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Saves uploaded photos and voice notes. Only real image and audio types are accepted, and the file extension is
 * chosen by the server from the content type, never taken from the uploaded name (so nobody can upload a web page
 * or script and have it served back from /uploads).
 */
@Service
public class FileStorageService {

    /** A file that was saved to disk. */
    public record Stored(String filename, Path path, String mimeType, String originalName) {
        public String url() {
            return "/uploads/" + filename;
        }
    }

    private static final Map<String, String> IMAGE_TYPES = Map.of(
            "image/jpeg", ".jpg", "image/jpg", ".jpg", "image/png", ".png", "image/webp", ".webp", "image/gif", ".gif");
    private static final Map<String, String> AUDIO_TYPES = Map.of(
            "audio/webm", ".webm", "audio/ogg", ".ogg", "audio/mp4", ".m4a", "audio/mpeg", ".mp3",
            "audio/wav", ".wav", "audio/x-wav", ".wav", "audio/aac", ".aac", "video/webm", ".webm");

    private final SecureRandom random = new SecureRandom();
    private final Path root;

    public FileStorageService(@Value("${app.upload-dir:uploads}") String dir) {
        this.root = Paths.get(dir).toAbsolutePath().normalize();
    }

    @PostConstruct
    void init() throws IOException {
        Files.createDirectories(root);
    }

    public Path root() {
        return root;
    }

    public boolean isImage(MultipartFile file) {
        return file != null && IMAGE_TYPES.containsKey(baseType(file.getContentType()));
    }

    public boolean isAudio(MultipartFile file) {
        return file != null && AUDIO_TYPES.containsKey(baseType(file.getContentType()));
    }

    public Stored storeImage(MultipartFile file, String prefix) {
        return store(file, prefix, IMAGE_TYPES, "Only JPG, PNG, WebP or GIF photos are accepted.");
    }

    public Stored storeAudio(MultipartFile file, String prefix) {
        return store(file, prefix, AUDIO_TYPES, "Only audio recordings are accepted for voice notes.");
    }

    private Stored store(MultipartFile file, String prefix, Map<String, String> allowed, String errorMessage) {
        String type = baseType(file.getContentType());
        String ext = allowed.get(type);
        if (ext == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, errorMessage);
        }
        String name = prefix + "-" + System.currentTimeMillis() + "-" + Math.abs(random.nextInt()) + ext;
        Path target = root.resolve(name).normalize();
        if (!target.startsWith(root)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid file name.");
        }
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, target);
        } catch (IOException e) {
            throw new IllegalStateException("Could not save the uploaded file", e);
        }
        return new Stored(name, target, type, file.getOriginalFilename() == null ? "" : file.getOriginalFilename());
    }

    private static String baseType(String contentType) {
        if (contentType == null) {
            return "";
        }
        int semi = contentType.indexOf(';');
        String t = semi >= 0 ? contentType.substring(0, semi) : contentType;
        return t.trim().toLowerCase(Locale.ROOT);
    }

    public byte[] read(Stored file) {
        if (file == null) {
            return null;
        }
        try {
            return Files.readAllBytes(file.path());
        } catch (IOException e) {
            return null;
        }
    }

    /** Reads a stored file by its public URL ("/uploads/name.jpg"); empty if it is not ours or is missing. */
    public Optional<byte[]> readByUrl(String url) {
        Path p = pathForUrl(url);
        if (p == null) {
            return Optional.empty();
        }
        try {
            return Optional.of(Files.readAllBytes(p));
        } catch (IOException e) {
            return Optional.empty();
        }
    }

    public static String mimeTypeForUrl(String url) {
        String u = url == null ? "" : url.toLowerCase(Locale.ROOT);
        if (u.endsWith(".png")) {
            return "image/png";
        }
        if (u.endsWith(".webp")) {
            return "image/webp";
        }
        if (u.endsWith(".gif")) {
            return "image/gif";
        }
        return "image/jpeg";
    }

    public void deleteQuietly(Stored... files) {
        for (Stored f : files) {
            if (f != null) {
                try {
                    Files.deleteIfExists(f.path());
                } catch (IOException ignored) {
                    // best effort
                }
            }
        }
    }

    /** Deletes files by public URL; only files inside the upload folder are ever touched. */
    public void deleteUrls(Iterable<String> urls) {
        for (String url : urls) {
            Path p = pathForUrl(url);
            if (p != null) {
                try {
                    Files.deleteIfExists(p);
                } catch (IOException ignored) {
                    // best effort
                }
            }
        }
    }

    private Path pathForUrl(String url) {
        if (url == null || !url.startsWith("/uploads/") || url.endsWith(".svg")) {
            return null;
        }
        String name = Paths.get(url).getFileName().toString();
        Path p = root.resolve(name).normalize();
        return p.startsWith(root) ? p : null;
    }
}
