package dev.eipet;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/v3/pet")
class PetController {
    private static final List<String> TRAITS =
            List.of(
                    "energy",
                    "curiosity",
                    "humor",
                    "focus",
                    "warmth",
                    "boldness",
                    "frequency",
                    "intensity");
    private static final Map<String, Set<String>> OPTIONS =
            Map.of(
                    "mascot",
                            Set.of(
                                    "rebim", "tamu", "lumia", "ziper", "brotim", "fagulha", "quina",
                                    "molin", "marola", "pirua", "malha", "dobra"),
                    "style", Set.of("pixel", "cartoon"),
                    "scene", Set.of("valley", "orbit", "studio", "lagoon"),
                    "voice", Set.of("auto", "text"),
                    "celebration", Set.of("nod", "bounce", "sparkle"));
    private final JdbcTemplate db;
    private final ObjectMapper mapper;

    PetController(JdbcTemplate db, ObjectMapper mapper) {
        this.db = db;
        this.mapper = mapper;
    }

    record Profile(JsonNode preferences, int bond) {}

    private Profile read(String sql, Object... args) {
        return db.queryForObject(
                sql,
                (rs, row) -> {
                    try {
                        return new Profile(mapper.readTree(rs.getString(1)), rs.getInt(2));
                    } catch (com.fasterxml.jackson.core.JsonProcessingException invalid) {
                        throw Problem.invalid();
                    }
                },
                args);
    }

    private static boolean valid(JsonNode p) {
        if (!p.isObject()
                || p.size() != TRAITS.size() + OPTIONS.size() + 2
                || !p.path("version").isInt()
                || p.path("version").intValue() != 1
                || !p.path("name").isTextual()
                || !p.path("name")
                        .textValue()
                        .matches("[A-Za-zÀ-ÖØ-öø-ÿ0-9][A-Za-zÀ-ÖØ-öø-ÿ0-9 _-]{0,19}")) return false;
        for (String field : TRAITS) {
            var n = p.path(field);
            if (!n.isInt() || n.intValue() < 0 || n.intValue() > 3) return false;
        }
        return OPTIONS.entrySet().stream()
                .allMatch(
                        e ->
                                p.path(e.getKey()).isTextual()
                                        && e.getValue().contains(p.path(e.getKey()).textValue()));
    }

    @GetMapping
    Profile get() {
        return read("select coalesce(pet,'null'), bond from local_profile where id=1");
    }

    @PutMapping(consumes = "application/json")
    Profile save(@RequestBody JsonNode preferences) {
        if (!valid(preferences))
            throw new Problem(400, "PET", "Confira o nome, a versão e os limites do mascote.");
        return read(
                "update local_profile set pet=?::jsonb where id=1 returning pet,bond",
                preferences.toString());
    }

    @DeleteMapping
    Profile remove() {
        return read("update local_profile set pet=null where id=1 returning 'null',bond");
    }

    @DeleteMapping("/bond")
    Profile reset() {
        return read(
                "update local_profile set bond=0 where id=1 returning coalesce(pet,'null'),bond");
    }
}
