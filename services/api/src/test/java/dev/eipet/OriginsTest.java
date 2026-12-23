package dev.eipet;

import static org.assertj.core.api.Assertions.*;

import org.junit.jupiter.api.Test;

class OriginsTest {
    @Test
    void restrictsToExactLoopbackOrigins() {
        assertThat(Application.origins("http://localhost:3001,http://127.0.0.1:4555"))
                .containsExactly(
                        "http://localhost:3000",
                        "http://127.0.0.1:3000",
                        "http://localhost:3001",
                        "http://127.0.0.1:4555");
        for (var invalid :
                java.util.List.of(
                        "*",
                        "http://localhost:0",
                        "http://localhost:65536",
                        "http://localhost.example:3001",
                        "http://192.168.1.1:8080",
                        "http://localhost:3001/",
                        "http://localhost:3001,"))
            assertThatThrownBy(() -> Application.origins(invalid))
                    .isInstanceOf(IllegalArgumentException.class);
    }
}
