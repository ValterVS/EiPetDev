package dev.eipet;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
class DeviceTest {
    private static final String PATH = "/api/v1/interactions";
    @Autowired MockMvc mvc;

    private ResultActions send(String body) throws Exception {
        return mvc.perform(post(PATH).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    @Test
    void readyWithoutDatabase() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void deterministicReplyWithUniqueRequestIds() throws Exception {
        String body = "{\"text\":\"Minha IDEIA\"}";
        var first = send(body).andExpect(status().isOk())
                .andExpect(header().exists("X-Request-Id"))
                .andExpect(jsonPath("$.emotion").value("curious"))
                .andExpect(jsonPath("$.reaction").value("sparkle"))
                .andExpect(jsonPath("$.title").isNotEmpty())
                .andExpect(jsonPath("$.speech").isNotEmpty())
                .andExpect(jsonPath("$.nextState").value("idle")).andReturn().getResponse();
        var second = send(body).andReturn().getResponse();
        assertThat(second.getContentAsByteArray()).isEqualTo(first.getContentAsByteArray());
        assertThat(second.getHeader("X-Request-Id")).isNotEqualTo(first.getHeader("X-Request-Id"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"{", "{}", "{\"text\":null}", "{\"text\":\"  \"}",
            "{\"text\":123}", "{\"text\":\"oi\",\"extra\":true}", "{\"text\":\"oi\"}{}"})
    void rejectsInvalidPayload(String body) throws Exception {
        send(body).andExpect(status().isBadRequest()).andExpect(header().exists("X-Request-Id"))
                .andExpect(jsonPath("$.code").value("HTTP_400"))
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void limitsUnicodeCharacters() throws Exception {
        send("{\"text\":\"" + "🐱".repeat(280) + "\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.emotion").value("happy"));
        send("{\"text\":\"" + "a".repeat(281) + "\"}").andExpect(status().isBadRequest());
    }

    @Test
    void rejectsWrongMediaType() throws Exception {
        mvc.perform(post(PATH).contentType(MediaType.TEXT_PLAIN).content("oi"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.code").value("HTTP_415"));
    }

    @Test
    void allowsOnlyLocalPanel() throws Exception {
        mvc.perform(options(PATH).header("Origin", "http://localhost:3000")
                .header("Access-Control-Request-Method", "POST"))
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:3000"));
        mvc.perform(options(PATH).header("Origin", "https://example.org")
                .header("Access-Control-Request-Method", "POST")).andExpect(status().isForbidden());
    }
}
